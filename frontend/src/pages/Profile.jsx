import React, { useEffect, useState } from 'react';
import {
  Save,
  Upload,
  Mail,
  Phone,
  Shield,
  Calendar,
  Edit3,
  Eye,
  Bell,
  Award,
  UserCircle,
  Activity,
  Shirt,
  Sparkles
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { fileToCompressedDataUrl } from '../utils/imageUpload';
import Avatar from '../components/Avatar';
import PageHeader from '../components/PageHeader';
import TiltCard from '../components/TiltCard';
import AnimatedCounter from '../components/AnimatedCounter';

export default function Profile({ defaultTab = 'view' }) {
  const { isAdmin, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState(isAdmin ? defaultTab : 'view');
  const [bundle, setBundle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phoneNumber: '',
    profilePicture: '',
    coachInfo: { specialization: '', experienceYears: '', certifications: '', bio: '' },
    managerInfo: { department: '', responsibilities: '', bio: '' },
    playerDetails: {
      area: 'Local',
      age: 22,
      jerseyNumber: 1,
      playingRole: 'All-rounder',
      battingStyle: 'Right-hand',
      bowlingStyle: 'None',
      dateOfBirth: '',
      gender: '',
      notes: ''
    }
  });

  useEffect(() => {
    setTab(isAdmin ? defaultTab : 'view');
  }, [defaultTab, isAdmin]);

  const loadProfile = async () => {
    try {
      setLoading(true);
      const res = await api.get('/profile');
      setBundle(res.data);
      const u = res.data.user;
      const p = res.data.playerProfile;
      setForm({
        fullName: u.fullName || '',
        email: u.email || '',
        phoneNumber: u.phoneNumber || '',
        profilePicture: u.profilePicture || '',
        coachInfo: {
          specialization: u.coachInfo?.specialization || '',
          experienceYears: u.coachInfo?.experienceYears ?? '',
          certifications: u.coachInfo?.certifications || '',
          bio: u.coachInfo?.bio || ''
        },
        managerInfo: {
          department: u.managerInfo?.department || '',
          responsibilities: u.managerInfo?.responsibilities || '',
          bio: u.managerInfo?.bio || ''
        },
        playerDetails: {
          area: p?.area || 'Local',
          age: p?.age ?? 22,
          jerseyNumber: p?.jerseyNumber ?? 1,
          playingRole: p?.playingRole || 'All-rounder',
          battingStyle: p?.battingStyle || 'Right-hand',
          bowlingStyle: p?.bowlingStyle || 'None',
          dateOfBirth: p?.dateOfBirth ? new Date(p.dateOfBirth).toISOString().slice(0, 10) : '',
          gender: p?.gender || '',
          notes: p?.notes || ''
        }
      });
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToCompressedDataUrl(file, 260);
      setForm((prev) => ({ ...prev, profilePicture: dataUrl }));
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      await api.put('/profile', form);
      await Promise.all([loadProfile(), refreshUser()]);
      showToast('Profile updated and saved to database!');
      setTab('view');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleMarkNotificationsRead = async () => {
    try {
      await api.post('/profile/notifications/read');
      await loadProfile();
    } catch {
      // ignore
    }
  };

  if (loading || !bundle) {
    return (
      <div className="space-y-5">
        <div className="h-32 rounded-3xl bg-gradient-to-r from-[#172C24] to-[#087B50] animate-pulse opacity-80" />
        <div className="h-44 rounded-2xl glass-cricket-card animate-pulse" />
        <div className="h-64 rounded-2xl glass-cricket-card animate-pulse" />
      </div>
    );
  }

  const u = bundle.user;
  const p = bundle.playerProfile;
  const unreadCount = (bundle.notifications || []).filter((n) => !n.isRead).length;

  return (
    <div className="space-y-6 max-w-5xl">
      <PageHeader
        title="My Profile"
        subtitle="Your personal cricket card, club identity, career statistics, and saved history"
        breadcrumb="My Profile"
        badge={`${u.role} • ${isAdmin ? 'Full Access' : 'Read-Only'}`}
        icon={UserCircle}
        actions={
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTab('view')}
              className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                tab === 'view' || !isAdmin
                  ? 'bg-white text-[#172C24] shadow-md'
                  : 'bg-white/15 text-white hover:bg-white/25 border border-white/25'
              }`}
            >
              <Eye className="w-3.5 h-3.5" /> View Profile
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setTab('edit')}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                  tab === 'edit'
                    ? 'bg-[#F2B544] text-[#172C24] shadow-md'
                    : 'bg-white/15 text-white hover:bg-white/25 border border-white/25'
                }`}
              >
                <Edit3 className="w-3.5 h-3.5" /> Edit Profile
              </button>
            )}
          </div>
        }
      />

      {tab === 'view' || !isAdmin ? (
        <div className="space-y-6">
          {/* Large Player Identity Glass Card */}
          <TiltCard maxTilt={3}>
            <div className="glass-cricket-card p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center gap-6 relative overflow-hidden">
              <div className="absolute -right-12 -top-12 w-44 h-44 rounded-full bg-[#13A875]/10 blur-2xl pointer-events-none" />

              {/* Large Circular Photo with Theme Ring */}
              <div className="relative shrink-0 self-start sm:self-center">
                <div className="themed-ring-avatar p-1.5 rounded-full shadow-lg">
                  <div className="rounded-full bg-white dark:bg-[#0D1F18] p-0.5">
                    {u.profilePicture ? (
                      <img
                        src={u.profilePicture}
                        alt={u.fullName}
                        className="w-24 h-24 sm:w-28 sm:h-28 rounded-full object-cover"
                      />
                    ) : (
                      <Avatar src={u.profilePicture} name={u.fullName} size="xl" />
                    )}
                  </div>
                </div>
                {p?.jerseyNumber !== undefined && (
                  <span className="absolute -bottom-1 -right-1 px-2.5 py-0.5 rounded-full bg-[#F2B544] text-[#172C24] text-xs font-extrabold shadow-md border-2 border-white dark:border-[#0D1F18]">
                    #{p.jerseyNumber}
                  </span>
                )}
              </div>

              <div className="flex-1 space-y-2.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="themed-pill text-xs font-bold px-2.5 py-0.5 rounded-full border">
                    {u.userId}
                  </span>
                  {p?.playerId && (
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#172C24] text-white dark:bg-emerald-900">
                      Player ID: {p.playerId}
                    </span>
                  )}
                  <span
                    className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                      u.status === 'Active'
                        ? 'themed-pill'
                        : 'bg-rose-100 text-rose-700 border-rose-200'
                    }`}
                  >
                    {u.status}
                  </span>
                  {p?.playingRole && (
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#F2B544]/20 text-amber-800 dark:text-[#F2B544]">
                      {p.playingRole}
                    </span>
                  )}
                </div>

                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#172C24] dark:text-white tracking-tight">
                  {u.fullName}
                </h2>

                <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-600 dark:text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 themed-accent-text" /> {u.email}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 themed-accent-text" /> {u.phoneNumber}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 themed-accent-text" /> Joined{' '}
                    {new Date(u.createdAt).toLocaleDateString()}
                  </span>
                </div>

                <p className="text-[11px] text-slate-400">
                  Last synced to database: {new Date(u.updatedAt).toLocaleString()}
                </p>
              </div>
            </div>
          </TiltCard>

          {/* Player-specific Cricket Profile & Performance */}
          {(u.role === 'Player' || p) && (
            <div className="glass-cricket-card p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-lg text-[#172C24] dark:text-white flex items-center gap-2">
                    <Sparkles className="w-5 h-5 themed-accent-text" />
                    Cricket Profile &amp; Performance
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Live career figures computed from completed matches
                  </p>
                </div>
                {p?.stats?.manOfTheMatchCount > 0 && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold px-3 py-1.5 rounded-full bg-[#F2B544]/20 text-amber-800 dark:text-[#F2B544] border border-[#F2B544]/40">
                    <Award className="w-4 h-4" /> {p.stats.manOfTheMatchCount} Player of the Match
                  </span>
                )}
              </div>

              {!p ? (
                <div className="p-4 rounded-2xl bg-[#DFF5E9]/60 dark:bg-emerald-950/40 border border-[#13A875]/30 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs font-medium text-[#172C24] dark:text-emerald-200">
                    Your cricket player card is not set up yet. Add your playing role, jersey number, and styles.
                  </p>
                  {isAdmin && (
                    <button type="button" onClick={() => setTab('edit')} className="btn-primary text-xs py-2">
                      <Edit3 className="w-3.5 h-3.5" /> Set Up Player Card
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="themed-surface-soft p-3.5 rounded-2xl border">
                      <p className="text-slate-500 dark:text-slate-400 font-medium">Playing Role</p>
                      <p className="font-extrabold text-sm themed-accent-text mt-1">
                        {p.playingRole}
                      </p>
                    </div>
                    <div className="themed-surface-soft p-3.5 rounded-2xl border">
                      <p className="text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1">
                        <Shirt className="w-3.5 h-3.5 themed-accent-text" /> Jersey Number
                      </p>
                      <p className="font-extrabold text-sm text-[#172C24] dark:text-white mt-1">
                        #{p.jerseyNumber}
                      </p>
                    </div>
                    <div className="themed-surface-soft p-3.5 rounded-2xl border">
                      <p className="text-slate-500 dark:text-slate-400 font-medium">Batting / Bowling</p>
                      <p className="font-bold text-sm text-[#172C24] dark:text-white mt-1">
                        {p.battingStyle} / {p.bowlingStyle}
                      </p>
                    </div>
                    <div className="themed-surface-soft p-3.5 rounded-2xl border">
                      <p className="text-slate-500 dark:text-slate-400 font-medium">Area / DOB</p>
                      <p className="font-bold text-sm text-[#172C24] dark:text-white mt-1">
                        {p.area} &bull; {p.dateOfBirth ? new Date(p.dateOfBirth).toLocaleDateString() : `Age ${p.age}`}
                      </p>
                    </div>
                  </div>

                  {p.teams?.length > 0 && (
                    <div>
                      <p className="label-text">Team Associations</p>
                      <div className="flex flex-wrap gap-2">
                        {p.teams.map((t) => (
                          <span
                            key={t._id}
                            className="themed-pill inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold"
                          >
                            <Shield className="w-3.5 h-3.5" /> {t.name} ({t.teamId})
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-center">
                    <TiltCard maxTilt={5}>
                      <div className="themed-surface-soft p-3.5 rounded-2xl border">
                        <p className="text-[10px] uppercase text-slate-500 font-bold">Matches</p>
                        <p className="font-extrabold text-xl text-[#172C24] dark:text-white mt-1">
                          <AnimatedCounter value={p.stats?.batting?.totalMatches || 0} />
                        </p>
                      </div>
                    </TiltCard>
                    <TiltCard maxTilt={5}>
                      <div className="themed-surface-highlight p-3.5 rounded-2xl border">
                        <p className="text-[10px] uppercase themed-accent-text font-bold">Runs</p>
                        <p className="font-extrabold text-xl themed-accent-text mt-1">
                          <AnimatedCounter value={p.stats?.batting?.totalRuns || 0} />
                        </p>
                      </div>
                    </TiltCard>
                    <TiltCard maxTilt={5}>
                      <div className="themed-surface-soft p-3.5 rounded-2xl border">
                        <p className="text-[10px] uppercase text-slate-500 font-bold">High Score</p>
                        <p className="font-extrabold text-xl text-[#172C24] dark:text-white mt-1">
                          {p.stats?.batting?.highestScoreDisplay || '0'}
                        </p>
                      </div>
                    </TiltCard>
                    <TiltCard maxTilt={5}>
                      <div className="themed-surface-soft p-3.5 rounded-2xl border">
                        <p className="text-[10px] uppercase text-slate-500 font-bold">Avg / SR</p>
                        <p className="font-extrabold text-base text-[#172C24] dark:text-white mt-1.5">
                          {p.stats?.batting?.battingAverage || 0} / {p.stats?.batting?.strikeRate || 0}
                        </p>
                      </div>
                    </TiltCard>
                    <TiltCard maxTilt={5}>
                      <div className="themed-surface-highlight p-3.5 rounded-2xl border">
                        <p className="text-[10px] uppercase themed-accent-text font-bold">Wickets</p>
                        <p className="font-extrabold text-xl themed-accent-text mt-1">
                          <AnimatedCounter value={p.stats?.bowling?.totalWickets || 0} />
                        </p>
                      </div>
                    </TiltCard>
                    <TiltCard maxTilt={5}>
                      <div className="themed-surface-soft p-3.5 rounded-2xl border">
                        <p className="text-[10px] uppercase text-slate-500 font-bold">Econ / Best</p>
                        <p className="font-extrabold text-base text-[#172C24] dark:text-white mt-1.5">
                          {p.stats?.bowling?.economyRate || 0} / {p.stats?.bowling?.bestBowlingFigures || '-'}
                        </p>
                      </div>
                    </TiltCard>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Coach / Manager Role Info */}
          {(u.role === 'Coach' || u.role === 'Team Manager') && (
            <div className="glass-cricket-card p-6 space-y-4">
              <h3 className="font-bold text-lg text-[#172C24] dark:text-white">
                {u.role === 'Coach' ? 'Coaching Profile & Assigned Teams' : 'Team Manager Profile & Assigned Teams'}
              </h3>
              <div className="flex flex-wrap gap-2">
                {(u.assignedTeams || []).length === 0 ? (
                  <p className="text-xs text-slate-500">No teams assigned yet. Ask an Admin to assign your teams.</p>
                ) : (
                  u.assignedTeams.map((t) => (
                    <span
                      key={t._id}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#DFF5E9] dark:bg-emerald-950/50 text-xs font-bold text-[#087B50] dark:text-[#13A875]"
                    >
                      <Shield className="w-3.5 h-3.5" /> {t.name} &bull; {t.location}
                    </span>
                  ))
                )}
              </div>
              {u.role === 'Coach' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-3.5 rounded-xl bg-[#F5FAF7] dark:bg-emerald-950/40">
                    <p className="text-slate-400">Specialization</p>
                    <p className="font-bold mt-0.5">{u.coachInfo?.specialization || 'Not specified'}</p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#F5FAF7] dark:bg-emerald-950/40">
                    <p className="text-slate-400">Experience</p>
                    <p className="font-bold mt-0.5">
                      {u.coachInfo?.experienceYears ? `${u.coachInfo.experienceYears} yrs` : 'Not specified'}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#F5FAF7] dark:bg-emerald-950/40">
                    <p className="text-slate-400">Certifications</p>
                    <p className="font-bold mt-0.5">{u.coachInfo?.certifications || 'None listed'}</p>
                  </div>
                </div>
              )}
              {u.role === 'Team Manager' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-xl bg-[#F5FAF7] dark:bg-emerald-950/40">
                    <p className="text-slate-400">Department / Division</p>
                    <p className="font-bold mt-0.5">{u.managerInfo?.department || 'Not specified'}</p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#F5FAF7] dark:bg-emerald-950/40">
                    <p className="text-slate-400">Responsibilities</p>
                    <p className="font-bold mt-0.5">{u.managerInfo?.responsibilities || 'Not specified'}</p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Saved Change History Timeline & Notifications */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="glass-cricket-card p-6 space-y-4">
              <h3 className="font-bold text-lg text-[#172C24] dark:text-white flex items-center gap-2">
                <Activity className="w-5 h-5 themed-accent-text" /> Saved Change History
              </h3>
              {(bundle.recentActivity || []).length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">No changes recorded yet.</p>
              ) : (
                <div className="themed-timeline-line relative pl-4 space-y-3 max-h-72 overflow-y-auto pr-1 before:content-[''] before:absolute before:left-[15px] before:top-2 before:bottom-2 before:w-0.5">
                  {bundle.recentActivity.map((a) => (
                    <div key={a._id} className="relative pl-5">
                      <span className="themed-timeline-dot absolute -left-[9px] top-2 w-4 h-4 rounded-full ring-4 ring-white dark:ring-[#0D1F18]" />
                      <div className="themed-surface-soft p-3 rounded-xl border text-xs space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#172C24] dark:text-white">{a.summary}</span>
                          <span className="text-[10px] text-slate-400 shrink-0">
                            {new Date(a.createdAt).toLocaleString()}
                          </span>
                        </div>
                        {a.details && (
                          <p className="text-[11px] themed-accent-text">{a.details}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="glass-cricket-card p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-lg text-[#172C24] dark:text-white flex items-center gap-2">
                  <Bell className="w-5 h-5 themed-accent-text" /> Notifications{' '}
                  {unreadCount > 0 && `(${unreadCount} unread)`}
                </h3>
                {unreadCount > 0 && isAdmin && (
                  <button
                    onClick={handleMarkNotificationsRead}
                    className="text-xs font-bold themed-accent-text hover:underline"
                  >
                    Mark all read
                  </button>
                )}
              </div>
              {(bundle.notifications || []).length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">No notifications yet.</p>
              ) : (
                <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                  {bundle.notifications.slice(0, 8).map((n) => (
                    <div
                      key={n._id}
                      className={`p-3.5 rounded-xl border text-xs ${
                        n.isRead
                          ? 'themed-surface-soft text-slate-500'
                          : 'themed-surface-highlight'
                      }`}
                    >
                      <p className="font-bold text-[#172C24] dark:text-white">{n.title}</p>
                      <p className="mt-0.5 text-slate-600 dark:text-slate-300">{n.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSave} className="glass-cricket-card p-6 sm:p-7 space-y-5">
          <div className="flex items-center gap-4">
            <Avatar src={form.profilePicture} name={form.fullName} size="xl" />
            <label className="btn-secondary text-xs cursor-pointer">
              <Upload className="w-3.5 h-3.5" /> Change Photo
              <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
            </label>
          </div>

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
              <label className="label-text">Email Address *</label>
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
              <label className="label-text">Account Role (Managed by Admin)</label>
              <input disabled value={u.role} className="input-field opacity-60 cursor-not-allowed" />
            </div>
          </div>

          {(u.role === 'Player' || bundle.playerProfile) && (
            <div className="pt-4 border-t border-[#E9EFEC] dark:border-emerald-900/40 space-y-4">
              <h3 className="font-bold text-sm text-[#172C24] dark:text-white">Cricket Details</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="label-text">Area / Location</label>
                  <input
                    value={form.playerDetails.area}
                    onChange={(e) =>
                      setForm({ ...form, playerDetails: { ...form.playerDetails, area: e.target.value } })
                    }
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">Age</label>
                  <input
                    type="number"
                    min={5}
                    max={90}
                    value={form.playerDetails.age}
                    onChange={(e) =>
                      setForm({ ...form, playerDetails: { ...form.playerDetails, age: Number(e.target.value) } })
                    }
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">Jersey Number</label>
                  <input
                    type="number"
                    min={0}
                    max={999}
                    value={form.playerDetails.jerseyNumber}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        playerDetails: { ...form.playerDetails, jerseyNumber: Number(e.target.value) }
                      })
                    }
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">Date of Birth</label>
                  <input
                    type="date"
                    value={form.playerDetails.dateOfBirth}
                    onChange={(e) =>
                      setForm({ ...form, playerDetails: { ...form.playerDetails, dateOfBirth: e.target.value } })
                    }
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">Gender</label>
                  <select
                    value={form.playerDetails.gender}
                    onChange={(e) =>
                      setForm({ ...form, playerDetails: { ...form.playerDetails, gender: e.target.value } })
                    }
                    className="input-field"
                  >
                    <option value="">Prefer not to say</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="label-text">Playing Role</label>
                  <select
                    value={form.playerDetails.playingRole}
                    onChange={(e) =>
                      setForm({ ...form, playerDetails: { ...form.playerDetails, playingRole: e.target.value } })
                    }
                    className="input-field"
                  >
                    <option value="Batsman">Batsman</option>
                    <option value="Bowler">Bowler</option>
                    <option value="All-rounder">All-rounder</option>
                    <option value="Wicketkeeper">Wicketkeeper</option>
                  </select>
                </div>
                <div>
                  <label className="label-text">Batting Style</label>
                  <select
                    value={form.playerDetails.battingStyle}
                    onChange={(e) =>
                      setForm({ ...form, playerDetails: { ...form.playerDetails, battingStyle: e.target.value } })
                    }
                    className="input-field"
                  >
                    <option value="Right-hand">Right-hand</option>
                    <option value="Left-hand">Left-hand</option>
                  </select>
                </div>
                <div>
                  <label className="label-text">Bowling Style</label>
                  <select
                    value={form.playerDetails.bowlingStyle}
                    onChange={(e) =>
                      setForm({ ...form, playerDetails: { ...form.playerDetails, bowlingStyle: e.target.value } })
                    }
                    className="input-field"
                  >
                    <option value="None">None</option>
                    <option value="Fast">Fast</option>
                    <option value="Medium">Medium</option>
                    <option value="Spin">Spin</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="label-text">Bio / Notes</label>
                <textarea
                  rows={2}
                  value={form.playerDetails.notes}
                  onChange={(e) =>
                    setForm({ ...form, playerDetails: { ...form.playerDetails, notes: e.target.value } })
                  }
                  className="input-field"
                />
              </div>
            </div>
          )}

          {u.role === 'Coach' && (
            <div className="pt-4 border-t border-[#E9EFEC] dark:border-emerald-900/40 space-y-4">
              <h3 className="font-bold text-sm">Coaching Details</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="label-text">Specialization</label>
                  <input
                    value={form.coachInfo.specialization}
                    onChange={(e) =>
                      setForm({ ...form, coachInfo: { ...form.coachInfo, specialization: e.target.value } })
                    }
                    placeholder="e.g. Batting & Fielding"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">Experience (Years)</label>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={form.coachInfo.experienceYears}
                    onChange={(e) =>
                      setForm({ ...form, coachInfo: { ...form.coachInfo, experienceYears: e.target.value } })
                    }
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">Certifications</label>
                  <input
                    value={form.coachInfo.certifications}
                    onChange={(e) =>
                      setForm({ ...form, coachInfo: { ...form.coachInfo, certifications: e.target.value } })
                    }
                    className="input-field"
                  />
                </div>
              </div>
            </div>
          )}

          {u.role === 'Team Manager' && (
            <div className="pt-4 border-t border-[#E9EFEC] dark:border-emerald-900/40 space-y-4">
              <h3 className="font-bold text-sm">Manager Details</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="label-text">Department / Wing</label>
                  <input
                    value={form.managerInfo.department}
                    onChange={(e) =>
                      setForm({ ...form, managerInfo: { ...form.managerInfo, department: e.target.value } })
                    }
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">Responsibilities</label>
                  <input
                    value={form.managerInfo.responsibilities}
                    onChange={(e) =>
                      setForm({ ...form, managerInfo: { ...form.managerInfo, responsibilities: e.target.value } })
                    }
                    className="input-field"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2.5">
            <button type="button" onClick={() => setTab('view')} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-glow-emerald">
              <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
