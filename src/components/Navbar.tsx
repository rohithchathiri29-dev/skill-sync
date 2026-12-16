import { useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck, ChevronDown, LogOut, Menu, User as UserIcon, X } from 'lucide-react';
import type { AuthUser, NotificationItem } from '../types/auth';

interface NavbarProps {
  user: AuthUser;
  currentPath: string;
  notifications: NotificationItem[];
  onNavigate: (path: string) => void;
  onLogout: () => void;
}

const NAV_LINKS = [
  { label: 'Dashboard', path: '/dashboard' },
  { label: 'Hackathons', path: '/hackathons' },
  { label: 'Ideathons', path: '/ideathons' },
  { label: 'Summits', path: '/summits' },
  { label: 'RT Team', path: '/rt-team' },
  { label: 'RT Ideas', path: '/rt-ideas' },
];

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function Navbar({ user, currentPath, notifications, onNavigate, onLogout }: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [readIds, setReadIds] = useState<Set<string>>(new Set());

  const notifRef = useRef<HTMLDivElement | null>(null);
  const profileRef = useRef<HTMLDivElement | null>(null);

  const unreadCount = notifications.filter((n) => n.unread && !readIds.has(n.id)).length;

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setProfileOpen(false);
      }
    };

    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setNotifOpen(false);
        setProfileOpen(false);
        setMobileMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const handleLinkClick = (path: string) => {
    setMobileMenuOpen(false);
    setNotifOpen(false);
    setProfileOpen(false);
    onNavigate(path);
  };

  const markAllRead = () => {
    setReadIds(new Set(notifications.map((n) => n.id)));
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0B0A2A]/82 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Brand */}
        <button
          type="button"
          onClick={() => handleLinkClick('/dashboard')}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4]"
        >
          <img
            src="/static/images/logo.svg"
            alt="SKILL-SYNC logo"
            width={34}
            height={34}
            referrerPolicy="no-referrer"
            className="h-8.5 w-8.5"
          />
          <span className="text-lg font-bold tracking-tight">
            <span className="text-white">SKILL</span>
            <span className="mx-0.5 text-indigo-300/75">-</span>
            <span className="ss-wordmark-sync">SYNC</span>
          </span>
        </button>

        {/* Desktop Links */}
        <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-6">
          {NAV_LINKS.map((link) => {
            const active = currentPath === link.path;
            return (
              <button
                key={link.path}
                type="button"
                onClick={() => handleLinkClick(link.path)}
                aria-current={active ? 'page' : undefined}
                className={`relative py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4] rounded ${
                  active
                    ? 'text-white after:absolute after:right-0 after:bottom-0 after:left-0 after:h-0.5 after:rounded-full after:bg-gradient-to-r after:from-[#4F46E5] after:to-[#06B6D4]'
                    : 'text-indigo-100/75 hover:text-white'
                }`}
              >
                {link.label}
              </button>
            );
          })}
        </nav>

        {/* Right Controls: Notification Bell + Profile Dropdown + Mobile Menu */}
        <div className="flex items-center gap-2.5 shrink-0">
          {/* Notification Bell */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => {
                setNotifOpen((prev) => !prev);
                setProfileOpen(false);
              }}
              aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
              aria-expanded={notifOpen}
              className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-indigo-100 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4] transition-colors"
            >
              <Bell className="h-4.5 w-4.5" aria-hidden="true" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-[#06B6D4] px-1 text-[10px] font-bold text-[#0B0A2A] tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div
                role="region"
                aria-label="Notifications list"
                className="ss-glass-card ss-panel-enter absolute right-0 mt-2.5 w-80 max-w-[calc(100vw-2rem)] rounded-2xl p-4"
              >
                <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                  <span className="text-sm font-semibold text-white">Notifications</span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllRead}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#22D3EE] hover:text-cyan-200"
                    >
                      <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      Mark all read
                    </button>
                  )}
                </div>

                <div className="mt-2.5 divide-y divide-white/8">
                  {notifications.length === 0 ? (
                    <p className="py-4 text-center text-xs text-indigo-200/70">
                      No recent notifications.
                    </p>
                  ) : (
                    notifications.map((item) => {
                      const isUnread = item.unread && !readIds.has(item.id);
                      return (
                        <div key={item.id} className="py-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <p className={`text-xs font-semibold ${isUnread ? 'text-white' : 'text-indigo-100/75'}`}>
                              {item.title}
                            </p>
                            <span className="shrink-0 text-[11px] text-indigo-200/60">
                              {item.timeAgo}
                            </span>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-indigo-200/75">
                            {item.detail}
                          </p>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Profile Avatar Dropdown */}
          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => {
                setProfileOpen((prev) => !prev);
                setNotifOpen(false);
              }}
              aria-expanded={profileOpen}
              aria-haspopup="menu"
              className="flex h-10 items-center gap-2 rounded-xl border border-white/12 bg-white/5 pl-1.5 pr-2.5 text-left hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4] transition-colors"
            >
              <span className="flex h-7.5 w-7.5 items-center justify-center rounded-lg bg-gradient-to-br from-[#4F46E5] to-[#06B6D4] text-xs font-bold text-white">
                {getInitials(user.fullName)}
              </span>
              <span className="hidden sm:inline max-w-[120px] truncate text-xs font-medium text-white">
                {user.fullName.split(' ')[0]}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-indigo-200/75" aria-hidden="true" />
            </button>

            {profileOpen && (
              <div
                role="menu"
                className="ss-glass-card ss-panel-enter absolute right-0 mt-2.5 w-56 rounded-2xl p-2"
              >
                <div className="border-b border-white/10 px-3 py-2.5">
                  <p className="truncate text-sm font-semibold text-white">{user.fullName}</p>
                  <p className="truncate text-xs text-indigo-200/75">{user.email}</p>
                </div>

                <div className="pt-1.5 space-y-0.5">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleLinkClick('/profile')}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-indigo-100 hover:bg-white/10 hover:text-white transition-colors"
                  >
                    <UserIcon className="h-4 w-4 text-[#22D3EE]" aria-hidden="true" />
                    <span>View Profile</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileOpen(false);
                      onLogout();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-red-200 hover:bg-red-500/15 hover:text-white transition-colors"
                  >
                    <LogOut className="h-4 w-4 text-red-300" aria-hidden="true" />
                    <span>Logout</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-indigo-100 hover:bg-white/10 lg:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4]"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Collapsible Mobile Menu */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-white/10 bg-[#0B0A2A]/95 px-4 py-3 lg:hidden"
        >
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => {
              const active = currentPath === link.path;
              return (
                <button
                  key={link.path}
                  type="button"
                  onClick={() => handleLinkClick(link.path)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-h-[44px] items-center rounded-xl px-3.5 text-sm font-medium text-left transition-colors ${
                    active
                      ? 'bg-[#4F46E5]/25 text-white'
                      : 'text-indigo-100/80 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}
