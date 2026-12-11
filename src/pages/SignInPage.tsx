import React, { useState } from 'react';
import { ArrowRight, Lock, Mail } from 'lucide-react';

interface SignInPageProps {
  onSignIn: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  onSignUp: () => void;
}

export const SignInPage: React.FC<SignInPageProps> = ({ onSignIn, onSignUp }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email.trim()) {
      setError('Please enter your email');
      return;
    }

    if (!password) {
      setError('Please enter your password');
      return;
    }

    setIsLoading(true);
    const result = await onSignIn(email, password);
    setIsLoading(false);

    if (!result.success) {
      setError(result.error || 'Sign in failed');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FAF7F2] px-4">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-2xl border border-[#E5DDD2] p-8 shadow-sm">
          <div className="text-center mb-8">
            <img src="/logo.png" alt="Woodify" className="h-16 w-16 mx-auto mb-4 rounded-xl" />
            <h1 className="font-display text-2xl font-bold text-[#231F1D]">Welcome Back</h1>
            <p className="mt-2 text-sm text-[#5C524A]">Sign in to access your workshop</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-[#231F1D] mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-[#5C524A]" />
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="min-h-[48px] w-full rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] pl-10 pr-4 text-sm text-[#231F1D] focus:border-[#D97706] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-[#231F1D] mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-[#5C524A]" />
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="min-h-[48px] w-full rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] pl-10 pr-4 text-sm text-[#231F1D] focus:border-[#D97706] focus:outline-none"
                />
              </div>
            </div>

            {error && (
              <p className="text-xs font-medium text-red-700" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#D97706] px-4 text-sm font-semibold text-white hover:bg-[#B45309] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? 'Signing In...' : 'Sign In'}
              {!isLoading && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-sm text-[#5C524A]">
              Don't have an account?{' '}
              <button
                type="button"
                onClick={onSignUp}
                className="font-semibold text-[#D97706] hover:underline"
              >
                Sign Up
              </button>
            </p>
          </div>
        </div>

        <p className="mt-4 text-center text-xs text-[#5C524A]">
          Your data is stored locally on your device
        </p>
      </div>
    </div>
  );
};
