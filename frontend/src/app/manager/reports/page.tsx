'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import Pagination, { paginateItems } from '@/components/Pagination';

export default function ReportsPage() {
  const { user } = useAuth();
  const router = useRouter();

  const [report, setReport] = useState<any>(null);
  const [doctorsPage, setDoctorsPage] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user || (user.role !== 'MANAGER' && user.role !== 'ADMIN')) {
      router.push('/login');
      return;
    }

    apiFetch<any>('/api/manager/reports')
      .then((data) => {
        setReport(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [user, router]);

  if (loading) return <div className="text-center py-16 text-slate-500">Generating analytics reports...</div>;
  if (!report) return <div className="text-center py-16 text-rose-400">Failed to load reports</div>;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-black text-white tracking-tight">Hospital Analytics &amp; Reports</h1>
        <p className="text-slate-400 text-sm mt-1">Real-time KPI metrics calculated directly via backend SQL/JPA aggregations</p>
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
          <span className="text-xs font-semibold text-slate-400 uppercase">Today&apos;s Clinics</span>
          <div className="text-3xl font-black text-white">{report.totalSessionsToday}</div>
          <div className="text-[10px] text-teal-400 font-medium">Scheduled clinics today</div>
        </div>

        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
          <span className="text-xs font-semibold text-slate-400 uppercase">Total Revenue (LKR)</span>
          <div className="text-3xl font-black text-teal-400">
            LKR {report.totalRevenue ? report.totalRevenue.toLocaleString() : '0'}
          </div>
          <div className="text-[10px] text-slate-400">From paid appointments</div>
        </div>

        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
          <span className="text-xs font-semibold text-slate-400 uppercase">Physical vs Online</span>
          <div className="text-2xl font-black text-white">
            {report.physicalAppointmentsToday} <span className="text-sm font-normal text-slate-400">vs</span> {report.onlineAppointmentsToday}
          </div>
          <div className="text-[10px] text-slate-400">Physical clinics : Online consultations</div>
        </div>

        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
          <span className="text-xs font-semibold text-slate-400 uppercase">No-Show Rate</span>
          <div className={`text-3xl font-black ${report.noShowRatePercentage > 20 ? 'text-rose-400' : 'text-emerald-400'}`}>
            {report.noShowRatePercentage}%
          </div>
          <div className="text-[10px] text-slate-400">Patients missed without cancel</div>
        </div>
      </div>

      {/* Doctor Performance & Rating Table */}
      <div className="p-6 bg-slate-900 border border-slate-800 rounded-3xl space-y-4">
        <div className="flex justify-between items-center pb-3 border-b border-slate-800">
          <div>
            <h2 className="text-xl font-bold text-white">Doctor Performance &amp; Average Rating</h2>
            <p className="text-xs text-slate-400">Revenue generated and patient ratings per consultant</p>
          </div>
        </div>

        {(() => {
          const topDoctors = report.topDoctors || [];
          const PAGE_SIZE = 8;
          const pagedDoctors = paginateItems(topDoctors, doctorsPage, PAGE_SIZE);
          return (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400 uppercase font-semibold">
                      <th className="py-3 px-4">Consultant</th>
                      <th className="py-3 px-4">Specialisation</th>
                      <th className="py-3 px-4 text-center">Patients Seen</th>
                      <th className="py-3 px-4 text-right">Revenue (LKR)</th>
                      <th className="py-3 px-4 text-center">Avg Rating</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {pagedDoctors.items.map((d: any) => (
                      <tr key={d.doctorId} className="hover:bg-slate-950/40">
                        <td className="py-3.5 px-4 font-bold text-white text-sm">{d.doctorName}</td>
                        <td className="py-3.5 px-4 text-slate-300">{d.specialisation}</td>
                        <td className="py-3.5 px-4 text-center font-semibold text-slate-200">{d.totalPatients}</td>
                        <td className="py-3.5 px-4 text-right font-black text-teal-400">
                          LKR {d.revenueGenerated ? d.revenueGenerated.toLocaleString() : '0.00'}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span className="px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-300 font-bold border border-amber-500/20">
                            ★ {d.averageRating || '5.0'} / 5.0
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination
                currentPage={pagedDoctors.safePage}
                totalItems={topDoctors.length}
                pageSize={PAGE_SIZE}
                onPageChange={setDoctorsPage}
                itemLabel="consultants"
              />
            </>
          );
        })()}
      </div>
    </div>
  );
}

