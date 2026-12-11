import { useCallback, useEffect, useState } from 'react';
import type { Session, User } from '../types/karumate';
import {
  deleteAllUserSessions,
  deleteSession,
  getAllUsers,
  getSessionByToken,
  getUserByEmail,
  saveSession,
  saveUser,
} from '../storage/db';

export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function generateToken(): Promise<string> {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return Array.from(array)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function isSessionValid(session: Session): boolean {
  return new Date(session.expiresAt) > new Date();
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const checkSession = async () => {
      try {
        const token = localStorage.getItem('woodify_session_token');
        if (!token) {
          setIsLoading(false);
          return;
        }

        const session = await getSessionByToken(token);
        if (!session) {
          localStorage.removeItem('woodify_session_token');
          setIsLoading(false);
          return;
        }

        const users = await getAllUsers();
        const foundUser = users.find((u) => u.id === session.userId);
        if (foundUser) {
          setUser(foundUser);
          setIsAuthenticated(true);
        } else {
          localStorage.removeItem('woodify_session_token');
        }
      } catch (error) {
        console.error('Session check failed:', error);
      } finally {
        setIsLoading(false);
      }
    };

    checkSession();
  }, []);

  const signUp = useCallback(
    async (email: string, password: string, name: string): Promise<{ success: boolean; error?: string }> => {
      try {
        const existingUser = await getUserByEmail(email);
        if (existingUser) {
          return { success: false, error: 'Email already registered' };
        }

        if (password.length < 6) {
          return { success: false, error: 'Password must be at least 6 characters' };
        }

        const passwordHash = await hashPassword(password);
        const newUser: User = {
          id: createId('user'),
          email: email.toLowerCase(),
          passwordHash,
          name: name.trim(),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        await saveUser(newUser);
        return { success: true };
      } catch (error) {
        return { success: false, error: 'Registration failed' };
      }
    },
    []
  );

  const signIn = useCallback(
    async (email: string, password: string): Promise<{ success: boolean; error?: string }> => {
      try {
        const foundUser = await getUserByEmail(email);
        if (!foundUser) {
          return { success: false, error: 'Invalid email or password' };
        }

        const passwordHash = await hashPassword(password);
        if (passwordHash !== foundUser.passwordHash) {
          return { success: false, error: 'Invalid email or password' };
        }

        const token = await generateToken();
        const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(); // 30 days

        const session: Session = {
          id: createId('session'),
          userId: foundUser.id,
          token,
          expiresAt,
          createdAt: new Date().toISOString(),
        };

        await saveSession(session);
        localStorage.setItem('woodify_session_token', token);
        setUser(foundUser);
        setIsAuthenticated(true);

        return { success: true };
      } catch (error) {
        return { success: false, error: 'Sign in failed' };
      }
    },
    []
  );

  const signOut = useCallback(async () => {
    try {
      const token = localStorage.getItem('woodify_session_token');
      if (token) {
        await deleteSession(token);
        localStorage.removeItem('woodify_session_token');
      }
      setUser(null);
      setIsAuthenticated(false);
    } catch (error) {
      console.error('Sign out failed:', error);
    }
  }, []);

  return {
    user,
    isAuthenticated,
    isLoading,
    signUp,
    signIn,
    signOut,
  };
}
