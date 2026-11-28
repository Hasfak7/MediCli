'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

export default function BookSessionPage() {
  const params = useParams();
  const sessionId = params?.sessionId as string;
  const router = useRouter();
  const { user } = useAuth();

  const [session, setSession] = useState<any>(null);
  const [reasonForVisit, setReasonForVisit] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!sessionId) return;
    if (!user) {
      router.push('/login');
      return;
    }
    apiFetch<any>(`/api/sessions/${sessionId}`)
      .then((data) => {
        setSession(data);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message || 'Session not found');
        setLoading(false);
      });
  }, [sessionId, user, router]);

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reasonForVisit.trim()) {
      setError('Please describe your medical reason for this visit');
      return;
    }
    setError(null);
    setSubmitting(true);

    try {
      await apiFetch('/api/appointments/book', {
        method: 'POST',
        body: JSON.stringify({
          sessionId: parseInt(sessionId),
          reasonForVisit: reasonForVisit.trim(),
        }),
      });

      router.push('/patient/dashboard');
    } catch (err: any) {
      setError(err.message || 'Booking failed');
      setSubmitting(false);
    }
  };

  if (loading) return <div className="text-center py-16 text-slate-500">Loading session details...</div>;
  if (!session) return <div className="text-center py-16 text-rose-400">{error || 'Session not available'}</div>;

  const nextAppNumber = session.bookedCount + 1;
  const estMins = (nextAppNumber - 1) * session.minutesPerPatient + session.delayMinutes;

  return (
    <div className="max-w-2xl mx-auto my-8">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-2xl space-y-6">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded bg-teal-950/60 text-teal-300 border border-teal-500/30">
            {session.sessionType === 'PHYSICAL' ? 'Physical Hospital Consultation' : 'Online Consultation'}
          </span>
          <h1 className="text-2xl font-bold text-white mt-2">Confirm Channelling with {session.doctorName}</h1>
          <p className="text-sm text-slate-400">{session.specialisationName} • Lanka Care Hospital</p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-medium">
            {error}
          </div>
        )}

        {/* Clinic Summary Card */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-slate-950 rounded-2xl border border-slate-800 text-xs text-center">
          <div>
            <div className="text-slate-500">Date</div>
            <div className="font-bold text-slate-200 mt-1">{session.sessionDate}</div>
          </div>
          <div>
            <div className="text-slate-500">Start Time</div>
            <div className="font-bold text-slate-200 mt-1">{session.startTime.slice(0, 5)}</div>
          </div>
          <div>
            <div className="text-slate-500">Your Number</div>
            <div className="font-bold text-teal-400 mt-1">#{nextAppNumber}</div>
          </div>
          <div>
            <div className="text-slate-500">Fee</div>
            <div className="font-bold text-white mt-1">LKR {session.fee.toLocaleString()}</div>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 text-xs space-y-1">
          <div className="flex justify-between text-slate-300">
            <span>Location:</span>
            <span className="font-semibold text-white">
              {session.sessionType === 'PHYSICAL' ? `Room ${session.roomNumber} (Reception Ground Floor)` : 'Online Consultation Room (Live STOMP Chat)'}
            </span>
          </div>
          <div className="flex justify-between text-slate-300">
            <span>Estimated Consultation Time (BR-06):</span>
            <span className="font-semibold text-teal-300">~{estMins} mins after session start</span>
          </div>
          <div className="flex justify-between text-slate-300">
            <span>Cancellation Policy (BR-07):</span>
            <span className="text-slate-400">Can be cancelled up to 3 hours prior to clinic start</span>
          </div>
        </div>

        <form onSubmit={handleBook} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">
              Reason for Visit &amp; Symptoms (AES-256-GCM Encrypted)
            </label>
            <textarea
              required
              rows={4}
              value={reasonForVisit}
              onChange={(e) => setReasonForVisit(e.target.value)}
              placeholder="Please describe your symptoms or reason for this appointment (visible only to you and your treating doctor)..."
              className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm focus:border-teal-400 outline-none"
            ></textarea>
          </div>

          <div className="flex gap-4">
            <button
              type="button"
              onClick={() => router.back()}
              className="w-1/3 py-3 rounded-xl bg-slate-800 text-white font-semibold text-sm hover:bg-slate-700 transition"
            >
              Back
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="w-2/3 py-3 rounded-xl bg-teal-500 text-slate-950 font-bold text-sm hover:bg-teal-400 transition disabled:opacity-50"
            >
              {submitting ? 'Confirming Booking...' : 'Confirm Appointment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
