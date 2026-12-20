import React, { useEffect, useState } from 'react';
import {
  UserPlus,
  Search,
  Edit3,
  Trash2,
  ShieldCheck,
  Ban,
  CheckCircle2
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';

const ROLES = ['Admin', 'User'];

export default function UserManagement() {
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();

  const [users, setUsers] = useState([]);
  const [teams, setTeams] = useState([]);
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phoneNumber: '',
    password: '',
    role: 'User',
    status: 'Active',
    assignedTeams: [],
    linkedPlayer: '',
    newPassword: ''
  });

  const [deleteTarget, setDeleteTarget] = useState(null);

  const isAdmin = currentUser?.role === 'Admin';
  const assignableRoles = ROLES;

  const loadData = async () => {
    try {
      setLoading(true);
      const [uRes, tRes, pRes] = await Promise.all([
        api.get('/users', { params: { search, role: roleFilter } }),
        api.get('/teams'),
        api.get('/players')
      ]);
      setUsers(uRes.data);
      setTeams(tRes.data);
      setPlayers(pRes.data);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(loadData, 200);
    return () => clearTimeout(t);
  }, [search, roleFilter]);

  const openCreate = () => {
    setEditingUser(null);
    setForm({
      fullName: '',
      email: '',
      phoneNumber: '',
      password: '',
      role: 'User',
      status: 'Active',
      assignedTeams: [],
      linkedPlayer: '',
      newPassword: ''
    });
    setModalOpen(true);
  };

  const openEdit = (u) => {
    setEditingUser(u);
    setForm({
      fullName: u.fullName || '',
      email: u.email || '',
      phoneNumber: u.phoneNumber || '',
      password: '',
      role: u.role || 'User',
      status: u.status || 'Active',
      assignedTeams: (u.assignedTeams || []).map((t) => t._id || t),
      linkedPlayer: u.linkedPlayer?._id || u.linkedPlayer || '',
      newPassword: ''
    });
    setModalOpen(true);
  };

  const toggleTeam = (tid) => {
    setForm((prev) => ({
      ...prev,
      assignedTeams: prev.assignedTeams.includes(tid)
        ? prev.assignedTeams.filter((id) => id !== tid)
        : [...prev.assignedTeams, tid]
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      if (editingUser) {
        const payload = {
          fullName: form.fullName,
          email: form.email,
          phoneNumber: form.phoneNumber,
          role: form.role,
          status: form.status,
          assignedTeams: form.assignedTeams,
          linkedPlayer: form.linkedPlayer || null
        };
        if (form.newPassword.trim()) payload.newPassword = form.newPassword.trim();
        await api.put(`/users/${editingUser._id}`, payload);
        showToast('User updated successfully');
      } else {
        await api.post('/users', {
          ...form,
          linkedPlayer: form.linkedPlayer || null
        });
        showToast('User created successfully');
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleSuspend = async (u) => {
    const nextStatus = u.status === 'Active' ? 'Suspended' : 'Active';
    try {
      await api.put(`/users/${u._id}`, { status: nextStatus });
      showToast(`${u.fullName} is now ${nextStatus}`);
      await loadData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/users/${deleteTarget._id}`);
      showToast(`Deleted user ${deleteTarget.fullName}`);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            User & Role Management
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Create accounts, assign roles, link player profiles, assign teams to coaches/managers, and manage access.
          </p>
        </div>
        <button onClick={openCreate} className="btn-primary shrink-0">
          <UserPlus className="w-4 h-4" /> Create User
        </button>
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, or user ID..."
            className="input-field pl-10"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {['All', ...ROLES].map((r) => (
            <button
              key={r}
              onClick={() => setRoleFilter(r)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                roleFilter === r
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* Users Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50">
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-3">Role</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3">Assignments</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">Loading users...</td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">No users found.</td>
                </tr>
              ) : (
                users.map((u) => {
                  const isSelf = String(u._id) === String(currentUser?._id);
                  const canManageTarget = isAdmin;
                  return (
                    <tr key={u._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <Avatar src={u.profilePicture} name={u.fullName} size="sm" />
                          <div>
                            <p className="font-bold text-slate-900 dark:text-white">
                              {u.fullName} {isSelf && <span className="text-xs text-emerald-600">(You)</span>}
                            </p>
                            <p className="text-xs text-slate-500">
                              {u.userId} • {u.email} • {u.phoneNumber}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                            u.role === 'Admin'
                              ? 'bg-[#F2B544]/25 text-amber-800 dark:text-[#F2B544]'
                              : 'bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-300'
                          }`}
                        >
                          <ShieldCheck className="w-3 h-3" /> {u.role}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                            u.status === 'Active'
                              ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                              : 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          {u.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-500">
                        {u.linkedPlayer && <p>Player: {u.linkedPlayer.fullName} ({u.linkedPlayer.playerId})</p>}
                        {(u.assignedTeams || []).length > 0 && (
                          <p>Teams: {u.assignedTeams.map((t) => t.name).join(', ')}</p>
                        )}
                        {!u.linkedPlayer && (u.assignedTeams || []).length === 0 && '—'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {canManageTarget ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              onClick={() => openEdit(u)}
                              className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-emerald-100 text-slate-600 dark:text-slate-300"
                              title="Edit user / role"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            {!isSelf && (
                              <>
                                <button
                                  onClick={() => handleToggleSuspend(u)}
                                  className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-amber-100 text-slate-600 dark:text-slate-300"
                                  title={u.status === 'Active' ? 'Suspend account' : 'Activate account'}
                                >
                                  {u.status === 'Active' ? (
                                    <Ban className="w-4 h-4 text-amber-600" />
                                  ) : (
                                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                  )}
                                </button>
                                <button
                                  onClick={() => setDeleteTarget(u)}
                                  className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-rose-100 text-slate-600 dark:text-slate-300 hover:text-rose-600"
                                  title="Delete user"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Protected</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit User Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingUser ? `Edit User (${editingUser.userId})` : 'Create New User'}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label-text">Full Name *</label>
              <input
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Email *</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Phone Number *</label>
              <input
                required
                value={form.phoneNumber}
                onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Role *</label>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="input-field"
              >
                {assignableRoles.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            {!editingUser ? (
              <div>
                <label className="label-text">Initial Password *</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="input-field"
                />
              </div>
            ) : (
              <div>
                <label className="label-text">Reset Password (Optional)</label>
                <input
                  type="password"
                  minLength={8}
                  value={form.newPassword}
                  onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
                  placeholder="Leave blank to keep unchanged"
                  className="input-field"
                />
              </div>
            )}
            <div>
              <label className="label-text">Account Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="input-field"
              >
                <option value="Active">Active</option>
                <option value="Suspended">Suspended</option>
              </select>
            </div>
          </div>

          {form.role === 'User' && players.length > 0 && (
            <div>
              <label className="label-text">Link Existing Cricket Player Record (Optional)</label>
              <select
                value={form.linkedPlayer}
                onChange={(e) => setForm({ ...form, linkedPlayer: e.target.value })}
                className="input-field"
              >
                <option value="">-- Not Linked --</option>
                {players.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.fullName} ({p.playerId} • {p.playingRole})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : editingUser ? 'Save Changes' : 'Create User'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete User Account"
        message={`Permanently delete user "${deleteTarget?.fullName}" (${deleteTarget?.email})? Their sessions and account access will be revoked immediately.`}
        confirmLabel="Delete User"
      />
    </div>
  );
}
