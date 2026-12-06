'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import Pagination, { paginateItems } from '@/components/Pagination';

export default function HomePage() {
  const { user, login } = useAuth();
  const [sessions, setSessions] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [specialisations, setSpecialisations] = useState<any[]>([]);
  const [notices, setNotices] = useState<any[]>([]);
  const [noticesPage, setNoticesPage] = useState(1);
  const [sessionsPage, setSessionsPage] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiFetch<any[]>('/api/sessions').catch(() => []),
      apiFetch<any[]>('/api/doctors').catch(() => []),
      apiFetch<any[]>('/api/specialisations').catch(() => []),
      apiFetch<any[]>('/api/notices').catch(() => []),
    ]).then(([sessData, docData, specData, noticeData]) => {
      setSessions(sessData || []);
      setDoctors(docData || []);
      setSpecialisations(specData || []);
      setNotices(noticeData || []);
      setLoading(false);
    });
  }, []);

  const sessionsThisWeekCount = sessions.filter((s) => {
    if (!s.sessionDate) return false;
    const [year, month, day] = String(s.sessionDate).split('-').map(Number);
    if (!year || !month || !day) return false;
    const sessionDay = new Date(year, month - 1, day);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diffDays = Math.round((sessionDay.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    return diffDays >= 0 && diffDays < 7;
  }).length;

  const handleQuickLogin = async (email: string) => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password: 'Password123!' }),
      });
      const data = await res.json();
      if (res.ok) {
        login(data, data.token);
      } else {
        alert(data.message || 'Login failed');
      }
    } catch (e: any) {
      alert(e.message || 'Connection error');
    }
  };

  const overviewStats = [
    {
      label: 'Visiting Doctors',
      value: doctors.length,
      subtitle: 'Registered consultants available',
      accentClass: 'text-teal-400',
      badgeClass: 'bg-teal-500/10 border-teal-500/25 text-teal-400',
      iconPath: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z',
    },
    {
      label: 'Specialisations',
      value: specialisations.length,
      subtitle: 'Medical departments covered',
      accentClass: 'text-emerald-400',
      badgeClass: 'bg-emerald-500/10 border-emerald-500/25 text-emerald-400',
      iconPath: 'M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10',
    },
    {
      label: 'Sessions This Week',
      value: sessionsThisWeekCount,
      subtitle: 'Upcoming clinics in the next 7 days',
      accentClass: 'text-amber-400',
      badgeClass: 'bg-amber-500/10 border-amber-500/25 text-amber-400',
      iconPath: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z',
    },
  ];

  const portalHref =
    user?.role === 'ADMIN'
      ? '/admin/dashboard'
      : user?.role === 'MANAGER'
      ? '/manager/dashboard'
      : user?.role === 'DOCTOR'
      ? '/doctor/dashboard'
      : '/patient/dashboard';

  return (
    <div className="space-y-10">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-teal-950/80 via-slate-900 to-slate-950 border border-teal-500/20 p-6 sm:p-10 lg:p-12 shadow-2xl">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 w-80 h-80 rounded-full bg-teal-500/10 blur-3xl"
        />
        <div className="relative grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-teal-500/10 border border-teal-500/30 text-teal-300 text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-teal-400 animate-ping"></span>
              Lanka Care Hospital, Colombo • Live Channelling
            </div>
            <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight leading-[1.12]">
              Seamless Hospital Channelling &amp;{' '}
              <span className="bg-gradient-to-r from-teal-300 to-emerald-400 bg-clip-text text-transparent">
                Real-Time
              </span>{' '}
              Appointments
            </h1>
            <p className="text-slate-300 text-base sm:text-lg leading-relaxed max-w-2xl">
              Book physical clinic examinations and private online consultations with leading hospital specialists. Follow your queue number live, consult in encrypted chat rooms, and receive digital prescriptions instantly.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href="/search"
                className="px-6 py-3.5 rounded-xl bg-teal-500 text-slate-950 font-bold text-sm hover:bg-teal-400 shadow-lg shadow-teal-500/25 transition transform hover:-translate-y-0.5"
              >
                Book a Doctor Now &rarr;
              </Link>
              {user ? (
                <Link
                  href={portalHref}
                  className="px-6 py-3.5 rounded-xl bg-slate-800/90 text-white font-semibold text-sm hover:bg-slate-700 border border-slate-700 transition"
                >
                  Open My Portal
                </Link>
              ) : (
                <Link
                  href="/register"
                  className="px-6 py-3.5 rounded-xl bg-slate-800/90 text-white font-semibold text-sm hover:bg-slate-700 border border-slate-700 transition"
                >
                  Create Patient Account
                </Link>
              )}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-slate-950/75 backdrop-blur-md border border-slate-800/90 p-5 sm:p-6 space-y-4 shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-teal-400">
                  Clinical Care Highlights
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-semibold">
                  AES-256-GCM Secured
                </span>
              </div>

              <div className="space-y-3 text-xs">
                <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-900/80 border border-slate-800/80">
                  <span className="w-8 h-8 rounded-lg bg-teal-500/15 text-teal-300 flex items-center justify-center shrink-0 font-bold">
                    #
                  </span>
                  <div>
                    <div className="font-bold text-white">Live Queue Tracking</div>
                    <div className="text-slate-400 mt-0.5">See real-time token updates and estimated consultation times.</div>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-900/80 border border-slate-800/80">
                  <span className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-300 flex items-center justify-center shrink-0 font-bold">
                    Rx
                  </span>
                  <div>
                    <div className="font-bold text-white">Encrypted Online Consultations</div>
                    <div className="text-slate-400 mt-0.5">Private doctor-patient chat rooms and printable digital prescriptions.</div>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-900/80 border border-slate-800/80">
                  <span className="w-8 h-8 rounded-lg bg-amber-500/15 text-amber-300 flex items-center justify-center shrink-0 font-bold">
                    ✓
                  </span>
                  <div>
                    <div className="font-bold text-white">Instant Slot Availability</div>
                    <div className="text-slate-400 mt-0.5">Physical clinic rooms and remote consultations updated live.</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Hospital Live Totals */}
      <section aria-label="Hospital summary statistics" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {overviewStats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl bg-slate-900/90 border border-slate-800 hover:border-slate-700 transition p-6 flex items-start justify-between gap-4 shadow-lg"
          >
            <div className="space-y-1.5">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                {stat.label}
              </div>
              <div className={`text-4xl font-black tracking-tight ${stat.accentClass}`}>
                {loading ? '—' : stat.value}
              </div>
              <div className="text-xs text-slate-400">
                {stat.subtitle}
              </div>
            </div>
            <div className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${stat.badgeClass}`}>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={stat.iconPath} />
              </svg>
            </div>
          </div>
        ))}
      </section>

      {/* Hospital Notices */}
      {notices.length > 0 && (() => {
        const NOTICES_PAGE_SIZE = 4;
        const pagedNotices = paginateItems(notices, noticesPage, NOTICES_PAGE_SIZE);
        return (
          <section className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6">
            <div className="flex items-center gap-2 mb-4 text-teal-400 font-semibold text-sm uppercase tracking-wider">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Hospital Announcements &amp; Notices
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              {pagedNotices.items.map((n) => (
                <div key={n.id} className="p-4 rounded-xl bg-slate-950/60 border border-slate-800/80">
                  <h4 className="font-bold text-white text-base mb-1">{n.title}</h4>
                  <p className="text-slate-400 text-sm leading-relaxed">{n.content}</p>
                </div>
              ))}
            </div>
            <Pagination
              currentPage={pagedNotices.safePage}
              totalItems={notices.length}
              pageSize={NOTICES_PAGE_SIZE}
              onPageChange={setNoticesPage}
              itemLabel="notices"
            />
          </section>
        );
      })()}

      {/* Today's Active Channelling Sessions */}
      <section className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h2 className="text-2xl font-bold text-white tracking-tight">Available Channelling Sessions</h2>
            <p className="text-sm text-slate-400">Live booking slots for today and upcoming clinics</p>
          </div>
          <Link href="/search" className="text-sm font-semibold text-teal-400 hover:text-teal-300">
            View All Doctors &rarr;
          </Link>
        </div>

        {loading ? (
          <div className="text-center py-12 text-slate-500">Loading live sessions...</div>
        ) : (() => {
          const SESSIONS_PAGE_SIZE = 4;
          const pagedSessions = paginateItems(sessions, sessionsPage, SESSIONS_PAGE_SIZE);
          return (
            <div>
              <div className="grid md:grid-cols-2 gap-6">
                {pagedSessions.items.map((s) => (
              <div
                key={s.id}
                className="p-6 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition flex flex-col justify-between space-y-4"
              >
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-md bg-slate-800 text-teal-300 border border-slate-700">
                      {s.specialisationName}
                    </span>
                    <h3 className="text-xl font-bold text-white mt-2">{s.doctorName}</h3>
                    <div className="text-xs text-slate-400 mt-1">
                      {s.sessionType === 'PHYSICAL' ? `Room: ${s.roomNumber}` : 'Online Video/Chat Clinic'}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-lg font-black text-white">LKR {s.fee.toLocaleString()}</span>
                    <div className="text-[10px] text-slate-400">Hospital Fee</div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 py-3 border-y border-slate-800/80 text-center text-xs">
                  <div>
                    <div className="text-slate-500">Date &amp; Time</div>
                    <div className="font-semibold text-slate-200 mt-0.5">{s.sessionDate} {s.startTime.slice(0, 5)}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Now Serving</div>
                    <div className="font-bold text-amber-400 mt-0.5">#{s.currentServingNumber || 0}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Slots Left</div>
                    <div className="font-bold text-teal-400 mt-0.5">{s.availableCount} / {s.maxPatients}</div>
                  </div>
                </div>

                <div className="flex justify-between items-center pt-2">
                  <span className={`text-xs px-2.5 py-1 rounded-full font-semibold ${
                    s.status === 'IN_PROGRESS' ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' :
                    s.status === 'OPEN' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' :
                    'bg-slate-800 text-slate-400'
                  }`}>
                    {s.status}
                  </span>
                  <Link
                    href={`/patient/book/${s.id}`}
                    className="px-4 py-2 rounded-xl bg-teal-500 text-slate-950 font-bold text-xs hover:bg-teal-400 transition"
                  >
                    Channel Now
                  </Link>
                </div>
              </div>
            ))}
              </div>
              <Pagination
                currentPage={pagedSessions.safePage}
                totalItems={sessions.length}
                pageSize={SESSIONS_PAGE_SIZE}
                onPageChange={setSessionsPage}
                itemLabel="sessions"
              />
            </div>
          );
        })()}
      </section>

      {/* Presentation & Testing Sandbox Accounts Quick-Access */}
      <section className="bg-slate-900 border border-slate-800 rounded-3xl p-8">
        <div className="max-w-2xl mb-6">
          <span className="text-xs font-bold uppercase tracking-wider text-teal-400">Testing &amp; Demo Mode</span>
          <h2 className="text-2xl font-bold text-white mt-1">One-Click Role Switcher (Presentation Sandbox)</h2>
          <p className="text-sm text-slate-400 mt-1">
            Test any of the 4 roles with pre-seeded encrypted data and standard password <code className="text-teal-300">Password123!</code>
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            onClick={() => handleQuickLogin('patient.nimal@gmail.com')}
            className="p-4 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 hover:border-teal-500/50 transition text-left space-y-1"
          >
            <span className="text-xs font-bold text-teal-400">CUSTOMER (Patient)</span>
            <div className="font-semibold text-white text-sm">Nimal Fernando</div>
            <div className="text-xs text-slate-400 truncate">patient.nimal@gmail.com</div>
            <div className="text-[10px] text-emerald-400 font-medium">Online session in progress</div>
          </button>

          <button
            onClick={() => handleQuickLogin('dr.perera@medichannel.lk')}
            className="p-4 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 hover:border-teal-500/50 transition text-left space-y-1"
          >
            <span className="text-xs font-bold text-teal-400">DOCTOR (Cardiology)</span>
            <div className="font-semibold text-white text-sm">Dr. Aruna Perera</div>
            <div className="text-xs text-slate-400 truncate">dr.perera@medichannel.lk</div>
            <div className="text-[10px] text-amber-400 font-medium">Clinic live now</div>
          </button>

          <button
            onClick={() => handleQuickLogin('manager@medichannel.lk')}
            className="p-4 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 hover:border-teal-500/50 transition text-left space-y-1"
          >
            <span className="text-xs font-bold text-teal-400">MANAGER</span>
            <div className="font-semibold text-white text-sm">Centre Manager</div>
            <div className="text-xs text-slate-400 truncate">manager@medichannel.lk</div>
            <div className="text-[10px] text-blue-400 font-medium">Reception &amp; Reports</div>
          </button>

          <button
            onClick={() => handleQuickLogin('admin@medichannel.lk')}
            className="p-4 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 hover:border-teal-500/50 transition text-left space-y-1"
          >
            <span className="text-xs font-bold text-teal-400">ADMIN</span>
            <div className="font-semibold text-white text-sm">IT Administrator</div>
            <div className="text-xs text-slate-400 truncate">admin@medichannel.lk</div>
            <div className="text-[10px] text-purple-400 font-medium">Audit logs &amp; Staff</div>
          </button>
        </div>
      </section>
    </div>
  );
}
