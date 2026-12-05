'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';
import { createStompClient } from '@/lib/websocket';

export default function Navbar() {
  const { user, logout } = useAuth();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [showDrawer, setShowDrawer] = useState(false);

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

  return (
    <nav className="bg-slate-900 border-b border-slate-800 text-white sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center gap-8">
            <Link href="/" className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-lg bg-teal-500 flex items-center justify-center font-bold text-slate-950 text-xl">
                +
              </span>
              <span className="text-xl font-bold tracking-tight text-white">
                Medi<span className="text-teal-400">Channel</span>
              </span>
            </Link>

            <div className="hidden md:flex items-center space-x-4 text-sm font-medium">
              <Link href="/search" className="text-slate-300 hover:text-white transition">
                Find Doctors
              </Link>
              {user?.role === 'CUSTOMER' && (
                <>
                  <Link href="/patient/dashboard" className="text-slate-300 hover:text-white transition">
                    My Appointments
                  </Link>
                </>
              )}
              {user?.role === 'DOCTOR' && (
                <Link href="/doctor/dashboard" className="text-slate-300 hover:text-white transition">
                  Doctor Clinic
                </Link>
              )}
              {(user?.role === 'MANAGER' || user?.role === 'ADMIN') && (
                <>
                  <Link href="/manager/dashboard" className="text-slate-300 hover:text-white transition">
                    Reception & Sessions
                  </Link>
                  <Link href="/manager/reports" className="text-slate-300 hover:text-white transition">
                    Reports & Analytics
                  </Link>
                </>
              )}
              {user?.role === 'ADMIN' && (
                <Link href="/admin/dashboard" className="text-slate-300 hover:text-white transition">
                  Admin Control & Logs
                </Link>
              )}
            </div>
          </div>

          <div className="flex items-center gap-4">
            {user ? (
              <div className="flex items-center gap-3">
                {/* Notification Bell */}
                <div className="relative">
                  <button
                    onClick={() => {
                      setShowDrawer(!showDrawer);
                      if (!showDrawer && unreadCount > 0) markAllRead();
                    }}
                    className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition relative"
                    title="Notifications"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                    </svg>
                    {unreadCount > 0 && (
                      <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center animate-pulse">
                        {unreadCount}
                      </span>
                    )}
                  </button>

                  {/* Notification Dropdown */}
                  {showDrawer && (
                    <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-slate-800 border border-slate-700 rounded-xl shadow-2xl overflow-hidden z-50">
                      <div className="p-3 bg-slate-900 border-b border-slate-700 flex justify-between items-center">
                        <span className="text-sm font-semibold">Live Notifications</span>
                        <span className="text-xs text-slate-400">{notifications.length} total</span>
                      </div>
                      <div className="max-h-80 overflow-y-auto divide-y divide-slate-700/50">
                        {notifications.length === 0 ? (
                          <div className="p-4 text-center text-sm text-slate-400">No notifications yet</div>
                        ) : (
                          notifications.slice(0, 10).map((n) => (
                            <div key={n.id} className={`p-3 text-sm ${!n.read ? 'bg-teal-950/30' : ''}`}>
                              <div className="font-medium text-teal-300">{n.title}</div>
                              <div className="text-slate-300 text-xs mt-1">{n.message}</div>
                              <div className="text-[10px] text-slate-400 mt-1">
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

                <div className="hidden sm:flex flex-col items-end text-right gap-0.5">
                  <span className="text-xs text-slate-300 font-medium leading-tight">{user.name || user.email}</span>
                  <span className="text-[10px] uppercase tracking-wider text-teal-400 font-bold leading-tight">{user.role}</span>
                </div>

                <button
                  onClick={logout}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg bg-rose-600/20 text-rose-300 hover:bg-rose-600/30 border border-rose-500/30 transition"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/login"
                  className="px-4 py-2 text-sm font-medium rounded-lg text-slate-300 hover:text-white transition"
                >
                  Log In
                </Link>
                <Link
                  href="/register"
                  className="px-4 py-2 text-sm font-medium rounded-lg bg-teal-500 text-slate-950 font-semibold hover:bg-teal-400 transition"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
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

