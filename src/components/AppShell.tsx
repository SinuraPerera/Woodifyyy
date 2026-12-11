import React, { useState } from 'react';
import {
  Activity,
  Box,
  Briefcase,
  Calculator,
  Camera,
  ClipboardList,
  Compass,
  DraftingCompass,
  FolderKanban,
  Home,
  Layers,
  LayoutGrid,
  LogOut,
  Menu,
  Puzzle,
  Ruler,
  Scissors,
  Settings,
  User as UserIcon,
  Warehouse,
  WifiOff,
  Wrench,
  X,
} from 'lucide-react';
import type { AppTab, LanguageCode, User } from '../types/karumate';
import { useI18n } from '../i18n/I18nContext';
import { useOnlineStatus } from '../hooks/usePWAInstall';
import { PWAInstallButton } from './PWAInstallButton';

interface AppShellProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  language: LanguageCode;
  onChangeLanguage: (lang: LanguageCode) => void;
  user: User | null;
  onSignOut: () => void;
  children: React.ReactNode;
}

type NavGroup = 'core' | 'intelligent' | 'business';

interface NavItemDef {
  id: AppTab;
  label: string;
  group: NavGroup;
  icon: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  activeTab,
  onSelectTab,
  language,
  onChangeLanguage,
  user,
  onSignOut,
  children,
}) => {
  const { t } = useI18n();
  const isOnline = useOnlineStatus();
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);

  const navItems: NavItemDef[] = [
    { id: 'dashboard', label: t('nav.dashboard'), group: 'core', icon: <Home className="h-5 w-5" /> },
    { id: 'measure', label: t('nav.measure'), group: 'core', icon: <Ruler className="h-5 w-5" /> },
    { id: 'studio', label: t('nav.studio'), group: 'core', icon: <Box className="h-5 w-5" /> },
    { id: 'planner', label: t('nav.planner'), group: 'core', icon: <DraftingCompass className="h-5 w-5" /> },
    { id: 'materials', label: t('nav.materials'), group: 'core', icon: <Layers className="h-5 w-5" /> },
    { id: 'cutlist', label: t('nav.cutlist'), group: 'core', icon: <ClipboardList className="h-5 w-5" /> },

    { id: 'optimizer', label: t('nav.optimizer'), group: 'intelligent', icon: <LayoutGrid className="h-5 w-5" /> },
    { id: 'joinery', label: t('nav.joinery'), group: 'intelligent', icon: <Puzzle className="h-5 w-5" /> },
    { id: 'hardware', label: t('nav.hardware'), group: 'intelligent', icon: <Wrench className="h-5 w-5" /> },
    { id: 'edgebanding', label: t('nav.edgebanding'), group: 'intelligent', icon: <Scissors className="h-5 w-5" /> },
    { id: 'geometry', label: t('nav.geometry'), group: 'intelligent', icon: <Compass className="h-5 w-5" /> },
    { id: 'assistant', label: t('nav.assistant'), group: 'intelligent', icon: <Camera className="h-5 w-5" /> },

    { id: 'projects', label: t('nav.projects'), group: 'business', icon: <FolderKanban className="h-5 w-5" /> },
    { id: 'costing', label: t('nav.costing'), group: 'business', icon: <Calculator className="h-5 w-5" /> },
    { id: 'business', label: t('nav.business'), group: 'business', icon: <Briefcase className="h-5 w-5" /> },
    { id: 'intelligence', label: t('nav.intelligence'), group: 'business', icon: <Activity className="h-5 w-5" /> },
    { id: 'workshop', label: t('nav.workshop'), group: 'business', icon: <Warehouse className="h-5 w-5" /> },
    { id: 'settings', label: t('nav.settings'), group: 'business', icon: <Settings className="h-5 w-5" /> },
  ];

  const navSections: { group: NavGroup; title: string }[] = [
    { group: 'core', title: 'Workshop' },
    { group: 'intelligent', title: 'Intelligent Tools' },
    { group: 'business', title: 'Projects & LKR' },
  ];

  const mobileBottomItems: AppTab[] = ['dashboard', 'measure', 'materials', 'cutlist', 'projects'];

  const handleSelectAndClose = (tab: AppTab) => {
    onSelectTab(tab);
    setMobileToolsOpen(false);
  };

  const activeNavItem = navItems.find((n) => n.id === activeTab);

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#231F1D] lg:flex">
      {/* Desktop Workshop Sidebar */}
      <aside className="no-print hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:overflow-hidden lg:border-r lg:border-[#3A332E] lg:bg-[#231F1D] lg:text-[#FAF7F2]">
        <div className="flex items-center gap-3 border-b border-[#3A332E] px-5 py-4">
          <img src="/logo.png" alt="Woodify" className="h-10 w-10 shrink-0 rounded-xl" />
          <div className="min-w-0">
            <p className="font-display text-lg font-bold tracking-tight text-white">
              {t('app.name')}
            </p>
            <p className="text-[11px] leading-snug text-[#C4B7A6]">{t('app.tagline')}</p>
          </div>
        </div>

        <nav
          className="flex-1 min-h-0 overflow-y-auto space-y-3 p-3"
          aria-label="Primary workshop navigation"
        >
          {navSections.map((section) => (
            <div key={section.group} className="space-y-0.5">
              <p className="px-3 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-wider text-[#9D8F7F]">
                {section.title}
              </p>
              {navItems
                .filter((item) => item.group === section.group)
                .map((item) => {
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectTab(item.id)}
                      className={`flex min-h-[38px] w-full items-center gap-3 rounded-xl px-3.5 py-1.5 text-left text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B] ${
                        isActive
                          ? 'bg-[#D97706] text-white shadow-sm'
                          : 'text-[#DDD4C8] hover:bg-[#322C29] hover:text-white'
                      }`}
                    >
                      <span className="shrink-0">{item.icon}</span>
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
            </div>
          ))}
        </nav>

        <div className="shrink-0 border-t border-[#3A332E] p-3 space-y-3">
          <div className="flex items-center gap-3 rounded-lg bg-[#2E2825] p-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#D97706] text-white font-display text-xs font-bold">
              {user?.name.charAt(0).toUpperCase() || 'U'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-white truncate">{user?.name || 'User'}</p>
              <p className="text-[10px] text-[#C4B7A6] truncate">{user?.email || ''}</p>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="shrink-0 rounded-lg p-1.5 text-[#C4B7A6] hover:text-white hover:bg-[#3A332E] transition-colors"
              title="Sign Out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
          <div className="flex items-center justify-between gap-1 rounded-lg bg-[#2E2825] p-1">
            {(['en', 'si', 'ta'] as LanguageCode[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => onChangeLanguage(code)}
                className={`min-h-[36px] flex-1 rounded-md px-2 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B] ${
                  language === code
                    ? 'bg-[#D97706] text-white'
                    : 'text-[#C4B7A6] hover:text-white'
                }`}
              >
                {code === 'en' ? 'EN' : code === 'si' ? 'සිං' : 'தமிழ்'}
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex min-h-screen flex-1 flex-col min-w-0">
        {/* Top Bar (Mobile sticky h-12 = 48px to stay well under 15% cap, Desktop h-14) */}
        <header className="no-print sticky top-0 z-30 flex h-12 lg:h-14 items-center justify-between gap-4 border-b border-[#E5DDD2] bg-[#FAF7F2]/95 px-4 backdrop-blur-sm lg:px-8">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => onSelectTab('dashboard')}
              className="flex items-center gap-2 lg:hidden whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706] rounded-lg"
            >
              <img src="/logo.png" alt="Woodify" className="h-7 w-7 shrink-0 rounded-lg" />
              <span className="font-display text-sm font-bold text-[#231F1D]">
                {t('app.name')}
              </span>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="hidden lg:flex items-center gap-2 text-xs font-semibold text-[#5C524A] hover:text-[#231F1D]"
            >
              <UserIcon className="h-4 w-4" />
              <span>{user?.name || 'User'}</span>
            </button>
            {activeTab !== 'dashboard' && (
              <span className="lg:hidden text-xs font-medium text-[#5C524A] truncate">
                / {activeNavItem?.label}
              </span>
            )}
            <h1 className="hidden lg:block font-display text-base font-semibold text-[#231F1D] truncate">
              {activeNavItem?.label ?? t('app.name')}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onSignOut}
              className="lg:hidden flex items-center gap-1.5 text-xs font-semibold text-[#5C524A] hover:text-[#231F1D]"
            >
              <UserIcon className="h-4 w-4" />
            </button>
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setMobileToolsOpen(true)}
              aria-label={t('nav.allTools')}
              aria-expanded={mobileToolsOpen}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D0C3B4] bg-white px-3 text-xs font-semibold text-[#231F1D] transition-colors hover:bg-[#F3ECE2] lg:hidden whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706]"
            >
              <Menu className="h-4 w-4 text-[#6B4423]" />
              <span>{t('nav.tools')}</span>
            </button>
          </div>
        </header>

        {!isOnline && (
          <div className="no-print flex items-center justify-center gap-2 bg-[#4A2E17] px-4 py-1.5 text-xs font-medium text-[#FEF3C7]">
            <WifiOff className="h-3.5 w-3.5" />
            <span>{t('status.offline')}</span>
          </div>
        )}

        <main className="flex-1 px-4 py-5 pb-20 lg:px-8 lg:py-7 lg:pb-10">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>

        {/* Mobile Bottom Thumb-Zone Navigation (52px height) */}
        <nav
          aria-label="Mobile quick navigation"
          className="no-print fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 border-t border-[#E5DDD2] bg-white/95 backdrop-blur-md pb-safe lg:hidden"
        >
          {mobileBottomItems.map((tabId) => {
            const item = navItems.find((n) => n.id === tabId)!;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectAndClose(item.id)}
                className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 px-1 py-1 text-[10px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#D97706] ${
                  isActive ? 'text-[#B45309]' : 'text-[#5C524A] hover:text-[#231F1D]'
                }`}
              >
                <span
                  className={`flex h-6 w-9 items-center justify-center rounded-lg ${
                    isActive ? 'bg-[#FEF3C7] text-[#B45309]' : ''
                  }`}
                >
                  {item.icon}
                </span>
                <span className="truncate max-w-full">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Mobile All-Tools Bottom Sheet */}
        {mobileToolsOpen && (
          <div
            className="no-print fixed inset-0 z-50 flex items-end bg-black/50 backdrop-blur-xs lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label={t('nav.allTools')}
            onClick={() => setMobileToolsOpen(false)}
          >
            <div
              className="w-full max-h-[85vh] overflow-y-auto rounded-t-3xl border-t border-[#E5DDD2] bg-[#FAF7F2] px-4 pb-6 pt-3 shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mx-auto h-1.5 w-10 rounded-full bg-[#D0C3B4]" />

              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-base font-bold text-[#231F1D]">
                  {t('nav.allTools')}
                </h2>
                <button
                  type="button"
                  onClick={() => setMobileToolsOpen(false)}
                  aria-label={t('nav.close')}
                  className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-[#D0C3B4] bg-white text-[#231F1D]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {navItems.map((item) => {
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectAndClose(item.id)}
                      className={`flex min-h-[48px] items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-colors ${
                        isActive
                          ? 'border-[#D97706] bg-[#FEF3C7] text-[#92400E]'
                          : 'border-[#E5DDD2] bg-white text-[#231F1D] hover:border-[#D97706]'
                      }`}
                    >
                      <span className="shrink-0 text-[#6B4423]">{item.icon}</span>
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="border-t border-[#E5DDD2] pt-3">
                <div className="flex items-center gap-3 rounded-xl border border-[#E5DDD2] bg-white p-3 mb-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#D97706] text-white font-display text-xs font-bold">
                    {user?.name.charAt(0).toUpperCase() || 'U'}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[#231F1D] truncate">{user?.name || 'User'}</p>
                    <p className="text-[10px] text-[#5C524A] truncate">{user?.email || ''}</p>
                  </div>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="shrink-0 rounded-lg p-1.5 text-[#5C524A] hover:text-[#231F1D] hover:bg-[#F3ECE2] transition-colors"
                  >
                    <LogOut className="h-4 w-4" />
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E5DDD2] bg-white p-1">
                  {(['en', 'si', 'ta'] as LanguageCode[]).map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => onChangeLanguage(code)}
                      className={`min-h-[40px] flex-1 rounded-lg px-2 py-1 text-xs font-semibold transition-colors ${
                        language === code
                          ? 'bg-[#231F1D] text-white'
                          : 'text-[#5C524A] hover:text-[#231F1D]'
                      }`}
                    >
                      {code === 'en' ? 'English' : code === 'si' ? 'සිංහල' : 'தமிழ்'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
