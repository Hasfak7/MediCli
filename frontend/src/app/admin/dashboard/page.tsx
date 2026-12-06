'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import Pagination, { paginateItems } from '@/components/Pagination';
import WorkspaceSidebar from '@/components/WorkspaceSidebar';

export default function AdminDashboard() {
  const { user } = useAuth();
  const router = useRouter();

  const [users, setUsers] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [auditLogsTotal, setAuditLogsTotal] = useState(0);
  const [specialisations, setSpecialisations] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'accounts' | 'rooms' | 'logs'>('dashboard');
  const [usersPage, setUsersPage] = useState(1);
  const [roomsPage, setRoomsPage] = useState(1);
  const [logsPage, setLogsPage] = useState(1);
  const [loading, setLoading] = useState(true);

  // Search and filter for users
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');

  // Create Staff Form (matching System Dashboard Create Staff Account layout)
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffRole, setStaffRole] = useState<'DOCTOR' | 'MANAGER'>('DOCTOR');
  const [doctorSlmc, setDoctorSlmc] = useState('');
  const [doctorQualifications, setDoctorQualifications] = useState('');
  const [doctorSpecId, setDoctorSpecId] = useState<string>('');
  const [doctorFee, setDoctorFee] = useState<string>('3500');
  const [staffPassword, setStaffPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [staffMessage, setStaffMessage] = useState<string | null>(null);
  const [staffError, setStaffError] = useState<string | null>(null);
  const [creatingStaff, setCreatingStaff] = useState(false);

  // Rooms management state
  const [newRoomNum, setNewRoomNum] = useState('');
  const [newRoomFloor, setNewRoomFloor] = useState('');

  const LOGS_PAGE_SIZE = 10;
  const USERS_PAGE_SIZE = 10;
  const ROOMS_PAGE_SIZE = 8;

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
      apiFetch<any[]>('/api/doctors').catch(() => []),
      apiFetch<any[]>('/api/manager/rooms').catch(() => []),
      apiFetch<any[]>('/api/sessions').catch(() => []),
    ]).then(([userData, logData, specData, docData, roomData, sessData]) => {
      setUsers(userData || []);
      const content = logData?.content || (Array.isArray(logData) ? logData : []);
      setAuditLogs(content);
      setAuditLogsTotal(typeof logData?.totalElements === 'number' ? logData.totalElements : content.length);
      setSpecialisations(specData || []);
      if (specData && specData.length > 0 && !doctorSpecId) {
        setDoctorSpecId(String(specData[0].id));
      }
      setDoctors(docData || []);
      setRooms(roomData || []);
      setSessions(sessData || []);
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
    setStaffError(null);
    setStaffMessage(null);

    if (staffPassword.length < 8) {
      setStaffError('Initial password must be at least 8 characters long.');
      return;
    }
    if (staffPassword !== confirmPassword) {
      setStaffError('Password and Confirm password do not match.');
      return;
    }
    const combinedName = `${firstName.trim()} ${lastName.trim()}`.trim();
    if (staffRole === 'DOCTOR') {
      if (!combinedName) {
        setStaffError('First name and last name are required for doctor accounts.');
        return;
      }
      if (!doctorSlmc.trim()) {
        setStaffError('SLMC registration number is required for doctor accounts.');
        return;
      }
      if (!doctorSpecId) {
        setStaffError('Please select a specialisation.');
        return;
      }
    }

    setCreatingStaff(true);
    try {
      await apiFetch('/api/admin/staff', {
        method: 'POST',
        body: JSON.stringify({
          email: staffEmail.trim(),
          role: staffRole,
          temporaryPassword: staffPassword,
          fullName: staffRole === 'DOCTOR' ? combinedName : undefined,
          slmcRegNumber: staffRole === 'DOCTOR' ? doctorSlmc.trim() : undefined,
          specialisationId: staffRole === 'DOCTOR' ? Number(doctorSpecId) : undefined,
          qualifications: staffRole === 'DOCTOR' ? (doctorQualifications.trim() || 'MBBS') : undefined,
          fee: staffRole === 'DOCTOR' ? Number(doctorFee || 3500) : undefined,
        }),
      });
      setStaffMessage('Staff account created successfully and is ready for sign-in.');
      setFirstName('');
      setLastName('');
      setStaffEmail('');
      setDoctorSlmc('');
      setDoctorQualifications('');
      setStaffPassword('');
      setConfirmPassword('');
      loadData();
    } catch (err: any) {
      setStaffError(err.message || 'Staff creation failed');
    } finally {
      setCreatingStaff(false);
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoomNum.trim()) return;
    try {
      await apiFetch('/api/manager/rooms', {
        method: 'POST',
        body: JSON.stringify({
          roomNumber: newRoomNum.trim(),
          roomType: 'Consultation Room',
          buildingOrFloor: newRoomFloor.trim() || 'Main Wing',
        }),
      });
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
        body: JSON.stringify({
          roomNumber: room.roomNumber,
          buildingOrFloor: room.buildingOrFloor,
          active: !room.active,
        }),
      });
      loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to update room');
    }
  };

  const activeAccountsCount = users.filter((u) => u.status === 'ACTIVE').length;
  const managersCount = users.filter((u) => u.role === 'MANAGER').length;

  const sidebarItems = [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'accounts', label: 'Accounts', badge: users.length },
    { id: 'rooms', label: 'Rooms', badge: rooms.length },
    { id: 'logs', label: 'Audit log', badge: auditLogsTotal },
  ];

  return (
    <WorkspaceSidebar
      title="Admin Workspace"
      items={sidebarItems}
      activeId={activeTab}
      onSelect={(id) => setActiveTab(id as 'dashboard' | 'accounts' | 'rooms' | 'logs')}
    >
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500 shadow-sm">
          Loading system workspace...
        </div>
      ) : activeTab === 'dashboard' ? (
        <div className="space-y-6">
          {/* System Dashboard Card */}
          <section className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="bg-emerald-600 px-6 py-4 text-white">
              <h1 className="text-xl font-bold tracking-tight">System dashboard</h1>
              <p className="text-xs text-emerald-50/90 mt-0.5">Live hospital-wide counts</p>
            </div>
            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-white border border-slate-200">
                <div className="text-xs font-medium text-slate-500">Active accounts</div>
                <div className="text-3xl font-black text-slate-900 mt-1">{activeAccountsCount}</div>
              </div>
              <div className="p-4 rounded-xl bg-white border border-slate-200">
                <div className="text-xs font-medium text-slate-500">Doctors</div>
                <div className="text-3xl font-black text-emerald-700 mt-1">{doctors.length}</div>
              </div>
              <div className="p-4 rounded-xl bg-white border border-slate-200">
                <div className="text-xs font-medium text-slate-500">Managers</div>
                <div className="text-3xl font-black text-slate-900 mt-1">{managersCount}</div>
              </div>
              <div className="p-4 rounded-xl bg-white border border-slate-200">
                <div className="text-xs font-medium text-slate-500">Upcoming sessions</div>
                <div className="text-3xl font-black text-emerald-700 mt-1">{sessions.length}</div>
              </div>
            </div>
          </section>

          {/* Create Staff Account Card */}
          <section className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="bg-emerald-600 px-6 py-4 text-white">
              <h2 className="text-lg font-bold tracking-tight">Create staff account</h2>
              <p className="text-xs text-emerald-50/90 mt-0.5">
                Add a doctor or channelling centre manager account
              </p>
            </div>

            <form onSubmit={handleCreateStaff} className="p-6 space-y-5">
              {staffError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                  {staffError}
                </div>
              )}
              {staffMessage && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                  ✓ {staffMessage}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">First name</label>
                  <input
                    type="text"
                    required={staffRole === 'DOCTOR'}
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="e.g. Dr. Sanjeewa"
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/15"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Last name</label>
                  <input
                    type="text"
                    required={staffRole === 'DOCTOR'}
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="e.g. Fernando"
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/15"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email</label>
                  <input
                    type="email"
                    required
                    value={staffEmail}
                    onChange={(e) => setStaffEmail(e.target.value)}
                    placeholder="e.g. dr.fernando@medichannel.lk"
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/15"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Role</label>
                  <select
                    value={staffRole}
                    onChange={(e) => setStaffRole(e.target.value as 'DOCTOR' | 'MANAGER')}
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/15"
                  >
                    <option value="DOCTOR">Doctor</option>
                    <option value="MANAGER">Manager</option>
                  </select>
                </div>

                {staffRole === 'DOCTOR' && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Registration number (SLMC)
                      </label>
                      <input
                        type="text"
                        required
                        value={doctorSlmc}
                        onChange={(e) => setDoctorSlmc(e.target.value)}
                        placeholder="e.g. SLMC-19820"
                        className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/15"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">Qualifications</label>
                      <input
                        type="text"
                        value={doctorQualifications}
                        onChange={(e) => setDoctorQualifications(e.target.value)}
                        placeholder="MBBS, MS ..."
                        className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/15"
                      />
                    </div>
                  </>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {staffRole === 'DOCTOR' && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">Specialisation</label>
                      <select
                        value={doctorSpecId}
                        onChange={(e) => setDoctorSpecId(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/15"
                      >
                        <option value="">Select specialisation...</option>
                        {specialisations.map((sp) => (
                          <option key={sp.id} value={sp.id}>
                            {sp.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Consultation fee (LKR)
                      </label>
                      <input
                        type="number"
                        min="0"
                        required
                        value={doctorFee}
                        onChange={(e) => setDoctorFee(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/15"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Initial password (8+ chars)
                  </label>
                  <input
                    type="password"
                    required
                    value={staffPassword}
                    onChange={(e) => setStaffPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/15"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Confirm password</label>
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter initial password"
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/15"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                The {staffRole.toLowerCase()} account is active immediately and can sign in with this temporary password (prompted to set a permanent password on first login).
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={creatingStaff}
                  className="px-6 py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700 shadow-sm transition disabled:opacity-50"
                >
                  {creatingStaff ? 'Creating account...' : 'Create staff account'}
                </button>
              </div>
            </form>
          </section>
        </div>
      ) : activeTab === 'accounts' ? (() => {
        const filteredUsers = users.filter((u) => {
          const matchesSearch =
            !searchQuery ||
            u.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            u.id?.toString().includes(searchQuery);
          const matchesRole = roleFilter === 'ALL' || u.role === roleFilter;
          return matchesSearch && matchesRole;
        });
        const pagedUsers = paginateItems(filteredUsers, usersPage, USERS_PAGE_SIZE);
        return (
          <section className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="bg-emerald-600 px-6 py-4 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h1 className="text-xl font-bold">Accounts Management</h1>
                <p className="text-xs text-emerald-50/90">Activate, deactivate, or reset staff passwords</p>
              </div>
              <span className="text-xs font-bold px-3 py-1 rounded-full bg-white/15 text-white w-fit">
                {filteredUsers.length} of {users.length} accounts
              </span>
            </div>

            <div className="p-6 space-y-4">
              <div className="flex flex-col sm:flex-row justify-between items-center gap-3 pb-3 border-b border-slate-200">
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <input
                    type="text"
                    placeholder="Search users by email or ID..."
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setUsersPage(1);
                    }}
                    className="px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 text-xs focus:border-emerald-600 outline-none w-full sm:w-72"
                  />
                  <select
                    value={roleFilter}
                    onChange={(e) => {
                      setRoleFilter(e.target.value);
                      setUsersPage(1);
                    }}
                    className="px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 text-xs focus:border-emerald-600 outline-none"
                  >
                    <option value="ALL">All Roles</option>
                    <option value="CUSTOMER">Patients (CUSTOMER)</option>
                    <option value="DOCTOR">Doctors</option>
                    <option value="MANAGER">Managers</option>
                    <option value="ADMIN">Admins</option>
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 uppercase font-semibold bg-slate-50">
                      <th className="py-3 px-4">ID</th>
                      <th className="py-3 px-4">User (Decrypted)</th>
                      <th className="py-3 px-4">Role</th>
                      <th className="py-3 px-4 text-center">Status</th>
                      <th className="py-3 px-4 text-center">Failed Logins</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pagedUsers.items.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-mono text-slate-500">#{u.id}</td>
                        <td className="py-3 px-4 font-semibold text-slate-900">{u.email}</td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded font-bold uppercase text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {u.role}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span
                            className={`px-2 py-0.5 rounded font-bold uppercase text-[10px] ${
                              u.status === 'ACTIVE'
                                ? 'bg-emerald-100 text-emerald-800'
                                : u.status === 'LOCKED'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {u.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center font-bold text-slate-600">{u.failedLoginAttempts}</td>
                        <td className="py-3 px-4 text-right space-x-2">
                          {u.id !== user?.id && (
                            <button
                              onClick={() => handleToggleStatus(u.id, u.status)}
                              className={`px-3 py-1 rounded-lg text-[11px] font-semibold transition border ${
                                u.status === 'ACTIVE'
                                  ? 'bg-rose-50 text-rose-700 hover:bg-rose-100 border-rose-200'
                                  : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border-emerald-200'
                              }`}
                            >
                              {u.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                            </button>
                          )}
                          {(u.role === 'DOCTOR' || u.role === 'MANAGER') && (
                            <button
                              onClick={() => handleResetPassword(u.id)}
                              className="px-3 py-1 rounded-lg bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200 text-[11px] font-semibold transition"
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
                itemLabel="accounts"
              />
            </div>
          </section>
        );
      })() : activeTab === 'rooms' ? (() => {
        const pagedRooms = paginateItems(rooms, roomsPage, ROOMS_PAGE_SIZE);
        return (
          <section className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="bg-emerald-600 px-6 py-4 text-white flex justify-between items-center">
              <div>
                <h1 className="text-xl font-bold">Hospital Consultation Rooms</h1>
                <p className="text-xs text-emerald-50/90">Configure physical clinic rooms and availability status</p>
              </div>
              <span className="text-xs font-bold px-3 py-1 rounded-full bg-white/15 text-white">
                {rooms.length} Rooms
              </span>
            </div>

            <div className="p-6 space-y-5">
              <form onSubmit={handleCreateRoom} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Room number (e.g. Room 104)"
                  value={newRoomNum}
                  onChange={(e) => setNewRoomNum(e.target.value)}
                  className="px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 text-xs outline-none focus:border-emerald-600"
                />
                <input
                  type="text"
                  placeholder="Floor / Wing (e.g. First Floor)"
                  value={newRoomFloor}
                  onChange={(e) => setNewRoomFloor(e.target.value)}
                  className="px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 text-xs outline-none focus:border-emerald-600"
                />
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition"
                >
                  + Add Room
                </button>
              </form>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 uppercase font-semibold bg-slate-50">
                      <th className="py-3 px-4">ID</th>
                      <th className="py-3 px-4">Room Number</th>
                      <th className="py-3 px-4">Floor / Wing</th>
                      <th className="py-3 px-4 text-center">Status</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pagedRooms.items.map((rm) => (
                      <tr key={rm.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-mono text-slate-500">#{rm.id}</td>
                        <td className="py-3 px-4 font-bold text-slate-900">{rm.roomNumber}</td>
                        <td className="py-3 px-4 text-slate-600">{rm.buildingOrFloor || 'Main Wing'}</td>
                        <td className="py-3 px-4 text-center">
                          <span
                            className={`px-2.5 py-0.5 rounded-full font-bold uppercase text-[10px] ${
                              rm.active
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {rm.active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => handleToggleRoomActive(rm)}
                            className="px-3 py-1 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 font-semibold text-[11px]"
                          >
                            {rm.active ? 'Set Inactive' : 'Set Active'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <Pagination
                currentPage={pagedRooms.safePage}
                totalItems={rooms.length}
                pageSize={ROOMS_PAGE_SIZE}
                onPageChange={setRoomsPage}
                itemLabel="rooms"
              />
            </div>
          </section>
        );
      })() : (
        <section className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="bg-emerald-600 px-6 py-4 text-white flex justify-between items-center">
            <div>
              <h1 className="text-xl font-bold">Security Audit Log</h1>
              <p className="text-xs text-emerald-50/90">
                Immutable audit trail (contains zero medical data, tokens, or passwords)
              </p>
            </div>
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-white/15 text-white">
              {auditLogsTotal} events
            </span>
          </div>

          <div className="p-6 space-y-4">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase bg-slate-50">
                    <th className="py-3 px-3">Timestamp</th>
                    <th className="py-3 px-3">Role</th>
                    <th className="py-3 px-3">Action</th>
                    <th className="py-3 px-3">IP Address</th>
                    <th className="py-3 px-3">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 text-slate-500">{new Date(log.timestamp).toLocaleString()}</td>
                      <td className="py-2.5 px-3 font-bold text-emerald-700">{log.userRole || 'GUEST'}</td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900">{log.action}</td>
                      <td className="py-2.5 px-3 text-slate-500">{log.ipAddress}</td>
                      <td className="py-2.5 px-3 text-slate-700 font-sans">{log.details}</td>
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
        </section>
      )}
    </WorkspaceSidebar>
  );
}
