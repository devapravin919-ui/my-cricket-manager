import React, { useState } from 'react';
import { KeyRound, ShieldCheck } from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';

export default function ChangePassword() {
  const { showToast } = useToast();
  const [form, setForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmNewPassword: ''
  });
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.newPassword !== form.confirmNewPassword) {
      return showToast('New password and confirmation do not match.', 'error');
    }
    try {
      setBusy(true);
      const res = await api.post('/auth/change-password', form);
      showToast(res.data.message);
      setForm({ currentPassword: '', newPassword: '', confirmNewPassword: '' });
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-lg space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Change Password</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Update your password. Other active sessions will be signed out automatically.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="card p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-xs text-emerald-800 dark:text-emerald-200">
          <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>Use at least 8 characters including letters and numbers.</span>
        </div>

        <div>
          <label className="label-text">Current Password *</label>
          <input
            type="password"
            required
            value={form.currentPassword}
            onChange={(e) => setForm({ ...form, currentPassword: e.target.value })}
            className="input-field"
          />
        </div>

        <div>
          <label className="label-text">New Password *</label>
          <input
            type="password"
            required
            minLength={8}
            value={form.newPassword}
            onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
            className="input-field"
          />
        </div>

        <div>
          <label className="label-text">Confirm New Password *</label>
          <input
            type="password"
            required
            value={form.confirmNewPassword}
            onChange={(e) => setForm({ ...form, confirmNewPassword: e.target.value })}
            className="input-field"
          />
        </div>

        <button type="submit" disabled={busy} className="btn-primary w-full py-2.5">
          <KeyRound className="w-4 h-4" /> {busy ? 'Updating...' : 'Update Password'}
        </button>
      </form>
    </div>
  );
}
