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
      accentClass: 'text-emerald-700',
      badgeClass: 'bg-emerald-50 border-emerald-200 text-emerald-700',
      iconPath: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z',
    },
    {
      label: 'Specialisations',
      value: specialisations.length,
      subtitle: 'Medical departments covered',
      accentClass: 'text-teal-700',
      badgeClass: 'bg-teal-50 border-teal-200 text-teal-700',
      iconPath: 'M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10',
    },
    {
      label: 'Sessions This Week',
      value: sessionsThisWeekCount,
      subtitle: 'Upcoming clinics in the next 7 days',
      accentClass: 'text-emerald-700',
      badgeClass: 'bg-emerald-50 border-emerald-200 text-emerald-700',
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
      <section className="relative overflow-hidden rounded-3xl bg-white border border-slate-200 p-6 sm:p-10 lg:p-12 shadow-sm">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 w-80 h-80 rounded-full bg-emerald-100/70 blur-3xl"
        />
        <div className="relative grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
              Lanka Care Hospital, Colombo • Live Channelling
            </div>
            <h1 className="text-3xl sm:text-5xl font-black text-slate-900 tracking-tight leading-[1.12]">
              Seamless Hospital Channelling &amp;{' '}
              <span className="text-emerald-600">Real-Time</span> Appointments
            </h1>
            <p className="text-slate-600 text-base sm:text-lg leading-relaxed max-w-2xl">
              Book physical clinic examinations and private online consultations with leading hospital specialists. Follow your queue number live, consult in encrypted chat rooms, and receive digital prescriptions instantly.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href="/search"
                className="px-6 py-3.5 rounded-xl bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700 shadow-sm transition transform hover:-translate-y-0.5"
              >
                Book a Doctor Now &rarr;
              </Link>
              {user ? (
                <Link
                  href={portalHref}
                  className="px-6 py-3.5 rounded-xl bg-white text-slate-800 font-semibold text-sm hover:bg-slate-50 border border-slate-300 transition"
                >
                  Open My Portal
                </Link>
              ) : (
                <Link
                  href="/register"
                  className="px-6 py-3.5 rounded-xl bg-white text-slate-800 font-semibold text-sm hover:bg-slate-50 border border-slate-300 transition"
                >
                  Create Patient Account
                </Link>
              )}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                  Clinical Care Highlights
                </span>
                <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">
                  AES-256-GCM Secured
                </span>
              </div>

              <div className="space-y-3 text-xs">
                <div className="flex items-start gap-3 p-3 rounded-xl bg-white border border-slate-200">
                  <span className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 font-bold">
                    #
                  </span>
                  <div>
                    <div className="font-bold text-slate-900">Live Queue Tracking</div>
                    <div className="text-slate-600 mt-0.5">See real-time token updates and estimated consultation times.</div>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 rounded-xl bg-white border border-slate-200">
                  <span className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 font-bold">
                    Rx
                  </span>
                  <div>
                    <div className="font-bold text-slate-900">Encrypted Online Consultations</div>
                    <div className="text-slate-600 mt-0.5">Private doctor-patient chat rooms and printable digital prescriptions.</div>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 rounded-xl bg-white border border-slate-200">
                  <span className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 font-bold">
                    ✓
                  </span>
                  <div>
                    <div className="font-bold text-slate-900">Instant Slot Availability</div>
                    <div className="text-slate-600 mt-0.5">Physical clinic rooms and remote consultations updated live.</div>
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
            className="rounded-2xl bg-white border border-slate-200 hover:border-emerald-300 transition p-6 flex items-start justify-between gap-4 shadow-sm"
          >
            <div className="space-y-1.5">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {stat.label}
              </div>
              <div className={`text-4xl font-black tracking-tight ${stat.accentClass}`}>
                {loading ? '—' : stat.value}
              </div>
              <div className="text-xs text-slate-500">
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
          <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <div className="flex items-center gap-2 mb-4 text-emerald-700 font-bold text-sm uppercase tracking-wider">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Hospital Announcements &amp; Notices
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              {pagedNotices.items.map((n) => (
                <div key={n.id} className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-200/80">
                  <h4 className="font-bold text-slate-900 text-base mb-1">{n.title}</h4>
                  <p className="text-slate-600 text-sm leading-relaxed">{n.content}</p>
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
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Available Channelling Sessions</h2>
            <p className="text-sm text-slate-500">Live booking slots for today and upcoming clinics</p>
          </div>
          <Link href="/search" className="text-sm font-semibold text-emerald-700 hover:text-emerald-800">
            View All Doctors &rarr;
          </Link>
        </div>

        {loading ? (
          <div className="bg-white border border-slate-200 rounded-2xl text-center py-12 text-slate-500 shadow-sm">
            Loading live sessions...
          </div>
        ) : (() => {
          const SESSIONS_PAGE_SIZE = 4;
          const pagedSessions = paginateItems(sessions, sessionsPage, SESSIONS_PAGE_SIZE);
          return (
            <div>
              <div className="grid md:grid-cols-2 gap-6">
                {pagedSessions.items.map((s) => (
                  <div
                    key={s.id}
                    className="p-6 rounded-2xl bg-white border border-slate-200 hover:border-emerald-400 shadow-sm transition flex flex-col justify-between space-y-4"
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {s.specialisationName}
                        </span>
                        <h3 className="text-xl font-bold text-slate-900 mt-2">{s.doctorName}</h3>
                        <div className="text-xs text-slate-500 mt-1">
                          {s.sessionType === 'PHYSICAL' ? `Room: ${s.roomNumber}` : 'Online Video/Chat Clinic'}
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="text-lg font-black text-slate-900">LKR {s.fee.toLocaleString()}</span>
                        <div className="text-[10px] text-slate-500">Hospital Fee</div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 py-3 border-y border-slate-200 text-center text-xs">
                      <div>
                        <div className="text-slate-500">Date &amp; Time</div>
                        <div className="font-semibold text-slate-800 mt-0.5">{s.sessionDate} {s.startTime.slice(0, 5)}</div>
                      </div>
                      <div>
                        <div className="text-slate-500">Now Serving</div>
                        <div className="font-bold text-amber-600 mt-0.5">#{s.currentServingNumber || 0}</div>
                      </div>
                      <div>
                        <div className="text-slate-500">Slots Left</div>
                        <div className="font-bold text-emerald-700 mt-0.5">{s.availableCount} / {s.maxPatients}</div>
                      </div>
                    </div>

                    <div className="flex justify-between items-center pt-2">
                      <span className={`text-xs px-2.5 py-1 rounded-full font-semibold ${
                        s.status === 'IN_PROGRESS' ? 'bg-amber-100 text-amber-800 border border-amber-200' :
                        s.status === 'OPEN' ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' :
                        'bg-slate-100 text-slate-600'
                      }`}>
                        {s.status}
                      </span>
                      <Link
                        href={`/patient/book/${s.id}`}
                        className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700 transition"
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
      <section className="bg-white border border-slate-200 rounded-3xl p-8 shadow-sm">
        <div className="max-w-2xl mb-6">
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">Testing &amp; Demo Mode</span>
          <h2 className="text-2xl font-bold text-slate-900 mt-1">One-Click Role Switcher (Presentation Sandbox)</h2>
          <p className="text-sm text-slate-600 mt-1">
            Test any of the 4 roles with pre-seeded encrypted data and standard password{' '}
            <code className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold">Password123!</code>
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            onClick={() => handleQuickLogin('patient.nimal@gmail.com')}
            className="p-4 rounded-xl bg-slate-50 hover:bg-emerald-50/70 border border-slate-200 hover:border-emerald-400 transition text-left space-y-1"
          >
            <span className="text-xs font-bold text-emerald-700">CUSTOMER (Patient)</span>
            <div className="font-semibold text-slate-900 text-sm">Nimal Fernando</div>
            <div className="text-xs text-slate-500 truncate">patient.nimal@gmail.com</div>
            <div className="text-[10px] text-emerald-700 font-medium">Online session in progress</div>
          </button>

          <button
            onClick={() => handleQuickLogin('dr.perera@medichannel.lk')}
            className="p-4 rounded-xl bg-slate-50 hover:bg-emerald-50/70 border border-slate-200 hover:border-emerald-400 transition text-left space-y-1"
          >
            <span className="text-xs font-bold text-emerald-700">DOCTOR (Cardiology)</span>
            <div className="font-semibold text-slate-900 text-sm">Dr. Aruna Perera</div>
            <div className="text-xs text-slate-500 truncate">dr.perera@medichannel.lk</div>
            <div className="text-[10px] text-amber-700 font-medium">Clinic live now</div>
          </button>

          <button
            onClick={() => handleQuickLogin('manager@medichannel.lk')}
            className="p-4 rounded-xl bg-slate-50 hover:bg-emerald-50/70 border border-slate-200 hover:border-emerald-400 transition text-left space-y-1"
          >
            <span className="text-xs font-bold text-emerald-700">MANAGER</span>
            <div className="font-semibold text-slate-900 text-sm">Centre Manager</div>
            <div className="text-xs text-slate-500 truncate">manager@medichannel.lk</div>
            <div className="text-[10px] text-blue-700 font-medium">Reception &amp; Reports</div>
          </button>

          <button
            onClick={() => handleQuickLogin('admin@medichannel.lk')}
            className="p-4 rounded-xl bg-slate-50 hover:bg-emerald-50/70 border border-slate-200 hover:border-emerald-400 transition text-left space-y-1"
          >
            <span className="text-xs font-bold text-emerald-700">ADMIN</span>
            <div className="font-semibold text-slate-900 text-sm">IT Administrator</div>
            <div className="text-xs text-slate-500 truncate">admin@medichannel.lk</div>
            <div className="text-[10px] text-purple-700 font-medium">Audit logs &amp; Staff</div>
          </button>
        </div>
      </section>
    </div>
  );
}
