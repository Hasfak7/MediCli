'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import Pagination, { paginateItems } from '@/components/Pagination';
import WorkspaceSidebar from '@/components/WorkspaceSidebar';

export default function ManagerDashboard() {
  const { user } = useAuth();
  const router = useRouter();

  const [sessions, setSessions] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<number | null>(null);
  const [sessionsPage, setSessionsPage] = useState(1);
  const [appointmentsPage, setAppointmentsPage] = useState(1);
  const [specsPage, setSpecsPage] = useState(1);
  const [roomsPage, setRoomsPage] = useState(1);
  const [doctorsPage, setDoctorsPage] = useState(1);
  const [feedbacksPage, setFeedbacksPage] = useState(1);
  const [loading, setLoading] = useState(true);

  // Walk-in booking state
  const [walkInNic, setWalkInNic] = useState('');
  const [walkInReason, setWalkInReason] = useState('');

  // Delay session state
  const [delayMinutes, setDelayMinutes] = useState(15);
  const [showDelayModal, setShowDelayModal] = useState<number | null>(null);

  // New Notice state
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeContent, setNoticeContent] = useState('');

  // Create Session state
  const [showCreateSessionModal, setShowCreateSessionModal] = useState(false);
  const [newDoctorId, setNewDoctorId] = useState<number | ''>('');
  const [newSessionType, setNewSessionType] = useState<'PHYSICAL' | 'ONLINE'>('PHYSICAL');
  const [newRoomId, setNewRoomId] = useState<number | ''>('');
  const [newSessionDate, setNewSessionDate] = useState('2026-11-11');
  const [newStartTime, setNewStartTime] = useState('14:00');
  const [newEndTime, setNewEndTime] = useState('17:00');
  const [newMaxPatients, setNewMaxPatients] = useState(20);
  const [newMinutesPerPatient, setNewMinutesPerPatient] = useState(10);
  const [newFee, setNewFee] = useState<number>(3500);

  // Tab Navigation
  const [activeTab, setActiveTab] = useState<'reception' | 'resources' | 'moderation'>('reception');
  const [specialisations, setSpecialisations] = useState<any[]>([]);
  const [feedbacks, setFeedbacks] = useState<any[]>([]);

  // New Spec state
  const [newSpecName, setNewSpecName] = useState('');
  const [newSpecDesc, setNewSpecDesc] = useState('');

  // New Room state
  const [newRoomNum, setNewRoomNum] = useState('');
  const [newRoomFloor, setNewRoomFloor] = useState('');

  // Edit Doctor state
  const [editingDoctor, setEditingDoctor] = useState<any>(null);
  const [editDocFee, setEditDocFee] = useState<number>(3500);
  const [editDocBio, setEditDocBio] = useState('');
  const [editDocQual, setEditDocQual] = useState('');
  const [editDocSpecId, setEditDocSpecId] = useState<number>(1);

  const loadData = () => {
    Promise.all([
      apiFetch<any[]>('/api/sessions').catch(() => []),
      apiFetch<any[]>('/api/doctors').catch(() => []),
      apiFetch<any[]>('/api/manager/rooms').catch(() => []),
      apiFetch<any[]>('/api/specialisations').catch(() => []),
      apiFetch<any[]>('/api/feedback/all').catch(() => []),
    ]).then(([sessData, docData, roomData, specData, feedbackData]) => {
      setSessions(sessData || []);
      setDoctors(docData || []);
      setRooms(roomData || []);
      setSpecialisations(specData || []);
      setFeedbacks(feedbackData || []);
      if (sessData && sessData.length > 0 && !selectedSessionId) {
        setSelectedSessionId(sessData[0].id);
      }
      setLoading(false);
    });
  };

  useEffect(() => {
    if (!user || (user.role !== 'MANAGER' && user.role !== 'ADMIN')) {
      router.push('/login');
      return;
    }
    loadData();
  }, [user, router]);

  useEffect(() => {
    if (!selectedSessionId) return;
    apiFetch<any[]>(`/api/appointments/session/${selectedSessionId}`)
      .then((d) => setAppointments(d || []))
      .catch(() => setAppointments([]));
  }, [selectedSessionId]);

  const handleMarkArrived = async (appointmentId: number) => {
    try {
      await apiFetch(`/api/appointments/${appointmentId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'ARRIVED' }),
      });
      apiFetch<any[]>(`/api/appointments/session/${selectedSessionId}`).then((d) => setAppointments(d || []));
    } catch (err: any) {
      alert(err.message || 'Update failed');
    }
  };

  const handleRecordPayment = async (appointmentId: number, method: 'CASH' | 'CARD') => {
    try {
      await apiFetch(`/api/appointments/${appointmentId}/payment`, {
        method: 'POST',
        body: JSON.stringify({ paymentMethod: method }),
      });
      apiFetch<any[]>(`/api/appointments/session/${selectedSessionId}`).then((d) => setAppointments(d || []));
    } catch (err: any) {
      alert(err.message || 'Payment recording failed');
    }
  };

  const handleWalkInBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSessionId) return;
    try {
      await apiFetch('/api/appointments/walk-in', {
        method: 'POST',
        body: JSON.stringify({
          sessionId: selectedSessionId,
          patientNic: walkInNic.trim(),
          reasonForVisit: walkInReason.trim(),
        }),
      });
      alert('Walk-in patient booked successfully!');
      setWalkInNic('');
      setWalkInReason('');
      apiFetch<any[]>(`/api/appointments/session/${selectedSessionId}`).then((d) => setAppointments(d || []));
      loadData();
    } catch (err: any) {
      alert(err.message || 'Walk-in booking failed');
    }
  };

  const handleDelay = async (sessionId: number) => {
    try {
      await apiFetch(`/api/sessions/${sessionId}/delay`, {
        method: 'POST',
        body: JSON.stringify({ delayMinutes }),
      });
      setShowDelayModal(null);
      loadData();
      alert(`Session delayed by ${delayMinutes} minutes. Affected patients have been notified.`);
    } catch (err: any) {
      alert(err.message || 'Delay failed');
    }
  };

  const handleCancelSession = async (sessionId: number) => {
    if (!confirm('Are you sure you want to CANCEL this entire session? Every patient will be notified and all appointments will be cancelled (BR-07, RT-04).')) return;
    try {
      await apiFetch(`/api/sessions/${sessionId}/cancel`, { method: 'POST' });
      loadData();
      alert('Session cancelled and notifications broadcast.');
    } catch (err: any) {
      alert(err.message || 'Cancellation failed');
    }
  };

  const handlePublishNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/notices', {
        method: 'POST',
        body: JSON.stringify({ title: noticeTitle, content: noticeContent }),
      });
      alert('Notice published to patient portal!');
      setNoticeTitle('');
      setNoticeContent('');
    } catch (err: any) {
      alert(err.message || 'Notice publishing failed');
    }
  };

  const handleCreateSpecialisation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSpecName.trim()) return;
    try {
      await apiFetch('/api/manager/specialisations', {
        method: 'POST',
        body: JSON.stringify({ name: newSpecName.trim(), description: newSpecDesc.trim() }),
      });
      alert('Specialisation added successfully!');
      setNewSpecName('');
      setNewSpecDesc('');
      loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to add specialisation');
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoomNum.trim()) return;
    try {
      await apiFetch('/api/manager/rooms', {
        method: 'POST',
        body: JSON.stringify({ roomNumber: newRoomNum.trim(), roomType: 'Consultation Room', buildingOrFloor: newRoomFloor.trim() }),
      });
      alert('Room created successfully!');
      setNewRoomNum('');
      setNewRoomFloor('');
      loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to create room');
    }
  };

  const handleToggleRoomActive = async (room: any) => {
    try {
      await apiFetch(`/api/manager/rooms/${room.id}`, {
        method: 'PUT',
        body: JSON.stringify({ roomNumber: room.roomNumber, buildingOrFloor: room.buildingOrFloor, active: !room.active }),
      });
      loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to update room');
    }
  };

  const handleStartEditDoctor = (doc: any) => {
    setEditingDoctor(doc);
    setEditDocFee(doc.fee || 3500);
    setEditDocBio(doc.bio || '');
    setEditDocQual(doc.qualifications || 'MBBS');
    setEditDocSpecId(doc.specialisationId || 1);
  };

  const handleSaveDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDoctor) return;
    try {
      await apiFetch(`/api/manager/doctors/${editingDoctor.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          fee: editDocFee,
          bio: editDocBio,
          qualifications: editDocQual,
          specialisationId: editDocSpecId,
        }),
      });
      alert('Doctor profile updated successfully!');
      setEditingDoctor(null);
      loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to update doctor');
    }
  };

  const handleModerateFeedback = async (id: number, status: 'APPROVED' | 'HIDDEN') => {
    try {
      await apiFetch(`/api/feedback/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to moderate feedback');
    }
  };

  const handleDeleteFeedback = async (id: number) => {
    if (!confirm('Are you sure you want to permanently delete this feedback?')) return;
    try {
      await apiFetch(`/api/feedback/${id}`, { method: 'DELETE' });
      loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to delete feedback');
    }
  };

  const handleDoctorSelect = (docIdStr: string) => {
    if (!docIdStr) {
      setNewDoctorId('');
      return;
    }
    const docId = parseInt(docIdStr, 10);
    setNewDoctorId(docId);
    const doc = doctors.find((d) => d.id === docId);
    if (doc && doc.fee) {
      setNewFee(doc.fee);
    }
  };

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDoctorId) {
      alert('Please select a doctor');
      return;
    }
    if (newSessionType === 'PHYSICAL' && !newRoomId) {
      alert('Please select a consultation room for physical clinic');
      return;
    }

    try {
      await apiFetch('/api/sessions', {
        method: 'POST',
        body: JSON.stringify({
          doctorId: Number(newDoctorId),
          roomId: newSessionType === 'PHYSICAL' ? Number(newRoomId) : null,
          sessionDate: newSessionDate,
          startTime: newStartTime.length === 5 ? `${newStartTime}:00` : newStartTime,
          endTime: newEndTime.length === 5 ? `${newEndTime}:00` : newEndTime,
          sessionType: newSessionType,
          maxPatients: Number(newMaxPatients),
          minutesPerPatient: Number(newMinutesPerPatient),
          fee: Number(newFee),
        }),
      });

      alert('Clinic session scheduled successfully! Patients can now book appointments with this doctor.');
      setShowCreateSessionModal(false);
      loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to schedule session');
    }
  };

  const sidebarItems = [
    { id: 'reception', label: 'Reception & Sessions', badge: sessions.length },
    { id: 'resources', label: 'Doctors & Rooms', badge: doctors.length },
    { id: 'moderation', label: 'Feedback & Notices', badge: feedbacks.length },
    { id: 'reports', label: 'Reports & Analytics', href: '/manager/reports' },
  ];

  return (
    <>
      <WorkspaceSidebar
        title="Manager Workspace"
        items={sidebarItems}
        activeId={activeTab}
        onSelect={(id) => setActiveTab(id as 'reception' | 'resources' | 'moderation')}
        footerAction={
          <button
            type="button"
            onClick={() => setShowCreateSessionModal(true)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700 shadow-sm transition flex items-center justify-center gap-1.5"
          >
            <span className="text-base leading-none">+</span> Schedule Session
          </button>
        }
      >
        {/* Manager Header Summary Card */}
        <section className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="bg-emerald-600 px-6 py-4 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold tracking-tight">Manager &amp; Reception Operations</h1>
              <p className="text-xs text-emerald-50/90 mt-0.5">
                Lanka Care Hospital Channelling Centre • Check-in, payments, session control &amp; walk-ins
              </p>
            </div>
            <button
              onClick={() => setShowCreateSessionModal(true)}
              className="px-4 py-2 rounded-xl bg-white text-emerald-700 font-bold text-xs hover:bg-emerald-50 shadow-sm transition self-start sm:self-auto"
            >
              + Schedule New Clinic Session
            </button>
          </div>
          <div className="p-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60">
              <div className="text-[11px] font-medium text-slate-500">Active Sessions</div>
              <div className="text-2xl font-black text-slate-900 mt-0.5">{sessions.length}</div>
            </div>
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60">
              <div className="text-[11px] font-medium text-slate-500">Consultants</div>
              <div className="text-2xl font-black text-emerald-700 mt-0.5">{doctors.length}</div>
            </div>
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60">
              <div className="text-[11px] font-medium text-slate-500">Clinic Rooms</div>
              <div className="text-2xl font-black text-slate-900 mt-0.5">{rooms.length}</div>
            </div>
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60">
              <div className="text-[11px] font-medium text-slate-500">Selected Queue</div>
              <div className="text-2xl font-black text-emerald-700 mt-0.5">{appointments.length}</div>
            </div>
          </div>
        </section>

        {loading ? (
          <div className="bg-white border border-slate-200 rounded-2xl text-center py-12 text-slate-500 shadow-sm">
            Loading manager console...
          </div>
        ) : activeTab === 'reception' ? (
          <div className="grid lg:grid-cols-3 gap-6">
            {/* Active Sessions Control */}
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
                <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Today&apos;s Sessions</h2>
                {(() => {
                  const SESSIONS_PAGE_SIZE = 5;
                  const pagedSessions = paginateItems(sessions, sessionsPage, SESSIONS_PAGE_SIZE);
                  return (
                    <>
                      <div className="space-y-3">
                        {pagedSessions.items.map((s) => (
                          <div
                            key={s.id}
                            onClick={() => {
                              setSelectedSessionId(s.id);
                              setAppointmentsPage(1);
                            }}
                            className={`p-4 rounded-xl border text-left cursor-pointer transition flex flex-col justify-between space-y-2 ${
                              selectedSessionId === s.id
                                ? 'bg-emerald-50 border-emerald-500 shadow-xs'
                                : 'bg-white border-slate-200 hover:border-slate-300'
                            }`}
                          >
                            <div className="flex justify-between items-start">
                              <div>
                                <span className="text-xs font-bold text-emerald-700">
                                  {s.doctorName}
                                </span>
                                <div className="text-xs text-slate-500">{s.specialisationName} • {s.sessionType}</div>
                              </div>
                              <span className="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold uppercase">
                                {s.status}
                              </span>
                            </div>

                            <div className="flex justify-between text-xs text-slate-600 border-t border-slate-200/80 pt-2">
                              <span>{s.sessionDate} {s.startTime.slice(0, 5)}</span>
                              <span className="font-bold text-amber-700">Serving #{s.currentServingNumber || 0}</span>
                            </div>

                            <div className="flex gap-2 pt-2 border-t border-slate-200/80" onClick={(e) => e.stopPropagation()}>
                              <button
                                onClick={() => setShowDelayModal(s.id)}
                                className="flex-1 py-1.5 px-2 rounded-lg bg-amber-50 text-amber-800 text-[11px] font-semibold hover:bg-amber-100 border border-amber-200"
                              >
                                ⏱️ Delay
                              </button>
                              {s.status !== 'CANCELLED' && (
                                <button
                                  onClick={() => handleCancelSession(s.id)}
                                  className="py-1.5 px-2.5 rounded-lg bg-rose-50 text-rose-700 text-[11px] font-semibold hover:bg-rose-100 border border-rose-200"
                                >
                                  Cancel
                                </button>
                              )}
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
                    </>
                  );
                })()}
              </div>

              {/* Walk-in Booking Form */}
              <div className="p-5 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-3">
                <h3 className="font-bold text-slate-900 text-sm">Book Walk-In Patient</h3>
                <form onSubmit={handleWalkInBooking} className="space-y-3 text-xs">
                  <div>
                    <label className="block text-slate-600 font-medium mb-1">Registered Patient NIC</label>
                    <input
                      type="text"
                      required
                      value={walkInNic}
                      onChange={(e) => setWalkInNic(e.target.value)}
                      placeholder="e.g. 198512345678"
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 outline-none focus:border-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 font-medium mb-1">Reason for Visit</label>
                    <input
                      type="text"
                      required
                      value={walkInReason}
                      onChange={(e) => setWalkInReason(e.target.value)}
                      placeholder="Walk-in urgent review..."
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 outline-none focus:border-emerald-600"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 transition"
                  >
                    Issue Walk-in Queue Number
                  </button>
                </form>
              </div>
            </div>

            {/* Reception Check-In and Payment Station */}
            <div className="lg:col-span-2 space-y-6">
              <div className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-4">
                <div className="flex justify-between items-center pb-3 border-b border-slate-200">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">Reception Check-in &amp; Cashier Desk</h2>
                    <p className="text-xs text-slate-500">Mark arrivals and collect consultation fees</p>
                  </div>
                  <span className="text-xs font-bold px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg">
                    {appointments.length} Patients Booked
                  </span>
                </div>

                {appointments.length === 0 ? (
                  <div className="text-center py-12 text-slate-500 text-sm">No appointments in this session.</div>
                ) : (() => {
                  const APPT_PAGE_SIZE = 6;
                  const pagedAppts = paginateItems(appointments, appointmentsPage, APPT_PAGE_SIZE);
                  return (
                    <div>
                      <div className="space-y-3">
                        {pagedAppts.items.map((a) => (
                          <div
                            key={a.id}
                            className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 text-xs"
                          >
                            <div className="space-y-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-base font-black text-emerald-700">#{a.appointmentNumber}</span>
                                <span className="font-bold text-slate-900 text-sm">{a.patientName}</span>
                                <span className="font-mono text-slate-500 text-[10px]">({a.bookingReference})</span>
                              </div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className={`px-2 py-0.5 rounded font-bold uppercase ${
                                  a.status === 'ARRIVED' ? 'bg-blue-100 text-blue-800' :
                                  a.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-800' :
                                  a.status === 'IN_CONSULTATION' ? 'bg-amber-100 text-amber-800' :
                                  'bg-slate-200 text-slate-700'
                                }`}>
                                  {a.status}
                                </span>
                                <span className={`px-2 py-0.5 rounded font-bold uppercase ${
                                  a.paymentStatus === 'PAID' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                                }`}>
                                  {a.paymentStatus} {a.paymentMethod ? `(${a.paymentMethod})` : ''}
                                </span>
                                <span className="text-slate-600">Phone: {a.patientPhone}</span>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              {a.status === 'BOOKED' && (
                                <button
                                  onClick={() => handleMarkArrived(a.id)}
                                  className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-bold hover:bg-blue-700 transition"
                                >
                                  Mark Arrived
                                </button>
                              )}

                              {a.paymentStatus === 'PENDING' && (
                                <div className="flex gap-1.5">
                                  <button
                                    onClick={() => handleRecordPayment(a.id, 'CASH')}
                                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700 transition"
                                  >
                                    💵 Paid Cash
                                  </button>
                                  <button
                                    onClick={() => handleRecordPayment(a.id, 'CARD')}
                                    className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-bold hover:bg-indigo-700 transition"
                                  >
                                    💳 Paid Card
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                      <Pagination
                        currentPage={pagedAppts.safePage}
                        totalItems={appointments.length}
                        pageSize={APPT_PAGE_SIZE}
                        onPageChange={setAppointmentsPage}
                        itemLabel="appointments"
                      />
                    </div>
                  );
                })()}
              </div>

              {/* Publish Hospital Notice Form */}
              <div className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-4">
                <h3 className="font-bold text-slate-900 text-base">Broadcast Hospital Announcement</h3>
                <form onSubmit={handlePublishNotice} className="space-y-3 text-xs">
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Announcement Title</label>
                    <input
                      type="text"
                      required
                      value={noticeTitle}
                      onChange={(e) => setNoticeTitle(e.target.value)}
                      placeholder="e.g. Clinic Reschedule / Holiday Notice"
                      className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 outline-none focus:border-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Details</label>
                    <textarea
                      required
                      rows={2}
                      value={noticeContent}
                      onChange={(e) => setNoticeContent(e.target.value)}
                      placeholder="Announcement content displayed on patient homepage..."
                      className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 outline-none focus:border-emerald-600"
                    ></textarea>
                  </div>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 transition"
                  >
                    Publish Notice
                  </button>
                </form>
              </div>
            </div>
          </div>
        ) : activeTab === 'resources' ? (
          <div className="space-y-6">
            <div className="grid md:grid-cols-2 gap-6">
              {/* Specialisations Card */}
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
                <h2 className="text-base font-bold text-slate-900 flex items-center justify-between">
                  <span>Medical Specialisations</span>
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono font-bold">
                    {specialisations.length} Active
                  </span>
                </h2>
                <form onSubmit={handleCreateSpecialisation} className="flex gap-2">
                  <input
                    type="text"
                    required
                    placeholder="New Specialisation Name (e.g. Neurology)"
                    value={newSpecName}
                    onChange={(e) => setNewSpecName(e.target.value)}
                    className="flex-1 px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 text-xs outline-none focus:border-emerald-600"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
                  >
                    + Add Spec
                  </button>
                </form>
                {(() => {
                  const SPECS_PAGE_SIZE = 6;
                  const pagedSpecs = paginateItems(specialisations, specsPage, SPECS_PAGE_SIZE);
                  return (
                    <>
                      <div className="divide-y divide-slate-100 pr-1">
                        {pagedSpecs.items.map((sp) => (
                          <div key={sp.id} className="py-2.5 flex justify-between items-center text-xs">
                            <span className="font-semibold text-slate-900">{sp.name}</span>
                            <span className="text-slate-500">{sp.description || 'Speciality'}</span>
                          </div>
                        ))}
                      </div>
                      <Pagination
                        currentPage={pagedSpecs.safePage}
                        totalItems={specialisations.length}
                        pageSize={SPECS_PAGE_SIZE}
                        onPageChange={setSpecsPage}
                        itemLabel="specialisations"
                      />
                    </>
                  );
                })()}
              </div>

              {/* Consultation Rooms Card */}
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
                <h2 className="text-base font-bold text-slate-900 flex items-center justify-between">
                  <span>Hospital Consultation Rooms</span>
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono font-bold">
                    {rooms.length} Rooms
                  </span>
                </h2>
                <form onSubmit={handleCreateRoom} className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    required
                    placeholder="Room (e.g. 104)"
                    value={newRoomNum}
                    onChange={(e) => setNewRoomNum(e.target.value)}
                    className="px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 text-xs outline-none focus:border-emerald-600"
                  />
                  <input
                    type="text"
                    placeholder="Floor / Wing"
                    value={newRoomFloor}
                    onChange={(e) => setNewRoomFloor(e.target.value)}
                    className="px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 text-xs outline-none focus:border-emerald-600"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
                  >
                    + Add Room
                  </button>
                </form>
                {(() => {
                  const ROOMS_PAGE_SIZE = 6;
                  const pagedRooms = paginateItems(rooms, roomsPage, ROOMS_PAGE_SIZE);
                  return (
                    <>
                      <div className="divide-y divide-slate-100 pr-1">
                        {pagedRooms.items.map((rm) => (
                          <div key={rm.id} className="py-2.5 flex justify-between items-center text-xs">
                            <div>
                              <span className="font-bold text-slate-900">Room {rm.roomNumber}</span>
                              <span className="text-slate-500 ml-2">({rm.buildingOrFloor || 'Main Wing'})</span>
                            </div>
                            <button
                              onClick={() => handleToggleRoomActive(rm)}
                              className={`px-2 py-0.5 rounded font-bold uppercase text-[10px] ${
                                rm.active ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {rm.active ? 'Active' : 'Inactive'}
                            </button>
                          </div>
                        ))}
                      </div>
                      <Pagination
                        currentPage={pagedRooms.safePage}
                        totalItems={rooms.length}
                        pageSize={ROOMS_PAGE_SIZE}
                        onPageChange={setRoomsPage}
                        itemLabel="rooms"
                      />
                    </>
                  );
                })()}
              </div>
            </div>

            {/* Doctor Directory & Fee Management */}
            {(() => {
              const DOCS_PAGE_SIZE = 8;
              const pagedDoctors = paginateItems(doctors, doctorsPage, DOCS_PAGE_SIZE);
              return (
                <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
                  <h2 className="text-base font-bold text-slate-900">Consultant Doctor Directory &amp; Fees</h2>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500 uppercase font-semibold bg-slate-50">
                          <th className="py-3 px-4">Doctor</th>
                          <th className="py-3 px-4">Specialisation</th>
                          <th className="py-3 px-4">SLMC Reg</th>
                          <th className="py-3 px-4">Qualifications</th>
                          <th className="py-3 px-4">Channelling Fee</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {pagedDoctors.items.map((d) => (
                          <tr key={d.id} className="hover:bg-slate-50">
                            <td className="py-3 px-4 font-bold text-slate-900">{d.fullName}</td>
                            <td className="py-3 px-4 text-emerald-700 font-medium">{d.specialisationName}</td>
                            <td className="py-3 px-4 font-mono text-slate-500">{d.slmcRegNumber}</td>
                            <td className="py-3 px-4 text-slate-600">{d.qualifications || 'MBBS'}</td>
                            <td className="py-3 px-4 font-mono font-bold text-slate-900">LKR {d.fee?.toLocaleString()}</td>
                            <td className="py-3 px-4 text-right">
                              <button
                                onClick={() => handleStartEditDoctor(d)}
                                className="px-3 py-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-semibold text-xs border border-emerald-200"
                              >
                                Edit Profile
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <Pagination
                    currentPage={pagedDoctors.safePage}
                    totalItems={doctors.length}
                    pageSize={DOCS_PAGE_SIZE}
                    onPageChange={setDoctorsPage}
                    itemLabel="doctors"
                  />
                </div>
              );
            })()}
          </div>
        ) : (
          <div className="space-y-6">
            {/* Feedback Moderation Table */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Patient Reviews Moderation</h2>
                  <p className="text-xs text-slate-500">Review, approve, or hide patient ratings before or after publication</p>
                </div>
                <span className="text-xs px-3 py-1 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono font-bold">
                  {feedbacks.length} Total Reviews
                </span>
              </div>

              {(() => {
                const FEEDBACK_PAGE_SIZE = 8;
                const pagedFeedbacks = paginateItems(feedbacks, feedbacksPage, FEEDBACK_PAGE_SIZE);
                return (
                  <>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-slate-500 uppercase font-semibold bg-slate-50">
                            <th className="py-3 px-4">Doctor</th>
                            <th className="py-3 px-4">Rating</th>
                            <th className="py-3 px-4">Comment</th>
                            <th className="py-3 px-4">Status</th>
                            <th className="py-3 px-4 text-right">Moderation Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {feedbacks.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="py-8 text-center text-slate-500">No patient feedback submitted yet.</td>
                            </tr>
                          ) : (
                            pagedFeedbacks.items.map((f) => (
                              <tr key={f.id} className="hover:bg-slate-50">
                                <td className="py-3 px-4 font-bold text-slate-900">{f.doctorName || `Doctor #${f.doctorId}`}</td>
                                <td className="py-3 px-4 font-bold text-amber-600 font-mono">★ {f.rating}/5</td>
                                <td className="py-3 px-4 text-slate-600 max-w-xs">{f.comment}</td>
                                <td className="py-3 px-4">
                                  <span className={`px-2 py-0.5 rounded font-bold uppercase text-[10px] ${
                                    f.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-800' :
                                    f.status === 'HIDDEN' ? 'bg-rose-100 text-rose-800' :
                                    'bg-amber-100 text-amber-800'
                                  }`}>
                                    {f.status}
                                  </span>
                                </td>
                                <td className="py-3 px-4 text-right space-x-2">
                                  {f.status !== 'APPROVED' && (
                                    <button
                                      onClick={() => handleModerateFeedback(f.id, 'APPROVED')}
                                      className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 text-[11px] font-semibold"
                                    >
                                      Approve
                                    </button>
                                  )}
                                  {f.status !== 'HIDDEN' && (
                                    <button
                                      onClick={() => handleModerateFeedback(f.id, 'HIDDEN')}
                                      className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 text-[11px] font-semibold"
                                    >
                                      Hide
                                    </button>
                                  )}
                                  <button
                                    onClick={() => handleDeleteFeedback(f.id)}
                                    className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 text-[11px] font-semibold"
                                  >
                                    Delete
                                  </button>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                    <Pagination
                      currentPage={pagedFeedbacks.safePage}
                      totalItems={feedbacks.length}
                      pageSize={FEEDBACK_PAGE_SIZE}
                      onPageChange={setFeedbacksPage}
                      itemLabel="reviews"
                    />
                  </>
                );
              })()}
            </div>

            {/* Hospital Public Notices */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
              <h2 className="text-base font-bold text-slate-900">Broadcast Public Notice</h2>
              <form onSubmit={handlePublishNotice} className="space-y-3">
                <div>
                  <label className="block text-slate-700 font-semibold text-xs mb-1">Announcement Title</label>
                  <input
                    type="text"
                    required
                    value={noticeTitle}
                    onChange={(e) => setNoticeTitle(e.target.value)}
                    placeholder="e.g. Clinic Reschedule / Holiday Notice"
                    className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 text-xs outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold text-xs mb-1">Details</label>
                  <textarea
                    required
                    rows={2}
                    value={noticeContent}
                    onChange={(e) => setNoticeContent(e.target.value)}
                    placeholder="Announcement content displayed on patient homepage..."
                    className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 text-xs outline-none focus:border-emerald-600"
                  ></textarea>
                </div>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700 transition"
                >
                  Publish Notice
                </button>
              </form>
            </div>
          </div>
        )}
      </WorkspaceSidebar>

      {/* Edit Doctor Modal */}
      {editingDoctor && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-slate-200 max-w-md w-full rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-start border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Edit Doctor Profile</h3>
                <p className="text-xs text-slate-500">{editingDoctor.fullName} ({editingDoctor.slmcRegNumber})</p>
              </div>
              <button onClick={() => setEditingDoctor(null)} className="text-slate-400 hover:text-slate-700 text-lg font-bold">
                &times;
              </button>
            </div>
            <form onSubmit={handleSaveDoctor} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Specialisation</label>
                <select
                  value={editDocSpecId}
                  onChange={(e) => setEditDocSpecId(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 text-xs outline-none focus:border-emerald-600"
                >
                  {specialisations.map((sp) => (
                    <option key={sp.id} value={sp.id}>{sp.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Qualifications</label>
                <input
                  type="text"
                  required
                  value={editDocQual}
                  onChange={(e) => setEditDocQual(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 text-xs outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Consultation Fee (LKR)</label>
                <input
                  type="number"
                  step="100"
                  min="0"
                  required
                  value={editDocFee}
                  onChange={(e) => setEditDocFee(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 text-xs outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Professional Bio</label>
                <textarea
                  rows={3}
                  value={editDocBio}
                  onChange={(e) => setEditDocBio(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 text-xs outline-none focus:border-emerald-600"
                ></textarea>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditingDoctor(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delay Modal */}
      {showDelayModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-slate-200 max-w-sm w-full rounded-2xl p-6 shadow-2xl space-y-4">
            <h3 className="font-bold text-slate-900 text-lg">Delay Clinic Session</h3>
            <p className="text-xs text-slate-500">
              Estimated appointment times for all waiting patients will recalculate and an instant notification will be pushed.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Delay Minutes</label>
              <select
                value={delayMinutes}
                onChange={(e) => setDelayMinutes(parseInt(e.target.value))}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 text-sm outline-none"
              >
                <option value={10}>10 Minutes</option>
                <option value={15}>15 Minutes</option>
                <option value={20}>20 Minutes</option>
                <option value={30}>30 Minutes</option>
                <option value={45}>45 Minutes</option>
                <option value={60}>60 Minutes</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setShowDelayModal(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDelay(showDelayModal)}
                className="px-5 py-2 rounded-xl bg-amber-500 text-white text-xs font-bold hover:bg-amber-600"
              >
                Confirm Delay &amp; Notify
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Schedule New Session Modal */}
      {showCreateSessionModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-slate-200 max-w-lg w-full rounded-3xl p-6 sm:p-8 shadow-2xl space-y-5">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="font-bold text-slate-900 text-xl">Schedule New Clinic Session</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Create a channelling clinic session for any consultant doctor (including newly added doctors).
                </p>
              </div>
              <button
                onClick={() => setShowCreateSessionModal(false)}
                className="text-slate-400 hover:text-slate-700 text-xl leading-none"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleCreateSession} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Select Consultant Doctor</label>
                <select
                  value={newDoctorId}
                  onChange={(e) => handleDoctorSelect(e.target.value)}
                  required
                  className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 text-sm outline-none focus:border-emerald-600"
                >
                  <option value="">-- Choose a Doctor --</option>
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.fullName} ({d.specialisationName}) - LKR {d.fee?.toLocaleString()}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Clinic Type</label>
                  <select
                    value={newSessionType}
                    onChange={(e) => setNewSessionType(e.target.value as any)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 text-sm outline-none focus:border-emerald-600"
                  >
                    <option value="PHYSICAL">Physical Hospital Clinic</option>
                    <option value="ONLINE">Online Remote Clinic</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    {newSessionType === 'PHYSICAL' ? 'Room Allocation' : 'Room (Not Applicable)'}
                  </label>
                  {newSessionType === 'PHYSICAL' ? (
                    <select
                      value={newRoomId}
                      onChange={(e) => setNewRoomId(parseInt(e.target.value))}
                      required
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 text-sm outline-none focus:border-emerald-600"
                    >
                      <option value="">-- Select Room --</option>
                      {rooms.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.roomNumber} ({r.roomType || 'Consultation Room'})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      disabled
                      value="Online Secure Room"
                      className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-xl text-slate-500 text-sm"
                    />
                  )}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Clinic Date</label>
                  <input
                    type="date"
                    value={newSessionDate}
                    onChange={(e) => setNewSessionDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 text-sm outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Start Time</label>
                  <input
                    type="time"
                    value={newStartTime}
                    onChange={(e) => setNewStartTime(e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 text-sm outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">End Time</label>
                  <input
                    type="time"
                    value={newEndTime}
                    onChange={(e) => setNewEndTime(e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 text-sm outline-none focus:border-emerald-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Max Patients</label>
                  <input
                    type="number"
                    min="1"
                    max="60"
                    value={newMaxPatients}
                    onChange={(e) => setNewMaxPatients(parseInt(e.target.value) || 20)}
                    required
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 text-sm outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Mins / Patient</label>
                  <input
                    type="number"
                    min="5"
                    max="30"
                    value={newMinutesPerPatient}
                    onChange={(e) => setNewMinutesPerPatient(parseInt(e.target.value) || 10)}
                    required
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 text-sm outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Doctor Fee (LKR)</label>
                  <input
                    type="number"
                    min="0"
                    step="100"
                    value={newFee}
                    onChange={(e) => setNewFee(parseFloat(e.target.value) || 0)}
                    required
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 text-sm outline-none focus:border-emerald-600"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowCreateSessionModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700 shadow-sm transition"
                >
                  Schedule Clinic Session
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
