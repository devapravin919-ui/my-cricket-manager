import React, { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Shield,
  PlusCircle,
  Calculator,
  History,
  BarChart3,
  Settings as SettingsIcon,
  Sun,
  Moon,
  Flame,
  Sparkles,
  Menu,
  X,
  Trophy,
  UserCircle,
  KeyRound,
  UserCog,
  LogOut,
  Download,
  Wifi,
  WifiOff,
  Palette
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { usePwa } from '../context/PwaContext';
import Avatar from './Avatar';

const SCOPED_THEMED_ROUTES = [
  '/',
  '/profile',
  '/edit-profile',
  '/players',
  '/teams',
  '/create-match',
  '/score-calculator',
  '/match-history',
  '/statistics'
];

const THEME_BUTTONS = [
  { id: 'light', label: 'Light', icon: Sun, dot: 'bg-[#087B50]' },
  { id: 'dark', label: 'Dark', icon: Moon, dot: 'bg-slate-800' },
  { id: 'sunset', label: 'Sunset', icon: Flame, dot: 'bg-[#EA580C]' },
  { id: 'purple', label: 'Royal', icon: Sparkles, dot: 'bg-[#6D28D9]' }
];

function getNavItemsForRole(role) {
  const isAdmin = role === 'Admin';

  const items = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/profile', label: 'My Profile', icon: UserCircle },
    { to: '/players', label: 'Players', icon: Users },
    { to: '/teams', label: 'Teams', icon: Shield }
  ];

  if (isAdmin) {
    items.push({ to: '/create-match', label: 'Create Match', icon: PlusCircle });
  }

  items.push(
    { to: '/score-calculator', label: isAdmin ? 'Score Calculator' : 'Live Scores', icon: Calculator },
    { to: '/match-history', label: 'Match History', icon: History },
    { to: '/statistics', label: 'Player Statistics', icon: BarChart3 }
  );

  if (isAdmin) {
    items.push(
      { to: '/users', label: 'Users & Roles', icon: UserCog },
      { to: '/settings', label: 'Settings', icon: SettingsIcon }
    );
  }

  items.push({ to: '/change-password', label: 'Change Password', icon: KeyRound });
  return items;
}

export default function Layout() {
  const { theme, setTheme } = useTheme();
  const { user, logout } = useAuth();
  const { showInstallOption, promptInstall, isOnline } = usePwa();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileThemeOpen, setMobileThemeOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const isThemedPage = SCOPED_THEMED_ROUTES.some(
    (p) => location.pathname === p || location.pathname.startsWith(`${p}/`)
  );
  const scopedThemeClass =
    isThemedPage && (theme === 'sunset' || theme === 'purple') ? `theme-${theme}` : '';

  const navItems = getNavItemsForRole(user?.role);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const renderLinks = (onClick) =>
    navItems.map(({ to, label, icon: Icon, end }) => (
      <NavLink
        key={to}
        to={to}
        end={end}
        onClick={onClick}
        className={({ isActive }) =>
          `group flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 ${
            isActive
              ? 'themed-active-nav'
              : 'themed-nav-idle hover:translate-x-0.5'
          }`
        }
      >
        <Icon className="w-4.5 h-4.5 shrink-0 transition-transform duration-200 group-hover:scale-110" />
        <span>{label}</span>
      </NavLink>
    ));

  const renderUserFooter = () => (
    <div className="themed-sidebar-divider p-4 border-t border-[#E9EFEC] dark:border-emerald-900/40 space-y-2.5">
      <div className="flex items-center justify-between text-[11px] px-1">
        <span
          className={`inline-flex items-center gap-1.5 font-bold ${
            isOnline ? 'themed-accent-text' : 'text-amber-600'
          }`}
        >
          {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
          {isOnline ? 'Connected (Shared DB)' : 'Offline Mode'}
        </span>
      </div>

      {showInstallOption && (
        <button onClick={promptInstall} className="w-full btn-glow-emerald py-2 text-xs">
          <Download className="w-3.5 h-3.5" /> Install App
        </button>
      )}

      {user && (
        <div
          onClick={() => {
            setMobileOpen(false);
            navigate('/profile');
          }}
          className="themed-surface-soft cursor-pointer flex items-center gap-2.5 p-2.5 rounded-xl border hover:opacity-95 transition-all"
        >
          <Avatar src={user.profilePicture} name={user.fullName} size="sm" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1.5">
              <p className="text-xs font-extrabold text-[#172C24] dark:text-white truncate">{user.fullName}</p>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase shrink-0 ${
                  user.role === 'Admin'
                    ? 'bg-[#F2B544] text-[#172C24]'
                    : 'themed-pill border'
                }`}
              >
                {user.role}
              </span>
            </div>
            <p className="text-[11px] font-semibold themed-accent-text truncate">
              {user.role === 'Admin' ? 'Full Access' : 'Read-Only'} &bull; {user.userId}
            </p>
          </div>
        </div>
      )}

      {/* 4-Theme Selector */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between px-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          <span className="flex items-center gap-1">
            <Palette className="w-3 h-3 themed-accent-text" /> Theme
          </span>
          <span className="themed-accent-text">
            {THEME_BUTTONS.find((t) => t.id === theme)?.label || 'Light'}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {THEME_BUTTONS.map(({ id, label, icon: Icon, dot }) => {
            const active = theme === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTheme(id)}
                title={
                  id === 'sunset'
                    ? 'Sunset Orange Theme'
                    : id === 'purple'
                      ? 'Royal Purple Theme'
                      : `${label} Mode`
                }
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-all border ${
                  active
                    ? 'themed-active-nav border-transparent'
                    : 'themed-surface-soft text-slate-700 dark:text-slate-200 hover:opacity-90'
                }`}
              >
                <span className={`w-2 h-2 rounded-full shrink-0 ${active ? 'bg-white' : dot}`} />
                <Icon className="w-3 h-3 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <button
        onClick={handleLogout}
        className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-950 text-xs font-bold transition-colors"
      >
        <LogOut className="w-3.5 h-3.5" /> Logout
      </button>
    </div>
  );

  return (
    <div className={`min-h-screen flex cricket-ground-bg ${scopedThemeClass}`}>
      {/* Desktop Sidebar */}
      <aside className="themed-sidebar hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white/95 dark:bg-[#091913]/95 backdrop-blur-md border-r border-[#E9EFEC] dark:border-emerald-900/40 shadow-[6px_0_28px_-14px_rgba(8,123,80,0.16)] z-30 transition-colors duration-300">
        <div className="themed-sidebar-divider flex items-center gap-3 px-5 py-5 border-b border-[#E9EFEC] dark:border-emerald-900/40">
          <div className="themed-brand-icon w-10 h-10 rounded-xl flex items-center justify-center">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-extrabold tracking-tight text-[#172C24] dark:text-white leading-tight">
              My Cricket
            </h1>
            <p className="text-[11px] font-bold uppercase tracking-widest themed-accent-text">
              Manager
            </p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {renderLinks(undefined)}
        </nav>

        {renderUserFooter()}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#06130E]/65 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile Sidebar Drawer */}
      <aside
        className={`themed-sidebar fixed inset-y-0 left-0 z-50 w-72 bg-white dark:bg-[#091913] border-r border-[#E9EFEC] dark:border-emerald-900/40 transform transition-transform duration-200 lg:hidden flex flex-col ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="themed-sidebar-divider flex items-center justify-between px-5 py-4 border-b border-[#E9EFEC] dark:border-emerald-900/40">
          <div className="flex items-center gap-2.5">
            <div className="themed-brand-icon w-9 h-9 rounded-xl flex items-center justify-center">
              <Trophy className="w-5 h-5" />
            </div>
            <span className="font-extrabold text-[#172C24] dark:text-white">My Cricket Manager</span>
          </div>
          <button
            onClick={() => setMobileOpen(false)}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-emerald-950"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {renderLinks(() => setMobileOpen(false))}
        </nav>
        {renderUserFooter()}
      </aside>

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Mobile Top Bar */}
        <header className="themed-topbar lg:hidden sticky top-0 z-20 flex items-center justify-between px-4 py-3 bg-white/95 dark:bg-[#091913]/95 backdrop-blur border-b border-[#E9EFEC] dark:border-emerald-900/40">
          <button
            onClick={() => setMobileOpen(true)}
            className="p-2 rounded-xl text-[#172C24] dark:text-emerald-100 hover:bg-slate-100 dark:hover:bg-emerald-950"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2">
            <div className="themed-brand-icon w-7 h-7 rounded-lg flex items-center justify-center">
              <Trophy className="w-4 h-4" />
            </div>
            <span className="font-extrabold text-[#172C24] dark:text-white text-sm">My Cricket Manager</span>
          </div>
          <div className="relative flex items-center gap-1.5">
            {showInstallOption && (
              <button
                onClick={promptInstall}
                className="themed-active-nav px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1"
                title="Install App"
              >
                <Download className="w-3.5 h-3.5" /> Install
              </button>
            )}
            <button
              type="button"
              onClick={() => setMobileThemeOpen((v) => !v)}
              className="p-2 rounded-xl themed-surface-soft border themed-accent-text"
              title="Select Theme"
            >
              <Palette className="w-4.5 h-4.5" />
            </button>
            {mobileThemeOpen && (
              <div className="card absolute right-0 top-11 w-44 p-2 space-y-1 z-50 shadow-xl">
                {THEME_BUTTONS.map(({ id, label, icon: Icon, dot }) => {
                  const active = theme === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setTheme(id);
                        setMobileThemeOpen(false);
                      }}
                      className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold transition-colors ${
                        active
                          ? 'themed-active-nav'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span className={`w-2 h-2 rounded-full ${active ? 'bg-white' : dot}`} />
                      <Icon className="w-3.5 h-3.5" />
                      <span>
                        {id === 'sunset' ? 'Sunset Orange' : id === 'purple' ? 'Royal Purple' : label}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto animate-fade-in">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
