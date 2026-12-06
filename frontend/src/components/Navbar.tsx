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

  const roleBadgeLabel =
    user?.role === 'ADMIN'
      ? 'Admin'
      : user?.role === 'MANAGER'
      ? 'Manager'
      : user?.role === 'DOCTOR'
      ? 'Doctor'
      : user?.role === 'CUSTOMER'
      ? 'Patient'
      : null;

  const navLinks = [
    { href: '/search', label: 'Find Doctors', show: true },
    { href: '/patient/dashboard', label: 'My Appointments', show: user?.role === 'CUSTOMER' },
    { href: '/doctor/dashboard', label: 'Doctor Clinic', show: user?.role === 'DOCTOR' },
    {
      href: '/manager/dashboard',
      label: 'Manager Workspace',
      show: user?.role === 'MANAGER' || user?.role === 'ADMIN',
    },
    {
      href: '/manager/reports',
      label: 'Reports & Analytics',
      show: user?.role === 'MANAGER' || user?.role === 'ADMIN',
    },
    { href: '/admin/dashboard', label: 'Admin Workspace', show: user?.role === 'ADMIN' },
  ].filter((link) => link.show);

  return (
    <nav className="bg-white/95 backdrop-blur-md border-b border-slate-200 text-slate-900 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center gap-5">
            <Link href="/" className="flex items-center gap-2.5 group">
              <span className="w-9 h-9 rounded-xl bg-emerald-600 flex items-center justify-center font-black text-white text-xl shadow-sm group-hover:bg-emerald-700 transition">
                +
              </span>
              <span className="text-xl font-extrabold tracking-tight text-slate-900">
                Medi<span className="text-emerald-600">Channel</span>
              </span>
            </Link>

            {roleBadgeLabel && (
              <span className="hidden sm:inline-flex items-center px-3 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold shadow-xs">
                {roleBadgeLabel}
              </span>
            )}

            <div className="hidden md:flex items-center gap-1 text-sm font-medium ml-2">
              {navLinks.map((link) => {
                const isActive = pathname === link.href || pathname?.startsWith(`${link.href}/`);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`px-3 py-1.5 rounded-xl transition ${
                      isActive
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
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
                    className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 transition relative"
                    title="Notifications"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                    </svg>
                    {unreadCount > 0 && (
                      <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-[10px] font-bold rounded-full w-5 h-5 flex items-center justify-center shadow-sm animate-pulse">
                        {unreadCount}
                      </span>
                    )}
                  </button>

                  {/* Notification Dropdown */}
                  {showDrawer && (
                    <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden z-50">
                      <div className="p-3.5 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
                        <span className="text-sm font-bold text-slate-900">Live Notifications</span>
                        <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-semibold">
                          {notifications.length} total
                        </span>
                      </div>
                      <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                        {notifications.length === 0 ? (
                          <div className="p-6 text-center text-sm text-slate-500">No notifications yet</div>
                        ) : (
                          notifications.slice(0, 10).map((n) => (
                            <div key={n.id} className={`p-3.5 text-sm ${!n.read ? 'bg-emerald-50/60' : ''}`}>
                              <div className="font-semibold text-emerald-700">{n.title}</div>
                              <div className="text-slate-600 text-xs mt-1 leading-relaxed">{n.message}</div>
                              <div className="text-[10px] text-slate-400 mt-1.5">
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
                    className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-amber-100 text-amber-800 border border-amber-300 animate-pulse hover:bg-amber-200"
                  >
                    ⚠️ Set Permanent Password
                  </button>
                )}

                <div className="hidden sm:flex items-center gap-2 pl-2 pr-3 py-1 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-700 text-[10px] uppercase tracking-wider font-bold">
                    {user.role}
                  </span>
                  <span className="text-xs text-slate-700 font-medium leading-tight max-w-[160px] truncate">
                    {user.name || user.email}
                  </span>
                </div>

                <button
                  onClick={logout}
                  className="px-3.5 py-1.5 text-xs font-semibold rounded-xl bg-white text-slate-700 hover:bg-slate-100 border border-slate-300 transition"
                >
                  Log out
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/login"
                  className="px-4 py-2 text-sm font-medium rounded-xl text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition"
                >
                  Log In
                </Link>
                <Link
                  href="/register"
                  className="px-4 py-2 text-sm font-semibold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm transition"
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
              className="md:hidden p-2 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 hover:bg-slate-200"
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
          <div className="md:hidden py-3 border-t border-slate-200 space-y-1">
            {navLinks.map((link) => {
              const isActive = pathname === link.href || pathname?.startsWith(`${link.href}/`);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`block px-3 py-2 rounded-xl text-sm font-medium transition ${
                    isActive
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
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
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-slate-200 max-w-md w-full rounded-3xl p-6 sm:p-8 shadow-2xl space-y-4">
            <div className="flex justify-between items-start border-b border-slate-200 pb-3">
              <div>
                <span className="text-[10px] uppercase font-bold tracking-wider text-amber-700 px-2 py-0.5 rounded bg-amber-100 border border-amber-200">
                  Security Requirement (BR-10)
                </span>
                <h3 className="text-xl font-bold text-slate-900 mt-1">Set Your Permanent Password</h3>
                <p className="text-xs text-slate-500">
                  You are logged in with a temporary password or must change your credentials to continue.
                </p>
              </div>
              {!user?.mustChangePassword && (
                <button onClick={() => setShowPasswordModal(false)} className="text-slate-400 hover:text-slate-700 text-xl">
                  &times;
                </button>
              )}
            </div>

            {passwordSuccess ? (
              <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl text-center text-sm font-bold">
                ✓ Password changed successfully! Reloading session...
              </div>
            ) : (
              <form onSubmit={handleChangePassword} className="space-y-4">
                {passwordError && (
                  <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-semibold">
                    {passwordError}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Current Password</label>
                  <input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter current / temporary password"
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 text-sm focus:border-emerald-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    New Permanent Password
                  </label>
                  <input
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 8 chars with letter, digit &amp; symbol"
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 text-sm focus:border-emerald-500 outline-none"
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
                      className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200"
                    >
                      Cancel
                    </button>
                  )}
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700"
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
