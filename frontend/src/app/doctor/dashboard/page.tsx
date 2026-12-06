'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import Pagination, { paginateItems } from '@/components/Pagination';

export default function DoctorDashboard() {
  const { user } = useAuth();
  const router = useRouter();

  const [sessions, setSessions] = useState<any[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<number | null>(null);
  const [patientList, setPatientList] = useState<any[]>([]);
  const [sessionsPage, setSessionsPage] = useState(1);
  const [patientsPage, setPatientsPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [doctorProfile, setDoctorProfile] = useState<any>(null);

  useEffect(() => {
    if (!user || user.role !== 'DOCTOR') {
      router.push('/login');
      return;
    }

    // Load doctors and sessions to find doctor's specific clinics
    Promise.all([
      apiFetch<any[]>('/api/doctors').catch(() => []),
      apiFetch<any[]>('/api/sessions').catch(() => []),
    ]).then(([allDocs, allSess]) => {
      const myDoc = (allDocs || []).find((d: any) => d.userId === user.id || d.userId === user.userId || d.fullName?.toLowerCase() === user.name?.toLowerCase());
      setDoctorProfile(myDoc || null);

      const mySessions = myDoc
        ? (allSess || []).filter((s: any) => s.doctorId === myDoc.id)
        : (allSess || []).filter((s: any) => s.doctorName?.toLowerCase().includes(user.name?.toLowerCase()));

      setSessions(mySessions);
      if (mySessions.length > 0) {
        setSelectedSessionId(mySessions[0].id);
      }
      setLoading(false);
    });
  }, [user, router]);

  useEffect(() => {
    if (!selectedSessionId) return;
    apiFetch<any[]>(`/api/appointments/session/${selectedSessionId}`)
      .then((data) => setPatientList(data || []))
      .catch(() => setPatientList([]));
  }, [selectedSessionId]);

  const handleCallNext = async (appointmentId: number) => {
    try {
      await apiFetch(`/api/appointments/${appointmentId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'IN_CONSULTATION' }),
      });
      // Refresh list
      apiFetch<any[]>(`/api/appointments/session/${selectedSessionId}`).then((d) => setPatientList(d || []));
    } catch (err: any) {
      alert(err.message || 'Call next failed');
    }
  };

  const handleMarkStatus = async (appointmentId: number, status: string) => {
    try {
      await apiFetch(`/api/appointments/${appointmentId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      apiFetch<any[]>(`/api/appointments/session/${selectedSessionId}`).then((d) => setPatientList(d || []));
    } catch (err: any) {
      alert(err.message || 'Update failed');
    }
  };

  const selectedSession = sessions.find((s) => s.id === selectedSessionId);
  const SESSIONS_PAGE_SIZE = 5;
  const PATIENTS_PAGE_SIZE = 8;
  const pagedSessions = paginateItems(sessions, sessionsPage, SESSIONS_PAGE_SIZE);
  const pagedPatients = paginateItems(patientList, patientsPage, PATIENTS_PAGE_SIZE);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-black text-white tracking-tight">Doctor Clinical Station</h1>
        <p className="text-slate-400 text-sm mt-1">Manage today&apos;s queues, patient consultations, prescriptions and digital chat rooms</p>
      </div>

      {doctorProfile && (
        <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-teal-950/40 border border-teal-500/30 text-teal-300 text-sm">
          <div>
            <span className="font-bold text-white text-base">Dr. {doctorProfile.fullName}</span>
            <span className="ml-2 text-xs px-2 py-0.5 rounded bg-teal-900/60 text-teal-200 font-mono">
              {doctorProfile.slmcRegNumber}
            </span>
            <span className="ml-2 text-xs text-slate-300">• {doctorProfile.specialisationName}</span>
          </div>
          <div className="text-xs text-slate-300">
            Default Fee: <strong className="text-white">LKR {doctorProfile.fee?.toLocaleString()}</strong>
          </div>
        </div>
      )}

      {loading ? (
        <div className="text-center py-12 text-slate-500">Loading clinic sessions...</div>
      ) : sessions.length === 0 ? (
        <div className="p-8 rounded-3xl bg-slate-900 border border-slate-800 text-center space-y-3">
          <div className="text-4xl">🩺</div>
          <h3 className="text-lg font-bold text-white">No Scheduled Clinics Found</h3>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            You do not have any upcoming channelling clinics scheduled yet. The Hospital Manager can schedule new clinic sessions for you in the Manager Dashboard.
          </p>
        </div>
      ) : (
        <div className="grid lg:grid-cols-3 gap-8">
          {/* Sessions List */}
          <div className="space-y-4">
            <h2 className="text-base font-bold text-slate-300 uppercase tracking-wider text-xs">My Scheduled Clinics</h2>
            <div className="space-y-3">
              {pagedSessions.items.map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    setSelectedSessionId(s.id);
                    setPatientsPage(1);
                  }}
                  className={`w-full p-4 rounded-2xl border text-left transition flex justify-between items-start ${
                    selectedSessionId === s.id
                      ? 'bg-teal-950/40 border-teal-500 shadow-lg shadow-teal-500/10'
                      : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-teal-300">
                        {s.sessionType === 'PHYSICAL' ? `Room ${s.roomNumber}` : 'Online Remote'}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-400 font-semibold">
                        {s.status}
                      </span>
                    </div>
                    <div className="font-bold text-white text-sm mt-1">{s.sessionDate}</div>
                    <div className="text-xs text-slate-400">{s.startTime.slice(0, 5)} - {s.endTime.slice(0, 5)}</div>
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-slate-400">Serving</span>
                    <div className="text-lg font-black text-amber-400">#{s.currentServingNumber || 0}</div>
                  </div>
                </button>
              ))}
            </div>
            <Pagination
              currentPage={pagedSessions.safePage}
              totalItems={sessions.length}
              pageSize={SESSIONS_PAGE_SIZE}
              onPageChange={setSessionsPage}
              itemLabel="clinics"
            />
          </div>

          {/* Session Patient Queue Details */}
          <div className="lg:col-span-2 space-y-6">
            {selectedSession && (
              <div className="p-6 bg-slate-900 border border-slate-800 rounded-3xl space-y-6">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-slate-800">
                  <div>
                    <span className="text-xs font-bold uppercase text-teal-400">Active Clinic Queue</span>
                    <h2 className="text-2xl font-black text-white mt-0.5">
                      {selectedSession.sessionDate} ({selectedSession.startTime.slice(0, 5)} - {selectedSession.endTime.slice(0, 5)})
                    </h2>
                    <p className="text-xs text-slate-400 mt-1">
                      {selectedSession.sessionType === 'PHYSICAL' ? `Physical examination in Room ${selectedSession.roomNumber}` : 'Online Remote Clinic'}
                    </p>
                  </div>
                  <div className="text-center sm:text-right">
                    <span className="text-xs text-slate-400">Current Serving</span>
                    <div className="text-3xl font-black text-amber-400">#{selectedSession.currentServingNumber || 0}</div>
                  </div>
                </div>

                {patientList.length === 0 ? (
                  <div className="text-center py-12 text-slate-500">No patients booked in this session yet.</div>
                ) : (
                  <div className="space-y-3">
                    {pagedPatients.items.map((p) => (
                      <div
                        key={p.id}
                        className={`p-4 rounded-2xl border flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 ${
                          p.status === 'IN_CONSULTATION'
                            ? 'bg-amber-950/20 border-amber-500/40'
                            : 'bg-slate-950 border-slate-800/80'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-base font-black text-teal-400">#{p.appointmentNumber}</span>
                            <span className="font-bold text-white text-base">{p.patientName}</span>
                            <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase ${
                              p.status === 'COMPLETED' ? 'bg-emerald-950 text-emerald-300' :
                              p.status === 'IN_CONSULTATION' ? 'bg-amber-950 text-amber-300 animate-pulse' :
                              p.status === 'ARRIVED' ? 'bg-blue-950 text-blue-300' :
                              'bg-slate-800 text-slate-400'
                            }`}>
                              {p.status}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400">
                            Reason: <span className="text-slate-300">{p.reasonForVisit}</span>
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {p.status !== 'IN_CONSULTATION' && p.status !== 'COMPLETED' && p.status !== 'CANCELLED' && (
                            <button
                              onClick={() => handleCallNext(p.id)}
                              className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs hover:bg-amber-400 transition"
                            >
                              Call Next (#{p.appointmentNumber})
                            </button>
                          )}

                          {/* Open Online Consultation Room */}
                          <Link
                            href={`/doctor/consultation/${p.id}`}
                            className="px-4 py-2 rounded-xl bg-teal-500 text-slate-950 font-bold text-xs hover:bg-teal-400 transition"
                          >
                            Open Consultation &amp; Rx
                          </Link>

                          {p.status === 'IN_CONSULTATION' && (
                            <button
                              onClick={() => handleMarkStatus(p.id, 'COMPLETED')}
                              className="px-3 py-2 rounded-xl bg-emerald-600/20 text-emerald-300 border border-emerald-500/30 text-xs font-semibold hover:bg-emerald-600/30"
                            >
                              Complete
                            </button>
                          )}

                          {p.status !== 'COMPLETED' && p.status !== 'NO_SHOW' && p.status !== 'CANCELLED' && (
                            <button
                              onClick={() => handleMarkStatus(p.id, 'NO_SHOW')}
                              className="px-3 py-2 rounded-xl bg-rose-600/20 text-rose-300 border border-rose-500/30 text-xs font-semibold hover:bg-rose-600/30"
                            >
                              No-Show
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                    <Pagination
                      currentPage={pagedPatients.safePage}
                      totalItems={patientList.length}
                      pageSize={PATIENTS_PAGE_SIZE}
                      onPageChange={setPatientsPage}
                      itemLabel="patients"
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

