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
      <div className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm">
        <h1 className="text-3xl font-black text-slate-900 tracking-tight">Doctor Clinical Station</h1>
        <p className="text-slate-500 text-sm mt-1">Manage today&apos;s queues, patient consultations, prescriptions and digital chat rooms</p>
      </div>

      {doctorProfile && (
        <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm">
          <div>
            <span className="font-bold text-slate-900 text-base">Dr. {doctorProfile.fullName}</span>
            <span className="ml-2 text-xs px-2 py-0.5 rounded bg-white text-emerald-700 border border-emerald-200 font-mono">
              {doctorProfile.slmcRegNumber}
            </span>
            <span className="ml-2 text-xs text-slate-600">• {doctorProfile.specialisationName}</span>
          </div>
          <div className="text-xs text-slate-600">
            Default Fee: <strong className="text-slate-900">LKR {doctorProfile.fee?.toLocaleString()}</strong>
          </div>
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl text-center py-12 text-slate-500 shadow-sm">
          Loading clinic sessions...
        </div>
      ) : sessions.length === 0 ? (
        <div className="p-8 rounded-3xl bg-white border border-slate-200 text-center space-y-3 shadow-sm">
          <div className="text-4xl">🩺</div>
          <h3 className="text-lg font-bold text-slate-900">No Scheduled Clinics Found</h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            You do not have any upcoming channelling clinics scheduled yet. The Hospital Manager can schedule new clinic sessions for you in the Manager Dashboard.
          </p>
        </div>
      ) : (
        <div className="grid lg:grid-cols-3 gap-6">
          {/* Sessions List */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
            <h2 className="font-bold text-slate-500 uppercase tracking-wider text-xs">My Scheduled Clinics</h2>
            <div className="space-y-3">
              {pagedSessions.items.map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    setSelectedSessionId(s.id);
                    setPatientsPage(1);
                  }}
                  className={`w-full p-4 rounded-xl border text-left transition flex justify-between items-start ${
                    selectedSessionId === s.id
                      ? 'bg-emerald-50 border-emerald-500 shadow-xs'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-emerald-700">
                        {s.sessionType === 'PHYSICAL' ? `Room ${s.roomNumber}` : 'Online Remote'}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold">
                        {s.status}
                      </span>
                    </div>
                    <div className="font-bold text-slate-900 text-sm mt-1">{s.sessionDate}</div>
                    <div className="text-xs text-slate-500">{s.startTime.slice(0, 5)} - {s.endTime.slice(0, 5)}</div>
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-slate-500">Serving</span>
                    <div className="text-lg font-black text-amber-600">#{s.currentServingNumber || 0}</div>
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
              <div className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-6">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-slate-200">
                  <div>
                    <span className="text-xs font-bold uppercase text-emerald-700">Active Clinic Queue</span>
                    <h2 className="text-2xl font-black text-slate-900 mt-0.5">
                      {selectedSession.sessionDate} ({selectedSession.startTime.slice(0, 5)} - {selectedSession.endTime.slice(0, 5)})
                    </h2>
                    <p className="text-xs text-slate-500 mt-1">
                      {selectedSession.sessionType === 'PHYSICAL' ? `Physical examination in Room ${selectedSession.roomNumber}` : 'Online Remote Clinic'}
                    </p>
                  </div>
                  <div className="text-center sm:text-right">
                    <span className="text-xs text-slate-500">Current Serving</span>
                    <div className="text-3xl font-black text-amber-600">#{selectedSession.currentServingNumber || 0}</div>
                  </div>
                </div>

                {patientList.length === 0 ? (
                  <div className="text-center py-12 text-slate-500">No patients booked in this session yet.</div>
                ) : (
                  <div className="space-y-3">
                    {pagedPatients.items.map((p) => (
                      <div
                        key={p.id}
                        className={`p-4 rounded-xl border flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 ${
                          p.status === 'IN_CONSULTATION'
                            ? 'bg-amber-50 border-amber-300'
                            : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-base font-black text-emerald-700">#{p.appointmentNumber}</span>
                            <span className="font-bold text-slate-900 text-base">{p.patientName}</span>
                            <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase ${
                              p.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-800' :
                              p.status === 'IN_CONSULTATION' ? 'bg-amber-100 text-amber-800 animate-pulse' :
                              p.status === 'ARRIVED' ? 'bg-blue-100 text-blue-800' :
                              'bg-slate-200 text-slate-700'
                            }`}>
                              {p.status}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600">
                            Reason: <span className="text-slate-800 font-medium">{p.reasonForVisit}</span>
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {p.status !== 'IN_CONSULTATION' && p.status !== 'COMPLETED' && p.status !== 'CANCELLED' && (
                            <button
                              onClick={() => handleCallNext(p.id)}
                              className="px-4 py-2 rounded-xl bg-amber-500 text-white font-bold text-xs hover:bg-amber-600 transition"
                            >
                              Call Next (#{p.appointmentNumber})
                            </button>
                          )}

                          <Link
                            href={`/doctor/consultation/${p.id}`}
                            className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700 transition"
                          >
                            Open Consultation &amp; Rx
                          </Link>

                          {p.status === 'IN_CONSULTATION' && (
                            <button
                              onClick={() => handleMarkStatus(p.id, 'COMPLETED')}
                              className="px-3 py-2 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold hover:bg-emerald-100"
                            >
                              Complete
                            </button>
                          )}

                          {p.status !== 'COMPLETED' && p.status !== 'NO_SHOW' && p.status !== 'CANCELLED' && (
                            <button
                              onClick={() => handleMarkStatus(p.id, 'NO_SHOW')}
                              className="px-3 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold hover:bg-rose-100"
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
