'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiFetch } from '@/lib/api';
import { createStompClient } from '@/lib/websocket';
import Pagination, { paginateItems } from '@/components/Pagination';

export default function SearchPage() {
  const [sessions, setSessions] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [specialisations, setSpecialisations] = useState<any[]>([]);
  const [searchName, setSearchName] = useState('');
  const [selectedSpec, setSelectedSpec] = useState('');
  const [selectedType, setSelectedType] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [viewMode, setViewMode] = useState<'sessions' | 'doctors'>('sessions');
  const [sessionsPage, setSessionsPage] = useState(1);
  const [doctorsPage, setDoctorsPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const loadData = () => {
    Promise.all([
      apiFetch<any[]>('/api/sessions').catch(() => []),
      apiFetch<any[]>('/api/doctors').catch(() => []),
      apiFetch<any[]>('/api/specialisations').catch(() => []),
    ]).then(([sessData, docData, specData]) => {
      setSessions(sessData || []);
      setDoctors(docData || []);
      setSpecialisations(specData || []);
      setLoading(false);
    });
  };

  useEffect(() => {
    loadData();

    // RT-02 WebSocket listener for live availability
    const client = createStompClient(() => {
      client.subscribe('/topic/sessions', (msg) => {
        try {
          const updated = JSON.parse(msg.body);
          setSessions((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
        } catch {}
      });
    });

    client.activate();
    return () => {
      client.deactivate();
    };
  }, []);

  const filteredSessions = sessions.filter((s) => {
    const matchesName = !searchName || s.doctorName.toLowerCase().includes(searchName.toLowerCase());
    const matchesSpec = !selectedSpec || s.specialisationName === selectedSpec;
    const matchesType = !selectedType || s.sessionType === selectedType;
    const matchesDate = !selectedDate || s.sessionDate === selectedDate;
    return matchesName && matchesSpec && matchesType && matchesDate;
  });

  const filteredDoctors = doctors.filter((d) => {
    const matchesName = !searchName || d.fullName.toLowerCase().includes(searchName.toLowerCase());
    const matchesSpec = !selectedSpec || d.specialisationName === selectedSpec;
    return matchesName && matchesSpec;
  });

  const SESSIONS_PAGE_SIZE = 6;
  const DOCTORS_PAGE_SIZE = 6;
  const pagedSessions = paginateItems(filteredSessions, sessionsPage, SESSIONS_PAGE_SIZE);
  const pagedDoctors = paginateItems(filteredDoctors, doctorsPage, DOCTORS_PAGE_SIZE);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
        <div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight">Find Doctors &amp; Channelling Sessions</h1>
          <p className="text-slate-600 text-sm mt-1">
            Browse Lanka Care Hospital consultants and live clinic queues with real-time slot updates.
          </p>
        </div>

        {/* View Toggle */}
        <div className="flex bg-slate-100 border border-slate-200 p-1 rounded-2xl self-start sm:self-auto">
          <button
            onClick={() => setViewMode('sessions')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              viewMode === 'sessions' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Channelling Clinics ({filteredSessions.length})
          </button>
          <button
            onClick={() => setViewMode('doctors')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              viewMode === 'doctors' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Consultants ({filteredDoctors.length})
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 p-5 bg-white border border-slate-200 rounded-2xl shadow-sm">
        <div>
          <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Doctor Name</label>
          <input
            type="text"
            placeholder="Search e.g. Perera"
            value={searchName}
            onChange={(e) => {
              setSearchName(e.target.value);
              setSessionsPage(1);
              setDoctorsPage(1);
            }}
            className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 text-sm focus:border-emerald-600 outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Specialisation</label>
          <select
            value={selectedSpec}
            onChange={(e) => {
              setSelectedSpec(e.target.value);
              setSessionsPage(1);
              setDoctorsPage(1);
            }}
            className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 text-sm focus:border-emerald-600 outline-none"
          >
            <option value="">All Specialisations</option>
            {specialisations.map((sp) => (
              <option key={sp.id} value={sp.name}>{sp.name}</option>
            ))}
          </select>
        </div>

        {viewMode === 'sessions' && (
          <>
            <div>
              <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Clinic Type</label>
              <select
                value={selectedType}
                onChange={(e) => {
                  setSelectedType(e.target.value);
                  setSessionsPage(1);
                }}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 text-sm focus:border-emerald-600 outline-none"
              >
                <option value="">All Types (Physical &amp; Online)</option>
                <option value="PHYSICAL">Physical Hospital Clinic</option>
                <option value="ONLINE">Online Remote Clinic</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Clinic Date</label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  setSelectedDate(e.target.value);
                  setSessionsPage(1);
                }}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 text-sm focus:border-emerald-600 outline-none"
              />
            </div>
          </>
        )}
      </div>

      {(searchName || selectedSpec || selectedType || selectedDate) && (
        <div className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-xs shadow-xs">
          <span className="text-slate-600">
            Active filters applied •{' '}
            <strong className="text-emerald-700">
              {viewMode === 'sessions' ? filteredSessions.length : filteredDoctors.length}
            </strong>{' '}
            result(s)
          </span>
          <button
            type="button"
            onClick={() => {
              setSearchName('');
              setSelectedSpec('');
              setSelectedType('');
              setSelectedDate('');
              setSessionsPage(1);
              setDoctorsPage(1);
            }}
            className="text-emerald-700 hover:text-emerald-800 font-semibold"
          >
            Reset Filters
          </button>
        </div>
      )}

      {/* Results View: Sessions */}
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl text-center py-12 text-slate-500 shadow-sm">
          Loading clinic records...
        </div>
      ) : viewMode === 'sessions' ? (
        filteredSessions.length === 0 ? (
          <div className="text-center py-16 bg-white border border-slate-200 rounded-3xl space-y-3 shadow-sm">
            <p className="text-slate-800 font-semibold">No channelling clinics match your search criteria.</p>
            <p className="text-xs text-slate-500">
              Check the &quot;All Consultants&quot; tab to see all hospital doctors, or check if this doctor has scheduled clinics.
            </p>
            <button
              onClick={() => setViewMode('doctors')}
              className="mt-2 px-5 py-2 rounded-xl bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700"
            >
              Browse Consultants Directory &rarr;
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid md:grid-cols-2 gap-6">
              {pagedSessions.items.map((s) => (
                <div
                  key={s.id}
                  className="p-6 rounded-2xl bg-white border border-slate-200 hover:border-emerald-400 shadow-sm transition flex flex-col justify-between space-y-4"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {s.specialisationName}
                      </span>
                      <h3 className="text-xl font-bold text-slate-900 mt-2">{s.doctorName}</h3>
                      <div className="text-xs text-slate-500 mt-1">
                        {s.sessionType === 'PHYSICAL' ? `Room: ${s.roomNumber}` : 'Online Remote Clinic'}
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-lg font-black text-slate-900">LKR {s.fee.toLocaleString()}</span>
                      <div className="text-[10px] text-slate-500">Consultation Fee</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 py-3 border-y border-slate-200 text-center text-xs">
                    <div>
                      <div className="text-slate-500">Date</div>
                      <div className="font-semibold text-slate-800">{s.sessionDate}</div>
                    </div>
                    <div>
                      <div className="text-slate-500">Hours</div>
                      <div className="font-semibold text-slate-800">{s.startTime.slice(0, 5)} - {s.endTime.slice(0, 5)}</div>
                    </div>
                    <div>
                      <div className="text-slate-500">Live Slots (RT-02)</div>
                      <div className={`font-black ${s.availableCount > 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                        {s.availableCount} / {s.maxPatients} Left
                      </div>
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

                    {s.availableCount > 0 && s.status !== 'CANCELLED' && s.status !== 'COMPLETED' ? (
                      <Link
                        href={`/patient/book/${s.id}`}
                        className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700 transition"
                      >
                        Channel Now
                      </Link>
                    ) : (
                      <span className="text-xs font-semibold text-slate-500 px-3 py-2">Closed / Completed</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <Pagination
              currentPage={pagedSessions.safePage}
              totalItems={filteredSessions.length}
              pageSize={SESSIONS_PAGE_SIZE}
              onPageChange={setSessionsPage}
              itemLabel="sessions"
            />
          </div>
        )
      ) : (
        /* Results View: Doctors Directory */
        <div className="space-y-4">
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {pagedDoctors.items.map((doc) => {
              const docSessions = sessions.filter((s) => s.doctorId === doc.id && s.status !== 'CANCELLED' && s.status !== 'COMPLETED');
              return (
                <div
                  key={doc.id}
                  className="p-6 rounded-2xl bg-white border border-slate-200 hover:border-emerald-300 shadow-sm flex flex-col justify-between space-y-4"
                >
                  <div>
                    <div className="flex justify-between items-start">
                      <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {doc.specialisationName}
                      </span>
                      <span className="text-xs font-bold text-amber-600">
                        ★ {doc.averageRating || '5.0'}
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 mt-2">{doc.fullName}</h3>
                    <div className="text-xs text-slate-500 font-mono mt-0.5">{doc.slmcRegNumber}</div>
                    <p className="text-xs text-slate-600 mt-2 line-clamp-2">{doc.qualifications}</p>
                  </div>

                  <div className="border-t border-slate-200 pt-3">
                    <div className="flex justify-between items-center text-xs mb-3">
                      <span className="text-slate-500">Consultation Fee</span>
                      <span className="font-black text-slate-900">LKR {doc.fee?.toLocaleString()}</span>
                    </div>

                    {docSessions.length > 0 ? (
                      <div className="space-y-2">
                        <div className="text-[11px] font-semibold text-emerald-700">Upcoming Clinic:</div>
                        {docSessions.slice(0, 1).map((s) => (
                          <div key={s.id} className="flex justify-between items-center bg-slate-50 p-2.5 rounded-xl border border-slate-200 text-xs">
                            <div>
                              <span className="font-bold text-slate-900">{s.sessionDate}</span>
                              <div className="text-[10px] text-slate-500">{s.startTime.slice(0, 5)} • {s.sessionType}</div>
                            </div>
                            <Link
                              href={`/patient/book/${s.id}`}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold text-[11px] hover:bg-emerald-700"
                            >
                              Channel Now
                            </Link>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-3 bg-slate-50 rounded-xl text-center text-xs text-slate-500 border border-slate-200">
                        No active sessions scheduled yet.
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <Pagination
            currentPage={pagedDoctors.safePage}
            totalItems={filteredDoctors.length}
            pageSize={DOCTORS_PAGE_SIZE}
            onPageChange={setDoctorsPage}
            itemLabel="consultants"
          />
        </div>
      )}
    </div>
  );
}
