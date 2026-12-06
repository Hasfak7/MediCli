'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';
import { createStompClient } from '@/lib/websocket';

export default function Navbar() {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [showDrawer, setShowDrawer] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Forced / Requested Password Change
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState(false);

  useEffect(() => {
    if (user?.mustChangePassword) {
      setShowPasswordModal(true);
    }
  }, [user]);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    try {
      await apiFetch('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setPasswordSuccess(true);
      setTimeout(() => {
        setShowPasswordModal(false);
        setPasswordSuccess(false);
        window.location.reload();
      }, 1500);
    } catch (err: any) {
      setPasswordError(err.message || 'Password update failed');
    }
  };

  useEffect(() => {
    if (!user) return;

    // Load initial notifications
    apiFetch<any[]>('/api/notifications')
      .then((data) => setNotifications(data || []))
      .catch(() => {});

    // WebSocket subscription for instant notification push (RT-04)
    const client = createStompClient(() => {
      client.subscribe(`/topic/notifications/${user.id}`, (msg) => {
        try {
          const newNotif = JSON.parse(msg.body);
          setNotifications((prev) => [newNotif, ...prev]);
        } catch {}
      });
    });

    client.activate();
    return () => {
      client.deactivate();
    };
  }, [user]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const markAllRead = async () => {
    for (const n of notifications.filter((n) => !n.read)) {
      try {
        await apiFetch(`/api/notifications/${n.id}/read`, { method: 'PATCH' });
      } catch {}
    }
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const navLinks = [
    { href: '/search', label: 'Find Doctors', show: true },
    { href: '/patient/dashboard', label: 'My Appointments', show: user?.role === 'CUSTOMER' },
    { href: '/doctor/dashboard', label: 'Doctor Clinic', show: user?.role === 'DOCTOR' },
    {
      href: '/manager/dashboard',
      label: 'Reception & Sessions',
      show: user?.role === 'MANAGER' || user?.role === 'ADMIN',
    },
    {
      href: '/manager/reports',
      label: 'Reports & Analytics',
      show: user?.role === 'MANAGER' || user?.role === 'ADMIN',
    },
    { href: '/admin/dashboard', label: 'Admin Control & Logs', show: user?.role === 'ADMIN' },
  ].filter((link) => link.show);

  return (
    <nav className="bg-slate-950/85 backdrop-blur-xl border-b border-slate-800/80 text-white sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center gap-2.5 group">
              <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-teal-400 to-emerald-500 flex items-center justify-center font-black text-slate-950 text-xl shadow-md shadow-teal-500/20 group-hover:scale-105 transition-transform">
                +
              </span>
              <div className="leading-none">
                <span className="text-lg font-extrabold tracking-tight text-white">
                  Medi<span className="text-teal-400">Channel</span>
                </span>
                <span className="block text-[9px] uppercase tracking-widest text-slate-400 font-semibold">
                  Lanka Care
                </span>
              </div>
            </Link>

            <div className="hidden md:flex items-center gap-1 text-sm font-medium">
              {navLinks.map((link) => {
                const isActive = pathname === link.href || pathname?.startsWith(`${link.href}/`);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`px-3 py-1.5 rounded-xl transition ${
                      isActive
                        ? 'bg-teal-500/15 text-teal-300 border border-teal-500/30 font-semibold'
                        : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {user ? (
              <div className="flex items-center gap-2.5">
                {/* Notification Bell */}
                <div className="relative">
                  <button
                    onClick={() => {
                      setShowDrawer(!showDrawer);
                      if (!showDrawer && unreadCount > 0) markAllRead();
                    }}
                    className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white transition relative"
                    title="Notifications"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                    </svg>
                    {unreadCount > 0 && (
                      <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-[10px] font-bold rounded-full w-5 h-5 flex items-center justify-center shadow-sm shadow-rose-500/40 animate-pulse">
                        {unreadCount}
                      </span>
                    )}
                  </button>

                  {/* Notification Dropdown */}
                  {showDrawer && (
                    <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden z-50">
                      <div className="p-3.5 bg-slate-950/90 border-b border-slate-800 flex justify-between items-center">
                        <span className="text-sm font-semibold text-white">Live Notifications</span>
                        <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-teal-300 font-medium">{notifications.length} total</span>
                      </div>
                      <div className="max-h-80 overflow-y-auto divide-y divide-slate-800/70">
                        {notifications.length === 0 ? (
                          <div className="p-6 text-center text-sm text-slate-400">No notifications yet</div>
                        ) : (
                          notifications.slice(0, 10).map((n) => (
                            <div key={n.id} className={`p-3.5 text-sm ${!n.read ? 'bg-teal-950/30' : ''}`}>
                              <div className="font-semibold text-teal-300">{n.title}</div>
                              <div className="text-slate-300 text-xs mt-1 leading-relaxed">{n.message}</div>
                              <div className="text-[10px] text-slate-500 mt-1.5">
                                {new Date(n.createdAt).toLocaleTimeString()}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {user.mustChangePassword && (
                  <button
                    onClick={() => setShowPasswordModal(true)}
                    className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/40 animate-pulse hover:bg-amber-500/30"
                  >
                    ⚠️ Set Permanent Password
                  </button>
                )}

                <div className="hidden sm:flex items-center gap-2.5 pl-2 pr-3 py-1 rounded-xl bg-slate-900/90 border border-slate-800">
                  <div className="w-7 h-7 rounded-lg bg-teal-500/15 border border-teal-500/30 text-teal-300 font-bold text-xs flex items-center justify-center uppercase">
                    {(user.name || user.email || 'U').charAt(0)}
                  </div>
                  <div className="flex flex-col items-end text-right gap-0.5">
                    <span className="text-xs text-slate-200 font-semibold leading-tight">{user.name || user.email}</span>
                    <span className="text-[10px] uppercase tracking-wider text-teal-400 font-bold leading-tight">{user.role}</span>
                  </div>
                </div>

                <button
                  onClick={logout}
                  className="px-3 py-2 text-xs font-semibold rounded-xl bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 border border-rose-500/30 transition"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/login"
                  className="px-4 py-2 text-sm font-medium rounded-xl text-slate-300 hover:text-white hover:bg-slate-900 transition"
                >
                  Log In
                </Link>
                <Link
                  href="/register"
                  className="px-4 py-2 text-sm font-semibold rounded-xl bg-teal-500 text-slate-950 hover:bg-teal-400 shadow-sm shadow-teal-500/20 transition"
                >
                  Register
                </Link>
              </div>
            )}

            {/* Mobile Nav Toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle navigation menu"
              className="md:hidden p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                {mobileMenuOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden py-3 border-t border-slate-800/80 space-y-1">
            {navLinks.map((link) => {
              const isActive = pathname === link.href || pathname?.startsWith(`${link.href}/`);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`block px-3 py-2 rounded-xl text-sm font-medium transition ${
                    isActive
                      ? 'bg-teal-500/15 text-teal-300 border border-teal-500/30'
                      : 'text-slate-300 hover:text-white hover:bg-slate-900'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {/* Must Change Password Modal */}
      {showPasswordModal && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-amber-500/40 max-w-md w-full rounded-3xl p-6 sm:p-8 shadow-2xl space-y-4">
            <div className="flex justify-between items-start border-b border-slate-800 pb-3">
              <div>
                <span className="text-[10px] uppercase font-bold tracking-wider text-amber-400 px-2 py-0.5 rounded bg-amber-950/60 border border-amber-800/60">
                  Security Requirement (BR-10)
                </span>
                <h3 className="text-xl font-bold text-white mt-1">Set Your Permanent Password</h3>
                <p className="text-xs text-slate-400">
                  You are logged in with a temporary password or must change your credentials to continue.
                </p>
              </div>
              {!user?.mustChangePassword && (
                <button onClick={() => setShowPasswordModal(false)} className="text-slate-400 hover:text-white text-xl">
                  &times;
                </button>
              )}
            </div>

            {passwordSuccess ? (
              <div className="p-4 bg-emerald-500/20 text-emerald-300 rounded-xl text-center text-sm font-bold">
                ✓ Password changed successfully! Reloading session...
              </div>
            ) : (
              <form onSubmit={handleChangePassword} className="space-y-4">
                {passwordError && (
                  <div className="p-3 bg-rose-500/20 text-rose-300 rounded-xl text-xs font-semibold">
                    {passwordError}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Current Password</label>
                  <input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter current / temporary password"
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm focus:border-teal-400 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">
                    New Permanent Password
                  </label>
                  <input
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 8 chars with letter, digit &amp; symbol"
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm focus:border-teal-400 outline-none"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">
                    Password policy: Min 8 characters, at least 1 letter, 1 number, and 1 special symbol (@$!%*#?&amp;).
                  </p>
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  {!user?.mustChangePassword && (
                    <button
                      type="button"
                      onClick={() => setShowPasswordModal(false)}
                      className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold hover:bg-slate-700"
                    >
                      Cancel
                    </button>
                  )}
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-teal-500 text-slate-950 font-bold text-xs hover:bg-teal-400"
                  >
                    Set Password
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}

