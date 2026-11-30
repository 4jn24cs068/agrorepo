import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Store,
  Gavel,
  Bot,
  TrendingUp,
  Wrench,
  Wallet,
  Award,
  ShieldCheck,
  Bell,
  LogOut,
  Menu,
  X,
  Globe,
  UserCircle,
  Sprout,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { ALL_LANGUAGES } from '../translations';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export function AppLayout({ title, children }: { title: string; children: React.ReactNode }) {
  const { user, logout, language, setLanguage, t, apiFetch } = useAuth();
  const { socket, connected } = useSocket();
  const location = useLocation();
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<Array<{ id: number; title: string; message: string; is_read: number; created_at: string; related_id?: number }>>([]);

  useEffect(() => {
    if (!user) return;
    apiFetch<{ notifications: typeof notifications }>('/api/auth/notifications')
      .then((d) => setNotifications(d.notifications))
      .catch(() => {});
  }, [user, apiFetch]);

  useEffect(() => {
    if (!socket || !user) return;
    const handler = () => {
      apiFetch<{ notifications: typeof notifications }>('/api/auth/notifications')
        .then((d) => setNotifications(d.notifications))
        .catch(() => {});
    };
    socket.on('notification:new', handler);
    return () => {
      socket.off('notification:new', handler);
    };
  }, [socket, user, apiFetch]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const markAllRead = async () => {
    try {
      await apiFetch('/api/auth/notifications/read-all', { method: 'POST' });
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
    } catch {
      // ignore
    }
  };

  const navItems: NavItem[] = [];
  if (user?.role === 'farmer') {
    navItems.push(
      { to: '/farmer', label: t('navDashboard'), icon: LayoutDashboard },
      { to: '/marketplace', label: t('navMarketplace'), icon: Store },
      { to: '/bidding/1', label: t('navBidding'), icon: Gavel },
      { to: '/agribot', label: t('navAgriBot'), icon: Bot },
      { to: '/analytics', label: t('navAnalytics'), icon: TrendingUp },
      { to: '/rewards', label: t('navRewards'), icon: Award },
      { to: '/equipment', label: t('navEquipment'), icon: Wrench }
    );
  } else if (user?.role === 'buyer') {
    navItems.push(
      { to: '/buyer', label: t('navDashboard'), icon: LayoutDashboard },
      { to: '/marketplace', label: t('navMarketplace'), icon: Store },
      { to: '/bidding/1', label: t('navBidding'), icon: Gavel },
      { to: '/wallet', label: t('navWallet'), icon: Wallet },
      { to: '/analytics', label: t('navAnalytics'), icon: TrendingUp },
      { to: '/agribot', label: t('navAgriBot'), icon: Bot },
      { to: '/equipment', label: t('navEquipment'), icon: Wrench }
    );
  } else if (user?.role === 'admin') {
    navItems.push(
      { to: '/admin', label: t('navAdmin'), icon: ShieldCheck },
      { to: '/marketplace', label: t('navMarketplace'), icon: Store },
      { to: '/bidding/1', label: t('navBidding'), icon: Gavel },
      { to: '/analytics', label: t('navAnalytics'), icon: TrendingUp },
      { to: '/equipment', label: t('navEquipment'), icon: Wrench },
      { to: '/agribot', label: t('navAgriBot'), icon: Bot }
    );
  } else {
    navItems.push(
      { to: '/marketplace', label: t('navMarketplace'), icon: Store },
      { to: '/bidding/1', label: t('navBidding'), icon: Gavel },
      { to: '/agribot', label: t('navAgriBot'), icon: Bot },
      { to: '/analytics', label: t('navAnalytics'), icon: TrendingUp },
      { to: '/equipment', label: t('navEquipment'), icon: Wrench }
    );
  }

  return (
    <div className="min-h-screen flex bg-[#F5F8F5] text-slate-900">
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-950/50 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Deep Forest Botanical Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-[#0F291E] text-emerald-50 flex flex-col transition-transform duration-200 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-emerald-900/70">
          <Link to="/" className="flex items-center gap-2 font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            <Sprout className="w-5 h-5 text-emerald-400 shrink-0" />
            <span>{t('brand')}</span>
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 text-emerald-200 hover:text-white"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const active =
              location.pathname === item.to ||
              (item.to.startsWith('/bidding') && location.pathname.startsWith('/bidding'));
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-emerald-100/80 hover:bg-emerald-900/60 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-emerald-900/70 space-y-3">
          {user ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-emerald-950/60 border border-emerald-800/60">
                <UserCircle className="w-8 h-8 text-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{user.name}</p>
                  <p className="text-xs text-emerald-200/80 capitalize truncate">
                    {user.role} · {user.district}
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  logout();
                  navigate('/auth');
                }}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-emerald-100 bg-emerald-900/60 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t('navLogout')}</span>
              </button>
            </div>
          ) : (
            <Link
              to="/auth"
              className="w-full flex items-center justify-center px-4 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap"
            >
              {t('navSignIn')}
            </Link>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white/95 backdrop-blur border-b border-slate-200/80 px-4 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-slate-500 min-w-0">
              <Link to="/" className="hover:text-slate-900 hidden sm:inline whitespace-nowrap">
                AgriConnect
              </Link>
              <span className="hidden sm:inline text-slate-300">/</span>
              <h1 className="font-display text-base sm:text-lg font-bold text-slate-900 truncate tracking-tight">
                {title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden md:flex items-center gap-1.5 text-xs text-slate-500 whitespace-nowrap">
              <span
                className={`w-2 h-2 rounded-full ${
                  connected ? 'bg-emerald-600 animate-pulse' : 'bg-amber-500'
                }`}
              />
              <span>{connected ? 'Live Socket' : 'Polling Mode'}</span>
            </div>

            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
              <Globe className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <select
                aria-label="Select Language"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="bg-transparent text-xs font-medium text-slate-800 focus:outline-none cursor-pointer max-w-[130px]"
              >
                {ALL_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.native} ({l.name})
                  </option>
                ))}
              </select>
            </div>

            {user && (
              <div className="relative">
                <button
                  onClick={() => setNotifOpen((v) => !v)}
                  className="relative p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                  aria-label="Notifications"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 bg-emerald-700 text-white text-[10px] font-bold rounded-full flex items-center justify-center tabular-nums">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-xl shadow-lg z-50 overflow-hidden">
                    <div className="px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-900">Notifications</span>
                      <button
                        onClick={markAllRead}
                        className="text-xs text-emerald-700 hover:underline font-medium"
                      >
                        Mark all read
                      </button>
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                      {notifications.length === 0 ? (
                        <p className="p-4 text-xs text-slate-500 text-center">No recent notifications.</p>
                      ) : (
                        notifications.map((n) => (
                          <div
                            key={n.id}
                            onClick={() => {
                              setNotifOpen(false);
                              if (n.related_id) navigate(`/bidding/${n.related_id}`);
                            }}
                            className={`p-3 cursor-pointer hover:bg-slate-50 transition-colors ${
                              n.is_read ? 'opacity-70' : 'bg-emerald-50/40'
                            }`}
                          >
                            <p className="text-xs font-semibold text-slate-900">{n.title}</p>
                            <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-[1360px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
