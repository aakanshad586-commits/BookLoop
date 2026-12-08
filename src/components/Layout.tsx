import { useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  BookOpen,
  Compass,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusCircle,
  Repeat,
  Shield,
  Sparkles,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function Layout({ children }: { children: ReactNode }) {
  const {
    user,
    notifications,
    unreadCount,
    logout,
    markNotificationRead,
  } = useAuth();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    navigate('/');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
      isActive
        ? 'bg-blue-50 text-blue-800 font-semibold'
        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[#0F2942] focus:text-white focus:text-sm focus:font-semibold"
      >
        Skip to main content
      </a>

      {/* Main Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <img src="/favicon.svg" alt="BookLoop logo" className="w-9 h-9 rounded-lg" />
            <div>
              <span className="text-lg font-extrabold tracking-tight text-[#0F2942]">
                Book<span className="text-teal-600">Loop</span>
              </span>
              <span className="hidden xl:block text-[10px] font-medium text-slate-500 -mt-1">
                Campus Resource Sharing
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-1" aria-label="Primary Navigation">
            <NavLink to="/marketplace" className={navLinkClass}>
              <Compass className="w-4 h-4" aria-hidden="true" />
              Marketplace
            </NavLink>
            <NavLink to="/recommendations" className={navLinkClass}>
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              Recommendations
            </NavLink>
            <NavLink to="/impact" className={navLinkClass}>
              <BarChart3 className="w-4 h-4" aria-hidden="true" />
              Impact
            </NavLink>
            {user && (
              <>
                <NavLink to="/dashboard" className={navLinkClass}>
                  <LayoutDashboard className="w-4 h-4" aria-hidden="true" />
                  Dashboard
                </NavLink>
                <NavLink to="/resources/new" className={navLinkClass}>
                  <PlusCircle className="w-4 h-4" aria-hidden="true" />
                  Add Resource
                </NavLink>
                <NavLink to="/requests" className={navLinkClass}>
                  <Repeat className="w-4 h-4" aria-hidden="true" />
                  Requests
                </NavLink>
                {user.role === 'admin' && (
                  <NavLink to="/admin" className={navLinkClass}>
                    <Shield className="w-4 h-4" aria-hidden="true" />
                    Admin
                  </NavLink>
                )}
              </>
            )}
          </nav>

          {/* Right Actions */}
          <div className="hidden lg:flex items-center gap-2">
            {user ? (
              <>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setNotifOpen((v) => !v)}
                    className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    aria-label="Notifications"
                    aria-expanded={notifOpen}
                  >
                    <Bell className="w-5 h-5" />
                    {unreadCount > 0 && (
                      <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-teal-600 text-white text-[10px] font-bold flex items-center justify-center">
                        {unreadCount}
                      </span>
                    )}
                  </button>

                  {notifOpen && (
                    <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-xl border border-slate-200 p-3 z-50">
                      <div className="flex items-center justify-between mb-2 pb-2 border-b border-slate-100">
                        <span className="text-sm font-bold text-slate-900">Notifications</span>
                        <span className="text-xs text-slate-500">{unreadCount} unread</span>
                      </div>
                      <div className="max-h-72 overflow-y-auto space-y-2">
                        {notifications.length === 0 ? (
                          <p className="text-xs text-slate-500 py-4 text-center">
                            No notifications yet.
                          </p>
                        ) : (
                          notifications.slice(0, 8).map((n) => (
                            <button
                              key={n.id}
                              type="button"
                              onClick={() => {
                                void markNotificationRead(n.id);
                                setNotifOpen(false);
                                if (n.related_request_id) navigate('/requests');
                              }}
                              className={`w-full text-left p-2.5 rounded-lg text-xs transition-colors ${
                                n.is_read
                                  ? 'bg-slate-50 text-slate-600'
                                  : 'bg-blue-50/70 text-slate-900 border border-blue-100'
                              }`}
                            >
                              <p className="font-semibold">{n.title}</p>
                              <p className="mt-0.5 text-slate-600">{n.message}</p>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <Link
                  to="/profile"
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-sm font-medium text-slate-800"
                >
                  <UserIcon className="w-4 h-4 text-blue-700" aria-hidden="true" />
                  <span className="max-w-[120px] truncate">{user.name}</span>
                  <span className="text-xs font-bold text-teal-700 bg-teal-50 px-1.5 py-0.5 rounded">
                    {user.trust_score} pts
                  </span>
                </Link>

                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium text-slate-600 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 rounded-xl text-sm font-semibold bg-[#0F2942] hover:bg-blue-900 text-white transition-colors"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="lg:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            aria-label="Toggle Menu"
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav"
          >
            {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <nav
            id="mobile-nav"
            aria-label="Mobile Navigation"
            className="lg:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2"
          >
            <NavLink to="/marketplace" className={navLinkClass} onClick={() => setMobileOpen(false)}>
              <Compass className="w-4 h-4" />
              Marketplace
            </NavLink>
            <NavLink
              to="/recommendations"
              className={navLinkClass}
              onClick={() => setMobileOpen(false)}
            >
              <Sparkles className="w-4 h-4" />
              Recommendations
            </NavLink>
            <NavLink to="/impact" className={navLinkClass} onClick={() => setMobileOpen(false)}>
              <BarChart3 className="w-4 h-4" />
              Community Impact
            </NavLink>
            {user ? (
              <>
                <NavLink to="/dashboard" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                  <LayoutDashboard className="w-4 h-4" />
                  Dashboard
                </NavLink>
                <NavLink
                  to="/resources/new"
                  className={navLinkClass}
                  onClick={() => setMobileOpen(false)}
                >
                  <PlusCircle className="w-4 h-4" />
                  Add Resource
                </NavLink>
                <NavLink to="/requests" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                  <Repeat className="w-4 h-4" />
                  Borrowing Requests
                </NavLink>
                <NavLink to="/profile" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                  <UserIcon className="w-4 h-4" />
                  Profile ({user.trust_score} pts)
                </NavLink>
                {user.role === 'admin' && (
                  <NavLink to="/admin" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                    <Shield className="w-4 h-4" />
                    Admin Dashboard
                  </NavLink>
                )}
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-rose-700 hover:bg-rose-50"
                >
                  <LogOut className="w-4 h-4" />
                  Logout
                </button>
              </>
            ) : (
              <div className="pt-2 flex flex-col gap-2">
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="w-full text-center py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="w-full text-center py-2.5 rounded-xl bg-[#0F2942] text-white text-sm font-semibold"
                >
                  Get Started
                </Link>
              </div>
            )}
          </nav>
        )}
      </header>

      {/* Main Content */}
      <main id="main-content" className="flex-1">
        {children}
      </main>

      {/* Footer */}
      <footer className="bg-[#0F2942] text-slate-300 border-t border-slate-800 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <BookOpen className="w-5 h-5 text-teal-400" aria-hidden="true" />
              <span className="text-lg font-bold text-white">BookLoop</span>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">
              Smart Campus Resource Sharing Platform. Share More. Spend Less. Learn Together.
            </p>
            <p className="text-xs text-teal-300 mt-2 font-medium">
              Hackathon Theme: Campus &amp; Industries: Building Smarter Ecosystems
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-3">Platform Navigation</h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to="/marketplace" className="hover:text-teal-300 transition-colors">
                  Resource Marketplace
                </Link>
              </li>
              <li>
                <Link to="/recommendations" className="hover:text-teal-300 transition-colors">
                  Weighted Smart Matching
                </Link>
              </li>
              <li>
                <Link to="/impact" className="hover:text-teal-300 transition-colors">
                  Community Impact Dashboard
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-teal-300 transition-colors">
                  Student Login
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-3">Architecture &amp; Trust</h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Built with React, TypeScript, Tailwind CSS, Recharts, and Supabase PostgreSQL with Row
              Level Security (RLS). Recommendations use a transparent weighted intelligent matching
              algorithm; trust scores derive strictly from verified completed returns.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
