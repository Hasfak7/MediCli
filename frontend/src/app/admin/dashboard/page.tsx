'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import Pagination, { paginateItems } from '@/components/Pagination';

export default function AdminDashboard() {
  const { user } = useAuth();
  const router = useRouter();

  const [users, setUsers] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [auditLogsTotal, setAuditLogsTotal] = useState(0);
  const [specialisations, setSpecialisations] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'users' | 'logs' | 'createStaff'>('users');
  const [usersPage, setUsersPage] = useState(1);
  const [logsPage, setLogsPage] = useState(1);
  const [loading, setLoading] = useState(true);

  // Search and filter for users
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');

  // Create Staff Form
  const [staffEmail, setStaffEmail] = useState('');
  const [staffRole, setStaffRole] = useState<'DOCTOR' | 'MANAGER'>('DOCTOR');
  const [staffPassword, setStaffPassword] = useState('TempPassword123!');
  const [doctorName, setDoctorName] = useState('');
  const [doctorSlmc, setDoctorSlmc] = useState('');
  const [doctorSpecId, setDoctorSpecId] = useState<number>(1);
  const [doctorFee, setDoctorFee] = useState(3500);

  const LOGS_PAGE_SIZE = 10;
  const USERS_PAGE_SIZE = 10;

  const loadAuditLogs = (pageNumber = logsPage) => {
    apiFetch<any>(`/api/admin/audit-logs?page=${Math.max(0, pageNumber - 1)}&size=${LOGS_PAGE_SIZE}`)
      .then((logData) => {
        const content = logData?.content || (Array.isArray(logData) ? logData : []);
        setAuditLogs(content);
        setAuditLogsTotal(typeof logData?.totalElements === 'number' ? logData.totalElements : content.length);
      })
      .catch(() => {});
  };

  const loadData = () => {
    Promise.all([
      apiFetch<any[]>('/api/admin/users').catch(() => []),
      apiFetch<any>(`/api/admin/audit-logs?page=${Math.max(0, logsPage - 1)}&size=${LOGS_PAGE_SIZE}`).catch(() => ({ content: [], totalElements: 0 })),
      apiFetch<any[]>('/api/specialisations').catch(() => []),
    ]).then(([userData, logData, specData]) => {
      setUsers(userData || []);
      const content = logData?.content || (Array.isArray(logData) ? logData : []);
      setAuditLogs(content);
      setAuditLogsTotal(typeof logData?.totalElements === 'number' ? logData.totalElements : content.length);
      setSpecialisations(specData || []);
      setLoading(false);
    });
  };

  useEffect(() => {
    if (!user || user.role !== 'ADMIN') {
      router.push('/login');
      return;
    }
    loadData();
  }, [user, router]);

  const handleToggleStatus = async (userId: number, currentStatus: string) => {
    const newStatus = currentStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await apiFetch(`/api/admin/users/${userId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus }),
      });
      loadData();
    } catch (err: any) {
      alert(err.message || 'Status update failed');
    }
  };

  const handleResetPassword = async (userId: number) => {
    const tempPass = prompt('Enter new temporary password for staff member:', 'TempPassword123!');
    if (!tempPass) return;
    try {
      await apiFetch(`/api/admin/users/${userId}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({ temporaryPassword: tempPass }),
      });
      alert(`Temporary password set to: ${tempPass}. User must change password on first login.`);
      loadData();
    } catch (err: any) {
      alert(err.message || 'Password reset failed');
    }
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/staff', {
        method: 'POST',
        body: JSON.stringify({
          email: staffEmail.trim(),
          role: staffRole,
          temporaryPassword: staffPassword,
          fullName: staffRole === 'DOCTOR' ? doctorName : undefined,
          slmcRegNumber: staffRole === 'DOCTOR' ? doctorSlmc : undefined,
          specialisationId: staffRole === 'DOCTOR' ? doctorSpecId : undefined,
          fee: staffRole === 'DOCTOR' ? doctorFee : undefined,
        }),
      });
      alert('Staff account created successfully!');
      setStaffEmail('');
      setDoctorName('');
      setDoctorSlmc('');
      loadData();
      setActiveTab('users');
    } catch (err: any) {
      alert(err.message || 'Staff creation failed');
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-black text-white tracking-tight">System IT Administration</h1>
        <p className="text-slate-400 text-sm mt-1">Manage accounts, create staff credentials, and inspect immutable security audit logs</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-800 pb-2">
        <button
          onClick={() => setActiveTab('users')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
            activeTab === 'users' ? 'bg-teal-500 text-slate-950' : 'bg-slate-900 text-slate-400 hover:text-white'
          }`}
        >
          Users Management ({users.length})
        </button>
        <button
          onClick={() => setActiveTab('logs')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
            activeTab === 'logs' ? 'bg-teal-500 text-slate-950' : 'bg-slate-900 text-slate-400 hover:text-white'
          }`}
        >
          Security Audit Logs ({auditLogsTotal})
        </button>
        <button
          onClick={() => setActiveTab('createStaff')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
            activeTab === 'createStaff' ? 'bg-teal-500 text-slate-950' : 'bg-slate-900 text-slate-400 hover:text-white'
          }`}
        >
          + Create Doctor / Manager Account
        </button>
      </div>

      {loading ? (
        <div className="text-center py-12 text-slate-500">Loading admin console...</div>
      ) : activeTab === 'users' ? (() => {
        const filteredUsers = users.filter((u) => {
          const matchesSearch = !searchQuery || u.email?.toLowerCase().includes(searchQuery.toLowerCase()) || u.id?.toString().includes(searchQuery);
          const matchesRole = roleFilter === 'ALL' || u.role === roleFilter;
          return matchesSearch && matchesRole;
        });
        const pagedUsers = paginateItems(filteredUsers, usersPage, USERS_PAGE_SIZE);
        return (
        <div className="p-6 bg-slate-900 border border-slate-800 rounded-3xl space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-center gap-3 pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <input
                type="text"
                placeholder="Search users by email or ID..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setUsersPage(1);
                }}
                className="px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs focus:border-teal-400 outline-none w-full sm:w-72"
              />
              <select
                value={roleFilter}
                onChange={(e) => {
                  setRoleFilter(e.target.value);
                  setUsersPage(1);
                }}
                className="px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs focus:border-teal-400 outline-none"
              >
                <option value="ALL">All Roles</option>
                <option value="CUSTOMER">Patients (CUSTOMER)</option>
                <option value="DOCTOR">Doctors</option>
                <option value="MANAGER">Managers</option>
                <option value="ADMIN">Admins</option>
              </select>
            </div>
            <span className="text-xs text-slate-400">
              Showing {filteredUsers.length} of {users.length} users
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 uppercase font-semibold">
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">User (Decrypted)</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-center">Failed Logins</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {pagedUsers.items.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-950/40">
                    <td className="py-3 px-4 font-mono text-slate-500">#{u.id}</td>
                    <td className="py-3 px-4 font-semibold text-white">{u.email}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded font-bold uppercase text-[10px] bg-slate-800 text-teal-300">
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className={`px-2 py-0.5 rounded font-bold uppercase text-[10px] ${
                        u.status === 'ACTIVE' ? 'bg-emerald-950 text-emerald-300' :
                        u.status === 'LOCKED' ? 'bg-amber-950 text-amber-300' :
                        'bg-rose-950 text-rose-300'
                      }`}>
                        {u.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center font-bold text-slate-400">{u.failedLoginAttempts}</td>
                    <td className="py-3 px-4 text-right space-x-2">
                      {u.id !== user?.id && (
                        <button
                          onClick={() => handleToggleStatus(u.id, u.status)}
                          className={`px-3 py-1 rounded-lg text-[11px] font-semibold transition ${
                            u.status === 'ACTIVE'
                              ? 'bg-rose-600/20 text-rose-300 hover:bg-rose-600/30 border border-rose-500/30'
                              : 'bg-emerald-600/20 text-emerald-300 hover:bg-emerald-600/30 border border-emerald-500/30'
                          }`}
                        >
                          {u.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                        </button>
                      )}
                      {(u.role === 'DOCTOR' || u.role === 'MANAGER') && (
                        <button
                          onClick={() => handleResetPassword(u.id)}
                          className="px-3 py-1 rounded-lg bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 border border-amber-500/30 text-[11px] font-semibold transition"
                        >
                          Reset Pass
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            currentPage={pagedUsers.safePage}
            totalItems={filteredUsers.length}
            pageSize={USERS_PAGE_SIZE}
            onPageChange={setUsersPage}
            itemLabel="users"
          />
        </div>
        );
      })() : activeTab === 'logs' ? (
        <div className="p-6 bg-slate-900 border border-slate-800 rounded-3xl space-y-4">
          <div className="text-xs text-slate-400 pb-2 border-b border-slate-800">
            Immutable Audit Trail (Contains zero medical data, tokens or passwords)
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 uppercase">
                  <th className="py-3 px-3">Timestamp</th>
                  <th className="py-3 px-3">Role</th>
                  <th className="py-3 px-3">Action</th>
                  <th className="py-3 px-3">IP Address</th>
                  <th className="py-3 px-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-950/40">
                    <td className="py-2.5 px-3 text-slate-400">{new Date(log.timestamp).toLocaleString()}</td>
                    <td className="py-2.5 px-3 font-bold text-teal-400">{log.userRole || 'GUEST'}</td>
                    <td className="py-2.5 px-3 font-semibold text-white">{log.action}</td>
                    <td className="py-2.5 px-3 text-slate-500">{log.ipAddress}</td>
                    <td className="py-2.5 px-3 text-slate-300 font-sans">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            currentPage={logsPage}
            totalItems={auditLogsTotal}
            pageSize={LOGS_PAGE_SIZE}
            onPageChange={(nextPage) => {
              setLogsPage(nextPage);
              loadAuditLogs(nextPage);
            }}
            itemLabel="audit logs"
          />
        </div>
      ) : (
        <div className="max-w-xl p-8 bg-slate-900 border border-slate-800 rounded-3xl space-y-6">
          <h2 className="text-xl font-bold text-white">Create Staff Member Account</h2>
          <form onSubmit={handleCreateStaff} className="space-y-4 text-xs">
            <div>
              <label className="block text-slate-400 uppercase font-semibold mb-1">Staff Role</label>
              <select
                value={staffRole}
                onChange={(e) => setStaffRole(e.target.value as any)}
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm outline-none"
              >
                <option value="DOCTOR">Doctor (Consultant)</option>
                <option value="MANAGER">Channelling Centre Manager</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-400 uppercase font-semibold mb-1">Email Address</label>
              <input
                type="email"
                required
                value={staffEmail}
                onChange={(e) => setStaffEmail(e.target.value)}
                placeholder="e.g. dr.fernando@medichannel.lk"
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm outline-none focus:border-teal-400"
              />
            </div>

            <div>
              <label className="block text-slate-400 uppercase font-semibold mb-1">Temporary Password</label>
              <input
                type="text"
                required
                value={staffPassword}
                onChange={(e) => setStaffPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm outline-none"
              />
            </div>

            {staffRole === 'DOCTOR' && (
              <>
                <div>
                  <label className="block text-slate-400 uppercase font-semibold mb-1">Doctor Full Name</label>
                  <input
                    type="text"
                    required
                    value={doctorName}
                    onChange={(e) => setDoctorName(e.target.value)}
                    placeholder="e.g. Dr. Sanjeewa Fernando"
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm outline-none focus:border-teal-400"
                  />
                </div>

                <div>
                  <label className="block text-slate-400 uppercase font-semibold mb-1">SLMC Registration Number</label>
                  <input
                    type="text"
                    required
                    value={doctorSlmc}
                    onChange={(e) => setDoctorSlmc(e.target.value)}
                    placeholder="e.g. SLMC-19820"
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm outline-none focus:border-teal-400"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-slate-400 uppercase font-semibold mb-1">Specialisation</label>
                    <select
                      value={doctorSpecId}
                      onChange={(e) => setDoctorSpecId(parseInt(e.target.value))}
                      className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm outline-none"
                    >
                      {specialisations.map((sp) => (
                        <option key={sp.id} value={sp.id}>{sp.name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-400 uppercase font-semibold mb-1">Fee (LKR)</label>
                    <input
                      type="number"
                      required
                      value={doctorFee}
                      onChange={(e) => setDoctorFee(parseFloat(e.target.value))}
                      className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm outline-none"
                    />
                  </div>
                </div>
              </>
            )}

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-teal-500 text-slate-950 font-bold text-sm hover:bg-teal-400 transition"
            >
              Create Staff Account
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

