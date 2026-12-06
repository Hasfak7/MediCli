'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import Pagination, { paginateItems } from '@/components/Pagination';
import WorkspaceSidebar from '@/components/WorkspaceSidebar';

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

  const sidebarItems = [
    { id: 'reception', label: 'Reception & Sessions', href: '/manager/dashboard' },
    { id: 'reports', label: 'Reports & Analytics', href: '/manager/reports' },
  ];

  const topDoctors = report?.topDoctors || [];
  const PAGE_SIZE = 8;
  const pagedDoctors = paginateItems(topDoctors, doctorsPage, PAGE_SIZE);

  return (
    <WorkspaceSidebar
      title="Manager Workspace"
      items={sidebarItems}
      activeId="reports"
    >
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl text-center py-16 text-slate-500 shadow-sm">
          Generating analytics reports...
        </div>
      ) : !report ? (
        <div className="bg-white border border-rose-200 rounded-2xl text-center py-16 text-rose-600 shadow-sm">
          Failed to load reports
        </div>
      ) : (
        <div className="space-y-6">
          {/* Header Banner & KPIs */}
          <section className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="bg-emerald-600 px-6 py-4 text-white">
              <h1 className="text-xl font-bold tracking-tight">Hospital Analytics &amp; Reports</h1>
              <p className="text-xs text-emerald-50/90 mt-0.5">
                Real-time KPI metrics calculated directly via backend SQL/JPA aggregations
              </p>
            </div>
            <div className="p-5 grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-1">
                <span className="text-xs font-semibold text-slate-500 uppercase">Today&apos;s Clinics</span>
                <div className="text-3xl font-black text-slate-900">{report.totalSessionsToday}</div>
                <div className="text-[10px] text-emerald-700 font-medium">Scheduled clinics today</div>
              </div>

              <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-1">
                <span className="text-xs font-semibold text-slate-500 uppercase">Total Revenue (LKR)</span>
                <div className="text-2xl font-black text-emerald-700">
                  LKR {report.totalRevenue ? report.totalRevenue.toLocaleString() : '0'}
                </div>
                <div className="text-[10px] text-slate-500">From paid appointments</div>
              </div>

              <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-1">
                <span className="text-xs font-semibold text-slate-500 uppercase">Physical vs Online</span>
                <div className="text-2xl font-black text-slate-900">
                  {report.physicalAppointmentsToday} <span className="text-sm font-normal text-slate-400">vs</span> {report.onlineAppointmentsToday}
                </div>
                <div className="text-[10px] text-slate-500">Physical : Online consultations</div>
              </div>

              <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-1">
                <span className="text-xs font-semibold text-slate-500 uppercase">No-Show Rate</span>
                <div className={`text-3xl font-black ${report.noShowRatePercentage > 20 ? 'text-rose-600' : 'text-emerald-700'}`}>
                  {report.noShowRatePercentage}%
                </div>
                <div className="text-[10px] text-slate-500">Patients missed without cancel</div>
              </div>
            </div>
          </section>

          {/* Doctor Performance & Rating Table */}
          <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex justify-between items-center pb-3 border-b border-slate-200">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Doctor Performance &amp; Average Rating</h2>
                <p className="text-xs text-slate-500">Revenue generated and patient ratings per consultant</p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase font-semibold bg-slate-50">
                    <th className="py-3 px-4">Consultant</th>
                    <th className="py-3 px-4">Specialisation</th>
                    <th className="py-3 px-4 text-center">Patients Seen</th>
                    <th className="py-3 px-4 text-right">Revenue (LKR)</th>
                    <th className="py-3 px-4 text-center">Avg Rating</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagedDoctors.items.map((d: any) => (
                    <tr key={d.doctorId} className="hover:bg-slate-50">
                      <td className="py-3.5 px-4 font-bold text-slate-900 text-sm">{d.doctorName}</td>
                      <td className="py-3.5 px-4 text-slate-600">{d.specialisation}</td>
                      <td className="py-3.5 px-4 text-center font-semibold text-slate-800">{d.totalPatients}</td>
                      <td className="py-3.5 px-4 text-right font-black text-emerald-700">
                        LKR {d.revenueGenerated ? d.revenueGenerated.toLocaleString() : '0.00'}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 font-bold border border-amber-200">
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
          </section>
        </div>
      )}
    </WorkspaceSidebar>
  );
}
