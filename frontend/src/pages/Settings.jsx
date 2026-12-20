import React, { useEffect, useState } from 'react';
import { Save, Sun, Moon, Flame, Sparkles, RefreshCw, ShieldCheck } from 'lucide-react';
import api from '../services/api';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/Modal';

export default function Settings() {
  const { theme, setTheme } = useTheme();
  const { showToast } = useToast();
  const { hasRole } = useAuth();
  const isSuperAdmin = hasRole('Admin');

  const [form, setForm] = useState({
    clubName: 'My Cricket Manager',
    defaultOvers: 10,
    defaultPlayersPerTeam: 11,
    defaultBallsPerOver: 6,
    wideRuns: 1,
    noBallRuns: 1,
    freeHitOnNoBall: true,
    allowLastManBatting: false
  });
  const [saving, setSaving] = useState(false);

  const [confirmReset, setConfirmReset] = useState(false);
  const [resetText, setResetText] = useState('');
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    api
      .get('/settings')
      .then((res) => {
        if (res.data) {
          setForm((prev) => ({ ...prev, ...res.data }));
        }
      })
      .catch(() => {});
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      await api.put('/settings', { ...form, theme: theme === 'dark' ? 'dark' : 'light' });
      showToast('Settings saved successfully');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSeed = async (force = false) => {
    try {
      setSeeding(true);
      const res = await api.post('/seed', { force });
      showToast(res.data.message, res.data.seeded ? 'success' : 'info');
      setConfirmReset(false);
      setResetText('');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Application Settings</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Customize theme, default match rules, and database seeding.
        </p>
      </div>

      {!isSuperAdmin && (
        <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs font-semibold text-amber-800 dark:text-amber-200 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          Only a Super Admin can modify application-wide settings or reset the database.
        </div>
      )}

      {/* Appearance */}
      <div className="card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-bold text-slate-900 dark:text-white">Appearance Theme</h2>
          <p className="text-xs text-slate-500">
            Choose Light, Dark, Sunset Orange, or Royal Purple (saved in browser)
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'light', label: 'Light', icon: Sun, activeCls: 'bg-[#087B50] text-white' },
            { id: 'dark', label: 'Dark', icon: Moon, activeCls: 'bg-slate-900 text-white' },
            { id: 'sunset', label: 'Sunset Orange', icon: Flame, activeCls: 'bg-gradient-to-r from-[#EA580C] to-[#F59E0B] text-white' },
            { id: 'purple', label: 'Royal Purple', icon: Sparkles, activeCls: 'bg-gradient-to-r from-[#6D28D9] to-[#8B5CF6] text-white' }
          ].map(({ id, label, icon: Icon, activeCls }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTheme(id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                theme === id
                  ? activeCls
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Icon className="w-4 h-4" /> {label}
            </button>
          ))}
        </div>
      </div>

      {/* Default Match Rules */}
      <form onSubmit={handleSave} className="card p-5 space-y-4">
        <h2 className="font-bold text-slate-900 dark:text-white">Default Match Rules</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="label-text">Club / Ground Group Name</label>
            <input
              disabled={!isSuperAdmin}
              value={form.clubName}
              onChange={(e) => setForm({ ...form, clubName: e.target.value })}
              className="input-field disabled:opacity-60"
            />
          </div>
          <div>
            <label className="label-text">Default Players Per Team</label>
            <input
              type="number"
              disabled={!isSuperAdmin}
              min={2}
              max={15}
              value={form.defaultPlayersPerTeam}
              onChange={(e) => setForm({ ...form, defaultPlayersPerTeam: Number(e.target.value) })}
              className="input-field disabled:opacity-60"
            />
          </div>
          <div>
            <label className="label-text">Default Balls Per Over</label>
            <input
              type="number"
              disabled={!isSuperAdmin}
              min={4}
              max={8}
              value={form.defaultBallsPerOver}
              onChange={(e) => setForm({ ...form, defaultBallsPerOver: Number(e.target.value) })}
              className="input-field disabled:opacity-60"
            />
          </div>
          <div>
            <label className="label-text">Default Wide Runs</label>
            <input
              type="number"
              disabled={!isSuperAdmin}
              min={0}
              max={4}
              value={form.wideRuns}
              onChange={(e) => setForm({ ...form, wideRuns: Number(e.target.value) })}
              className="input-field disabled:opacity-60"
            />
          </div>
          <div>
            <label className="label-text">Default No-Ball Runs</label>
            <input
              type="number"
              disabled={!isSuperAdmin}
              min={0}
              max={4}
              value={form.noBallRuns}
              onChange={(e) => setForm({ ...form, noBallRuns: Number(e.target.value) })}
              className="input-field disabled:opacity-60"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-6 pt-2">
          <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
            <input
              type="checkbox"
              disabled={!isSuperAdmin}
              checked={form.freeHitOnNoBall}
              onChange={(e) => setForm({ ...form, freeHitOnNoBall: e.target.checked })}
            />
            Free Hit on No-Ball
          </label>
          <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
            <input
              type="checkbox"
              disabled={!isSuperAdmin}
              checked={form.allowLastManBatting}
              onChange={(e) => setForm({ ...form, allowLastManBatting: e.target.checked })}
            />
            Allow Last-Man Batting
          </label>
        </div>

        {isSuperAdmin && (
          <div className="flex justify-end pt-2">
            <button type="submit" disabled={saving} className="btn-primary">
              <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        )}
      </form>

      {/* Sample Data Management (Super Admin only) */}
      {isSuperAdmin && (
        <div className="card p-5 space-y-3">
          <h2 className="font-bold text-slate-900 dark:text-white">Database Sample Data</h2>
          <p className="text-xs text-slate-500">
            Populate sample cricket data when empty, or explicitly reset cricket collections (keeps user accounts intact? Note: reset clears players, teams, and matches).
          </p>
          <div className="flex flex-wrap gap-3">
            <button onClick={() => handleSeed(false)} disabled={seeding} className="btn-secondary text-xs">
              <Sparkles className="w-4 h-4 text-amber-500" /> Load Sample Data (If Empty)
            </button>
            <button
              onClick={() => {
                setResetText('');
                setConfirmReset(true);
              }}
              disabled={seeding}
              className="btn-danger text-xs"
            >
              <RefreshCw className="w-4 h-4" /> Reset Cricket Data
            </button>
          </div>
        </div>
      )}

      <Modal
        isOpen={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Confirm Cricket Database Reset"
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            This will permanently erase all players, teams, matches, and ball-by-ball records and replace them with sample data.
            Type <strong>RESET</strong> below to confirm:
          </p>
          <input
            value={resetText}
            onChange={(e) => setResetText(e.target.value)}
            placeholder="Type RESET"
            className="input-field"
          />
          <div className="flex justify-end gap-2">
            <button onClick={() => setConfirmReset(false)} className="btn-secondary">
              Cancel
            </button>
            <button
              onClick={() => handleSeed(true)}
              disabled={seeding || resetText !== 'RESET'}
              className="btn-danger"
            >
              {seeding ? 'Resetting...' : 'Erase & Re-Seed'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
