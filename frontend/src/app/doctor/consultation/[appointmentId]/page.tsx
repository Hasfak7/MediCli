'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { createStompClient } from '@/lib/websocket';

export default function ConsultationRoomPage() {
  const params = useParams();
  const appointmentId = params?.appointmentId as string;
  const router = useRouter();
  const { user } = useAuth();

  const [consultation, setConsultation] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [otherUserTyping, setOtherUserTyping] = useState(false);
  const [typingTimeout, setTypingTimeout] = useState<any>(null);
  const [stompClient, setStompClient] = useState<any>(null);
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);

  // Doctor Rx Fields
  const [diagnosis, setDiagnosis] = useState('');
  const [advice, setAdvice] = useState('');
  const [prescription, setPrescription] = useState('');
  const [completing, setCompleting] = useState(false);

  useEffect(() => {
    if (!appointmentId) return;
    if (!user) {
      router.push('/login');
      return;
    }

    let isMounted = true;
    let activeClient: ReturnType<typeof createStompClient> | null = null;

    const appendMessageUnique = (incoming: any) => {
      setMessages((prev) =>
        prev.some((item) => item.id === incoming.id) ? prev : [...prev, incoming]
      );
    };

    // Step 1: Ensure consultation started
    const initConsultation = async () => {
      try {
        let consultData: any;
        if (user.role === 'DOCTOR') {
          consultData = await apiFetch<any>(`/api/consultations/start/${appointmentId}`, { method: 'POST' });
        } else {
          consultData = await apiFetch<any>(`/api/consultations/by-appointment/${appointmentId}`);
        }
        if (!isMounted) return;
        setConsultation(consultData);
        setDiagnosis(consultData.diagnosis || '');
        setAdvice(consultData.advice || '');
        setPrescription(consultData.prescription || '');

        // Fetch historical messages
        const chatHistory = await apiFetch<any[]>(`/api/chat/${consultData.id}`);
        if (!isMounted) return;
        setMessages(chatHistory || []);
        setLoading(false);

        // Connect STOMP client for real-time consultation chat (RT-03)
        const client = createStompClient(
          () => {
            if (!isMounted) return;
            setConnected(true);
            client.subscribe(`/topic/consultation/${consultData.id}`, (msg) => {
              try {
                const received = JSON.parse(msg.body);
                appendMessageUnique(received);
              } catch {}
            });

            // RT-03 Typing Indicator
            client.subscribe(`/topic/consultation/${consultData.id}/typing`, (msg) => {
              try {
                const typingData = JSON.parse(msg.body);
                if (Number(typingData.userId) !== Number(user?.id)) {
                  setOtherUserTyping(typingData.isTyping);
                }
              } catch {}
            });
          },
          () => {
            if (isMounted) setConnected(false);
          }
        );

        activeClient = client;
        client.activate();
        setStompClient(client);
      } catch (err: any) {
        if (!isMounted) return;
        alert(err.message || 'Error opening consultation room');
        setLoading(false);
      }
    };

    initConsultation();

    return () => {
      isMounted = false;
      if (activeClient) activeClient.deactivate();
      if (typingTimeout) clearTimeout(typingTimeout);
    };
  }, [appointmentId, user, router]);

  const handleTyping = (text: string) => {
    setNewMessage(text);
    if (!consultation) return;

    apiFetch(`/api/chat/${consultation.id}/typing`, {
      method: 'POST',
      body: JSON.stringify({ isTyping: true }),
    }).catch(() => {});

    if (typingTimeout) clearTimeout(typingTimeout);
    const timeout = setTimeout(() => {
      apiFetch(`/api/chat/${consultation.id}/typing`, {
        method: 'POST',
        body: JSON.stringify({ isTyping: false }),
      }).catch(() => {});
    }, 2500);
    setTypingTimeout(timeout);
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !consultation) return;

    if (typingTimeout) clearTimeout(typingTimeout);
    apiFetch(`/api/chat/${consultation.id}/typing`, {
      method: 'POST',
      body: JSON.stringify({ isTyping: false }),
    }).catch(() => {});

    try {
      const sentMsg = await apiFetch<any>(`/api/chat/${consultation.id}/send`, {
        method: 'POST',
        body: JSON.stringify({ message: newMessage.trim() }),
      });
      setMessages((prev) =>
        prev.some((item) => item.id === sentMsg.id) ? prev : [...prev, sentMsg]
      );
      setNewMessage('');
    } catch (err: any) {
      alert(err.message || 'Failed to send message');
    }
  };

  const handleEndConsultation = async () => {
    if (!confirm('Are you sure you want to finalize this consultation and issue prescription? The chat room will become read-only.')) return;
    setCompleting(true);
    try {
      const updated = await apiFetch<any>(`/api/consultations/${consultation.id}/end`, {
        method: 'POST',
        body: JSON.stringify({ diagnosis, advice, prescription }),
      });
      setConsultation(updated);
      alert('Consultation completed and prescription saved successfully!');
      router.push('/doctor/dashboard');
    } catch (err: any) {
      alert(err.message || 'Failed to complete consultation');
      setCompleting(false);
    }
  };

  if (loading) return <div className="text-center py-16 text-slate-500">Connecting to secure consultation room...</div>;
  if (!consultation) return <div className="text-center py-16 text-rose-400">Consultation room not found or unauthorized</div>;

  const isReadOnly = consultation.status === 'COMPLETED';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 p-6 bg-slate-900 border border-slate-800 rounded-3xl">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping"></span>
            <span className="text-xs font-bold uppercase text-teal-400">Encrypted Consultation Room (AES-256-GCM)</span>
            <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase ${
              isReadOnly ? 'bg-slate-800 text-slate-400' : 'bg-emerald-950 text-emerald-300'
            }`}>
              {consultation.status}
            </span>
          </div>
          <h1 className="text-2xl font-black text-white mt-1">
            Consultation with {user?.role === 'DOCTOR' ? consultation.patientName : `Dr. ${consultation.doctorName}`}
          </h1>
          <p className="text-xs text-slate-400">Ref: {consultation.bookingReference}</p>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right text-xs">
            <span className="text-slate-500">Live Status:</span>
            <div className={`font-semibold ${connected ? 'text-emerald-400' : 'text-amber-400'}`}>
              {connected ? '● STOMP Connected' : '○ Connecting...'}
            </div>
          </div>
          <button
            onClick={() => router.back()}
            className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold hover:bg-slate-700"
          >
            Leave Room
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Real-time Chat Box (RT-03) */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 flex flex-col h-[560px]">
          <div className="flex justify-between items-center pb-3 border-b border-slate-800 text-xs">
            <span className="font-bold text-slate-300">Live Doctor-Patient Consultation Chat</span>
            <span className="text-slate-500">Max 1000 characters</span>
          </div>

          <div className="flex-1 overflow-y-auto py-4 space-y-3">
            {messages.length === 0 ? (
              <div className="text-center text-xs text-slate-500 py-12">No messages yet. Send a message to start conversation.</div>
            ) : (
              messages.map((m) => {
                const isMe = Number(m.senderId) === Number(user?.id);
                const senderLabel = isMe
                  ? `You (${m.senderRole === 'CUSTOMER' ? 'Patient' : m.senderRole})`
                  : (m.senderRole === 'CUSTOMER' ? 'Patient' : m.senderRole);
                return (
                  <div key={m.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                    <div className="text-[10px] text-slate-500 mb-0.5 px-1">{senderLabel}</div>
                    <div className={`p-3 rounded-2xl max-w-sm text-sm ${
                      isMe ? 'bg-teal-600 text-white rounded-tr-none' : 'bg-slate-800 text-slate-200 rounded-tl-none'
                    }`}>
                      {m.message}
                    </div>
                    <div className="text-[9px] text-slate-500 mt-0.5 px-1">
                      {new Date(m.sentAt).toLocaleTimeString()}
                    </div>
                  </div>
                );
              })
            )}
            {otherUserTyping && (
              <div className="flex items-center gap-2 text-xs text-teal-400 py-1.5 px-3 bg-teal-950/60 rounded-xl border border-teal-800/50 animate-pulse">
                <span className="flex h-2 w-2 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-teal-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-teal-500"></span>
                </span>
                <span>{user?.role === 'DOCTOR' ? consultation.patientName : `Dr. ${consultation.doctorName}`} is typing...</span>
              </div>
            )}
          </div>

          {isReadOnly ? (
            <div className="p-3 bg-slate-950 rounded-xl text-center text-xs text-slate-400 border border-slate-800">
              🔒 This consultation has ended. Chat history is now read-only.
            </div>
          ) : (
            <form onSubmit={handleSendMessage} className="pt-3 border-t border-slate-800 flex gap-2">
              <input
                type="text"
                maxLength={1000}
                value={newMessage}
                onChange={(e) => handleTyping(e.target.value)}
                placeholder="Type your message to doctor/patient..."
                className="flex-1 px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm focus:border-teal-400 outline-none"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-teal-500 text-slate-950 font-bold text-xs hover:bg-teal-400 transition"
              >
                Send
              </button>
            </form>
          )}
        </div>

        {/* Clinical Notes & Prescription Editor */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 flex flex-col justify-between h-[560px] space-y-4">
          <div className="space-y-4 overflow-y-auto">
            <h2 className="text-base font-bold text-white">Diagnosis, Advice &amp; Prescription (Rx)</h2>

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Clinical Diagnosis</label>
              {user?.role === 'DOCTOR' && !isReadOnly ? (
                <textarea
                  rows={2}
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                  placeholder="Primary diagnosis findings..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs focus:border-teal-400 outline-none"
                ></textarea>
              ) : (
                <div className="p-3 bg-slate-950 rounded-xl text-xs text-slate-200 border border-slate-800">
                  {consultation.diagnosis || 'None recorded yet'}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase mb-1">Medical Advice &amp; Care</label>
              {user?.role === 'DOCTOR' && !isReadOnly ? (
                <textarea
                  rows={2}
                  value={advice}
                  onChange={(e) => setAdvice(e.target.value)}
                  placeholder="Dietary, lifestyle and monitoring instructions..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs focus:border-teal-400 outline-none"
                ></textarea>
              ) : (
                <div className="p-3 bg-slate-950 rounded-xl text-xs text-slate-200 border border-slate-800">
                  {consultation.advice || 'Standard medical care'}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-teal-400 uppercase mb-1">Prescription (Rx Medicines)</label>
              {user?.role === 'DOCTOR' && !isReadOnly ? (
                <textarea
                  rows={3}
                  value={prescription}
                  onChange={(e) => setPrescription(e.target.value)}
                  placeholder="e.g. Tab. Paracetamol 500mg tds (3 days)..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-teal-200 font-mono text-xs focus:border-teal-400 outline-none"
                ></textarea>
              ) : (
                <div className="p-3 bg-slate-950 rounded-xl text-xs text-teal-200 font-mono border border-slate-800 whitespace-pre-wrap">
                  {consultation.prescription || 'No medicines recorded'}
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800 flex justify-end gap-3">
            {user?.role === 'CUSTOMER' && (
              <button
                onClick={() => window.print()}
                className="px-5 py-2.5 rounded-xl bg-teal-500 text-slate-950 font-bold text-xs hover:bg-teal-400"
              >
                🖨️ Print Prescription
              </button>
            )}

            {user?.role === 'DOCTOR' && !isReadOnly && (
              <button
                onClick={handleEndConsultation}
                disabled={completing}
                className="px-6 py-2.5 rounded-xl bg-teal-500 text-slate-950 font-black text-xs hover:bg-teal-400 transition disabled:opacity-50"
              >
                {completing ? 'Completing...' : 'Finalize & End Consultation'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
