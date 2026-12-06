'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { createStompClient } from '@/lib/websocket';
import Pagination, { paginateItems } from '@/components/Pagination';

export default function PatientDashboard() {
  const { user } = useAuth();
  const router = useRouter();

  const [appointments, setAppointments] = useState<any[]>([]);
  const [appointmentsPage, setAppointmentsPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [selectedConsultation, setSelectedConsultation] = useState<any>(null);
  const [feedbackAppId, setFeedbackAppId] = useState<number | null>(null);
  const [feedbackRating, setFeedbackRating] = useState(5);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [feedbackSuccess, setFeedbackSuccess] = useState(false);

  // Profile modal state
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileData, setProfileData] = useState<any>(null);
  const [profilePhone, setProfilePhone] = useState('');
  const [profileAddress, setProfileAddress] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);

  // Change Password state
  const [showPasswordSection, setShowPasswordSection] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const fetchAppointments = () => {
    apiFetch<any[]>('/api/appointments/my')
      .then((data) => {
        setAppointments(data || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  };

  useEffect(() => {
    if (!user) {
      router.push('/login');
      return;
    }
    fetchAppointments();

    // RT-01: Subscribe to live queue updates for running sessions
    const client = createStompClient(() => {
      appointments.forEach((app) => {
        client.subscribe(`/topic/queue/${app.sessionId}`, (msg) => {
          const nowServing = parseInt(msg.body, 10);
          setAppointments((prev) =>
            prev.map((a) => (a.sessionId === app.sessionId ? { ...a, currentServingNumber: nowServing } : a))
          );
        });
      });
    });

    client.activate();
    return () => {
      client.deactivate();
    };
  }, [user, router]);

  const handleCancel = async (id: number) => {
    if (!confirm('Are you sure you want to cancel this appointment? (BR-07: Unpaid bookings can be cancelled up to 3 hours before start time)')) return;
    try {
      await apiFetch(`/api/appointments/${id}/cancel`, { method: 'POST' });
      fetchAppointments();
    } catch (err: any) {
      alert(err.message || 'Cancellation failed');
    }
  };

  const openSummary = async (appointmentId: number) => {
    try {
      const data = await apiFetch<any>(`/api/consultations/by-appointment/${appointmentId}`);
      setSelectedConsultation(data);
    } catch (err: any) {
      alert(err.message || 'Consultation summary not available yet');
    }
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackAppId) return;
    try {
      await apiFetch('/api/feedback/submit', {
        method: 'POST',
        body: JSON.stringify({
          appointmentId: feedbackAppId,
          rating: feedbackRating,
          comment: feedbackComment,
        }),
      });
      setFeedbackSuccess(true);
      setTimeout(() => {
        setFeedbackAppId(null);
        setFeedbackSuccess(false);
      }, 2000);
    } catch (err: any) {
      alert(err.message || 'Feedback submission failed');
    }
  };

  const openProfile = async () => {
    try {
      const data = await apiFetch<any>('/api/patient/profile');
      setProfileData(data);
      setProfilePhone(data.phone || '');
      setProfileAddress(data.address || '');
      setShowProfileModal(true);
      setProfileMessage(null);
      setPasswordMessage(null);
      setPasswordError(null);
    } catch (err: any) {
      alert(err.message || 'Failed to load profile');
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileMessage(null);
    try {
      const updated = await apiFetch<any>('/api/patient/profile', {
        method: 'PUT',
        body: JSON.stringify({ phone: profilePhone, address: profileAddress }),
      });
      setProfileData(updated);
      setProfileMessage('✓ Profile updated successfully!');
      setProfileSaving(false);
    } catch (err: any) {
      alert(err.message || 'Profile update failed');
      setProfileSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMessage(null);
    setPasswordError(null);
    try {
      await apiFetch('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setPasswordMessage('✓ Password changed successfully!');
      setCurrentPassword('');
      setNewPassword('');
    } catch (err: any) {
      setPasswordError(err.message || 'Password change failed');
    }
  };

  const activeCount = appointments.filter(
    (a) => a.status === 'BOOKED' || a.status === 'ARRIVED' || a.status === 'IN_CONSULTATION'
  ).length;
  const completedCount = appointments.filter((a) => a.status === 'COMPLETED').length;

  return (
    <div className="space-y-8">
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-teal-950/40 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-teal-400">
            Personal Health Dashboard
          </span>
          <h1 className="text-3xl font-black text-white tracking-tight mt-1">Patient Portal</h1>
          <p className="text-slate-400 text-sm mt-1">Manage your channelled appointments, live queues, and medical prescriptions</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={openProfile}
            className="px-4 py-2.5 rounded-xl bg-slate-800/90 text-teal-300 font-bold text-sm border border-slate-700 hover:bg-slate-700 transition"
          >
            👤 My Profile
          </button>
          <Link
            href="/search"
            className="inline-block px-5 py-2.5 rounded-xl bg-teal-500 text-slate-950 font-bold text-sm hover:bg-teal-400 shadow-lg shadow-teal-500/20 transition"
          >
            + Channel New Doctor
          </Link>
        </div>
      </div>

      {!loading && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-5 rounded-2xl bg-slate-900/90 border border-slate-800 flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Total Bookings</div>
              <div className="text-3xl font-black text-white mt-1">{appointments.length}</div>
            </div>
            <span className="w-10 h-10 rounded-xl bg-slate-800 text-teal-400 flex items-center justify-center font-bold">
              📋
            </span>
          </div>
          <div className="p-5 rounded-2xl bg-slate-900/90 border border-slate-800 flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Active &amp; Upcoming</div>
              <div className="text-3xl font-black text-amber-400 mt-1">{activeCount}</div>
            </div>
            <span className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center font-bold">
              ⏱
            </span>
          </div>
          <div className="p-5 rounded-2xl bg-slate-900/90 border border-slate-800 flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Completed Visits</div>
              <div className="text-3xl font-black text-emerald-400 mt-1">{completedCount}</div>
            </div>
            <span className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
              ✓
            </span>
          </div>
        </div>
      )}

      {loading ? (
        <div className="text-center py-12 text-slate-500">Loading appointments...</div>
      ) : appointments.length === 0 ? (
        <div className="text-center py-16 bg-slate-900 border border-slate-800 rounded-3xl p-8 space-y-4">
          <p className="text-slate-400">You have no booked appointments yet.</p>
          <Link
            href="/search"
            className="inline-block px-6 py-3 rounded-xl bg-teal-500 text-slate-950 font-bold text-sm hover:bg-teal-400"
          >
            Find and Book a Consultant
          </Link>
        </div>
      ) : (
        (() => {
          const PAGE_SIZE = 5;
          const paged = paginateItems(appointments, appointmentsPage, PAGE_SIZE);
          return (
            <div className="space-y-4">
              {paged.items.map((app) => (
            <div
              key={app.id}
              className="p-6 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col md:flex-row justify-between gap-6"
            >
              <div className="space-y-3 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-slate-800 text-teal-300 border border-slate-700">
                    {app.bookingReference}
                  </span>
                  <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold ${
                    app.status === 'COMPLETED' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' :
                    app.status === 'IN_CONSULTATION' ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30 animate-pulse' :
                    app.status === 'ARRIVED' ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30' :
                    app.status === 'CANCELLED' ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' :
                    'bg-slate-800 text-slate-300'
                  }`}>
                    {app.status}
                  </span>
                  <span className={`text-xs px-2 py-0.5 rounded font-medium ${
                    app.paymentStatus === 'PAID' ? 'bg-emerald-950 text-emerald-300' : 'bg-amber-950 text-amber-300'
                  }`}>
                    Payment: {app.paymentStatus}
                  </span>
                </div>

                <div>
                  <h3 className="text-xl font-bold text-white">{app.doctorName}</h3>
                  <p className="text-xs text-slate-400">{app.specialisationName} • {app.sessionType === 'PHYSICAL' ? `Room ${app.roomNumber}` : 'Online Remote'}</p>
                </div>

                <div className="text-xs text-slate-300 bg-slate-950/70 p-3 rounded-xl border border-slate-800/80">
                  <span className="text-slate-500">Reason for visit: </span>
                  {app.reasonForVisit}
                </div>
              </div>

              {/* Queue Status Box */}
              <div className="flex flex-col justify-between sm:w-72 bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-4">
                <div className="grid grid-cols-2 gap-2 text-center text-xs">
                  <div>
                    <div className="text-slate-500">Your Number</div>
                    <div className="text-2xl font-black text-teal-400">#{app.appointmentNumber}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Now Serving</div>
                    <div className="text-2xl font-black text-amber-400">#{app.currentServingNumber || 0}</div>
                  </div>
                </div>

                <div className="text-center text-xs text-slate-400">
                  {app.status === 'IN_CONSULTATION' ? (
                    <span className="text-amber-400 font-bold">Doctor is seeing you right now!</span>
                  ) : app.currentServingNumber > 0 ? (
                    <span>
                      {Math.max(0, app.appointmentNumber - app.currentServingNumber - 1)} patient(s) ahead of you
                    </span>
                  ) : (
                    <span>Clinic scheduled for {app.sessionDate}</span>
                  )}
                </div>

                {/* Actions */}
                <div className="space-y-2 pt-2 border-t border-slate-800">
                  {/* Online Consultation Chat Link (BR-09, RT-03) */}
                  {app.sessionType === 'ONLINE' && (app.status === 'IN_CONSULTATION' || app.status === 'BOOKED') && (
                    <Link
                      href={`/doctor/consultation/${app.id}`}
                      className="block text-center w-full py-2 rounded-lg bg-teal-500 text-slate-950 font-bold text-xs hover:bg-teal-400 transition"
                    >
                      {app.status === 'IN_CONSULTATION' ? '💬 Join Active Online Room' : '💬 View Online Room'}
                    </Link>
                  )}

                  {/* Consultation Summary & Prescription */}
                  {app.status === 'COMPLETED' && (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => openSummary(app.id)}
                        className="py-2 px-3 rounded-lg bg-slate-800 text-teal-300 hover:bg-slate-700 font-semibold text-xs transition"
                      >
                        📄 Rx Summary
                      </button>
                      <button
                        onClick={() => setFeedbackAppId(app.id)}
                        className="py-2 px-3 rounded-lg bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 font-semibold text-xs border border-amber-500/30 transition"
                      >
                        ⭐ Review
                      </button>
                    </div>
                  )}

                  {/* Cancel Button (BR-07) */}
                  {app.status === 'BOOKED' && app.paymentStatus === 'PENDING' && (
                    <button
                      onClick={() => handleCancel(app.id)}
                      className="w-full py-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10 text-xs font-semibold transition"
                    >
                      Cancel Appointment
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
              <Pagination
                currentPage={paged.safePage}
                totalItems={appointments.length}
                pageSize={PAGE_SIZE}
                onPageChange={setAppointmentsPage}
                itemLabel="appointments"
              />
            </div>
          );
        })()
      )}

      {/* Consultation Summary Modal */}
      {selectedConsultation && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-slate-700 max-w-lg w-full rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-start border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-lg font-bold text-white">Consultation Summary &amp; Prescription</h3>
                <p className="text-xs text-slate-400">Dr. {selectedConsultation.doctorName} • Lanka Care Hospital</p>
              </div>
              <button
                onClick={() => setSelectedConsultation(null)}
                className="text-slate-400 hover:text-white text-lg font-bold"
              >
                &times;
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                <span className="text-xs text-slate-500 font-bold uppercase">Diagnosis</span>
                <p className="text-slate-200 mt-1">{selectedConsultation.diagnosis || 'None recorded'}</p>
              </div>

              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                <span className="text-xs text-slate-500 font-bold uppercase">Doctor Advice</span>
                <p className="text-slate-200 mt-1">{selectedConsultation.advice || 'Standard recovery advice'}</p>
              </div>

              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                <span className="text-xs text-teal-400 font-bold uppercase">Prescription (Rx)</span>
                <p className="text-teal-200 font-mono text-xs mt-1 whitespace-pre-wrap">
                  {selectedConsultation.prescription || 'No medicines prescribed'}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
              <button
                onClick={() => window.print()}
                className="px-4 py-2 rounded-xl bg-teal-500 text-slate-950 font-bold text-xs hover:bg-teal-400"
              >
                🖨️ Print Prescription
              </button>
              <button
                onClick={() => setSelectedConsultation(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-semibold text-xs hover:bg-slate-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Feedback Modal */}
      {feedbackAppId && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-slate-700 max-w-md w-full rounded-3xl p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-bold text-white">Leave Consultation Feedback</h3>
            <p className="text-xs text-slate-400">Share your experience to help us improve patient care.</p>

            {feedbackSuccess ? (
              <div className="p-4 bg-emerald-500/20 text-emerald-300 rounded-xl text-center text-sm font-semibold">
                ✓ Thank you! Feedback recorded successfully.
              </div>
            ) : (
              <form onSubmit={handleFeedbackSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Rating (1 to 5 Stars)</label>
                  <div className="flex gap-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        type="button"
                        key={star}
                        onClick={() => setFeedbackRating(star)}
                        className={`w-10 h-10 rounded-xl text-lg font-bold transition ${
                          feedbackRating >= star ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-500'
                        }`}
                      >
                        ★
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Your Comments</label>
                  <textarea
                    required
                    rows={3}
                    value={feedbackComment}
                    onChange={(e) => setFeedbackComment(e.target.value)}
                    placeholder="Tell us about the consultation and doctor's explanation..."
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm focus:border-teal-400 outline-none"
                  ></textarea>
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setFeedbackAppId(null)}
                    className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold hover:bg-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-teal-500 text-slate-950 text-xs font-bold hover:bg-teal-400"
                  >
                    Submit Review
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
      {/* Patient Profile Modal */}
      {showProfileModal && profileData && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-slate-700 max-w-xl w-full rounded-3xl p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start border-b border-slate-800 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase text-teal-400">Encrypted Profile (AES-256-GCM)</span>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-teal-950 text-teal-300 font-bold uppercase">Patient</span>
                </div>
                <h3 className="text-xl font-bold text-white mt-1">{profileData.fullName}</h3>
                <p className="text-xs text-slate-400">Manage your contact information and security settings</p>
              </div>
              <button
                onClick={() => setShowProfileModal(false)}
                className="text-slate-400 hover:text-white text-xl font-bold"
              >
                &times;
              </button>
            </div>

            {profileMessage && (
              <div className="p-3 bg-emerald-500/20 text-emerald-300 rounded-xl text-xs font-semibold">
                {profileMessage}
              </div>
            )}

            {/* Read-only Identity Attributes */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-950 p-4 rounded-2xl border border-slate-800 text-xs">
              <div>
                <span className="text-slate-500 font-semibold block">NIC Number</span>
                <span className="text-white font-mono font-bold">{profileData.nic}</span>
              </div>
              <div>
                <span className="text-slate-500 font-semibold block">Date of Birth</span>
                <span className="text-white">{profileData.dateOfBirth}</span>
              </div>
              <div>
                <span className="text-slate-500 font-semibold block">Gender</span>
                <span className="text-white capitalize">{profileData.gender}</span>
              </div>
              <div className="col-span-2 sm:col-span-3 pt-2 border-t border-slate-800">
                <span className="text-slate-500 font-semibold block">Registered Email</span>
                <span className="text-slate-300 font-mono">{profileData.email}</span>
              </div>
            </div>

            {/* Editable Contact Attributes */}
            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">
                  Mobile Phone (07XXXXXXXX)
                </label>
                <input
                  type="text"
                  required
                  pattern="^07[0-9]{8}$"
                  title="Must be valid Sri Lankan mobile number (07XXXXXXXX)"
                  value={profilePhone}
                  onChange={(e) => setProfilePhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm focus:border-teal-400 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">
                  Residential Address
                </label>
                <textarea
                  required
                  rows={2}
                  value={profileAddress}
                  onChange={(e) => setProfileAddress(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm focus:border-teal-400 outline-none"
                ></textarea>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="submit"
                  disabled={profileSaving}
                  className="px-5 py-2 rounded-xl bg-teal-500 text-slate-950 text-xs font-bold hover:bg-teal-400 disabled:opacity-50"
                >
                  {profileSaving ? 'Saving...' : 'Update Contact Info'}
                </button>
              </div>
            </form>

            {/* Change Password Section */}
            <div className="pt-4 border-t border-slate-800">
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs font-bold text-slate-300 uppercase">Account Security</span>
                <button
                  type="button"
                  onClick={() => setShowPasswordSection(!showPasswordSection)}
                  className="text-xs text-teal-400 hover:underline font-semibold"
                >
                  {showPasswordSection ? 'Hide Password Form' : 'Change Password'}
                </button>
              </div>

              {showPasswordSection && (
                <form onSubmit={handleChangePassword} className="space-y-3 bg-slate-950 p-4 rounded-2xl border border-slate-800 mt-2">
                  {passwordMessage && (
                    <div className="p-2.5 bg-emerald-500/20 text-emerald-300 rounded-xl text-xs font-semibold">
                      {passwordMessage}
                    </div>
                  )}
                  {passwordError && (
                    <div className="p-2.5 bg-rose-500/20 text-rose-300 rounded-xl text-xs font-semibold">
                      {passwordError}
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Current Password</label>
                    <input
                      type="password"
                      required
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white text-xs focus:border-teal-400 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      New Password (8+ chars, letter, number &amp; symbol)
                    </label>
                    <input
                      type="password"
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="e.g. StrongPass123!"
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white text-xs focus:border-teal-400 outline-none"
                    />
                  </div>

                  <div className="flex justify-end pt-1">
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-teal-500 text-slate-950 font-bold text-xs hover:bg-teal-400"
                    >
                      Save New Password
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

