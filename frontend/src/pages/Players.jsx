import React, { useEffect, useMemo, useState } from 'react';
import {
  UserPlus,
  Search,
  Edit3,
  Trash2,
  MapPin,
  Phone,
  Upload,
  Eye,
  Award,
  Users,
  Shield,
  Flame,
  Target
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { fileToCompressedDataUrl } from '../utils/imageUpload';
import Avatar from '../components/Avatar';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import PageHeader from '../components/PageHeader';
import TiltCard from '../components/TiltCard';
import AnimatedCounter from '../components/AnimatedCounter';
import { StumpsIcon } from '../components/CricketGroundIllustration';

const ROLES = ['All', 'Batsman', 'Bowler', 'All-rounder', 'Wicketkeeper'];
const EMPTY_FORM = {
  fullName: '',
  profilePhoto: '',
  age: 22,
  mobileNumber: '',
  area: '',
  playingRole: 'Batsman',
  battingStyle: 'Right-hand',
  bowlingStyle: 'None',
  jerseyNumber: 1,
  notes: ''
};

export default function Players() {
  const [players, setPlayers] = useState([]);
  const [allPlayersSnapshot, setAllPlayersSnapshot] = useState([]);
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [teamFilter, setTeamFilter] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingPlayer, setEditingPlayer] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [profileOpen, setProfileOpen] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const { isAdmin } = useAuth();
  const { showToast } = useToast();
  const canCreatePlayer = isAdmin;
  const canDeletePlayer = isAdmin;
  const canEditPlayer = isAdmin;

  const fetchReferenceData = async () => {
    try {
      const [allRes, tRes] = await Promise.all([api.get('/players'), api.get('/teams')]);
      setAllPlayersSnapshot(allRes.data || []);
      setTeams(tRes.data || []);
    } catch {
      // ignore background reference error
    }
  };

  const fetchPlayers = async () => {
    try {
      setLoading(true);
      const res = await api.get('/players', {
        params: { search, role: roleFilter }
      });
      setPlayers(res.data || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReferenceData();
  }, []);

  useEffect(() => {
    const timer = setTimeout(fetchPlayers, 200);
    return () => clearTimeout(timer);
  }, [search, roleFilter]);

  // Map playerId -> list of teams they belong to
  const playerTeamsMap = useMemo(() => {
    const map = new Map();
    for (const t of teams) {
      for (const pl of t.players || []) {
        const pid = String(pl._id || pl);
        if (!map.has(pid)) map.set(pid, []);
        map.get(pid).push(t);
      }
    }
    return map;
  }, [teams]);

  const displayedPlayers = useMemo(() => {
    if (!teamFilter) return players;
    return players.filter((p) =>
      (playerTeamsMap.get(String(p._id)) || []).some((t) => String(t._id) === String(teamFilter))
    );
  }, [players, teamFilter, playerTeamsMap]);

  const roleCounts = useMemo(() => {
    const counts = {
      total: allPlayersSnapshot.length,
      Batsman: 0,
      Bowler: 0,
      'All-rounder': 0,
      Wicketkeeper: 0
    };
    for (const pl of allPlayersSnapshot) {
      if (counts[pl.playingRole] !== undefined) counts[pl.playingRole] += 1;
    }
    return counts;
  }, [allPlayersSnapshot]);

  const openCreate = () => {
    setEditingPlayer(null);
    setForm(EMPTY_FORM);
    setFormOpen(true);
  };

  const openEdit = (player) => {
    setEditingPlayer(player);
    setForm({
      fullName: player.fullName || '',
      profilePhoto: player.profilePhoto || '',
      age: player.age || 22,
      mobileNumber: player.mobileNumber || '',
      area: player.area || '',
      playingRole: player.playingRole || 'Batsman',
      battingStyle: player.battingStyle || 'Right-hand',
      bowlingStyle: player.bowlingStyle || 'None',
      jerseyNumber: player.jerseyNumber ?? 1,
      notes: player.notes || ''
    });
    setFormOpen(true);
  };

  const openProfile = async (playerId) => {
    try {
      setProfileOpen(true);
      setProfileLoading(true);
      const res = await api.get(`/players/${playerId}`);
      setSelectedProfile(res.data);
    } catch (err) {
      showToast(err.message, 'error');
      setProfileOpen(false);
    } finally {
      setProfileLoading(false);
    }
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToCompressedDataUrl(file, 260);
      setForm((prev) => ({ ...prev, profilePhoto: dataUrl }));
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      if (editingPlayer) {
        await api.put(`/players/${editingPlayer._id}`, form);
        showToast('Player updated successfully');
      } else {
        await api.post('/players', form);
        showToast('Player registered successfully');
      }
      setFormOpen(false);
      await Promise.all([fetchPlayers(), fetchReferenceData()]);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      await api.delete(`/players/${deleteTarget._id}`);
      showToast(`${deleteTarget.fullName} deleted`);
      setDeleteTarget(null);
      await Promise.all([fetchPlayers(), fetchReferenceData()]);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setDeleting(false);
    }
  };

  const summaryCards = [
    {
      label: 'Total Players',
      value: roleCounts.total,
      icon: Users,
      badgeCls: 'from-[#087B50] to-[#13A875]',
      roleKey: 'All'
    },
    {
      label: 'Batsmen',
      value: roleCounts.Batsman,
      icon: Flame,
      badgeCls: 'from-amber-500 to-orange-500',
      roleKey: 'Batsman'
    },
    {
      label: 'Bowlers',
      value: roleCounts.Bowler,
      icon: StumpsIcon,
      badgeCls: 'from-emerald-600 to-teal-600',
      roleKey: 'Bowler'
    },
    {
      label: 'All-rounders',
      value: roleCounts['All-rounder'],
      icon: Target,
      badgeCls: 'from-[#087B50] to-emerald-400',
      roleKey: 'All-rounder'
    },
    {
      label: 'Wicketkeepers',
      value: roleCounts.Wicketkeeper,
      icon: Shield,
      badgeCls: 'from-sky-600 to-teal-500',
      roleKey: 'Wicketkeeper'
    }
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Player Directory"
        subtitle="Register local players once and reuse them across neighbourhood teams and matches"
        breadcrumb="Players"
        badge={`${roleCounts.total} Registered`}
        icon={Users}
        actions={
          canCreatePlayer && (
            <button onClick={openCreate} className="btn-gold shrink-0 text-xs sm:text-sm">
              <UserPlus className="w-4 h-4" /> Add New Player
            </button>
          )
        }
      />

      {/* 5 Floating Role Count Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {summaryCards.map((c) => {
          const Icon = c.icon;
          const active = roleFilter === c.roleKey;
          return (
            <TiltCard key={c.label} maxTilt={5}>
                <button
                type="button"
                onClick={() => setRoleFilter(c.roleKey)}
                className={`w-full text-left glass-cricket-card p-4 flex items-center justify-between gap-3 transition-all ${
                  active
                    ? 'themed-focus-ring'
                    : ''
                }`}
              >
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {c.label}
                  </p>
                  <p className="text-2xl font-extrabold text-[#172C24] dark:text-white mt-1">
                    <AnimatedCounter value={c.value} />
                  </p>
                </div>
                <div className="themed-icon-badge w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
              </button>
            </TiltCard>
          );
        })}
      </div>

      {/* Search, Role Filter & Team Filter */}
      <div className="glass-cricket-card p-4 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="flex flex-col sm:flex-row gap-3 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 themed-accent-text absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, player ID, or area..."
              className="input-field pl-10"
            />
          </div>
          <select
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value)}
            className="input-field sm:w-52 text-sm font-medium"
          >
            <option value="">All Teams</option>
            {teams.map((t) => (
              <option key={t._id} value={t._id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {ROLES.map((role) => (
            <button
              key={role}
              onClick={() => setRoleFilter(role)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                roleFilter === role
                  ? 'themed-tab-active'
                  : 'themed-surface-soft border text-[#172C24] dark:text-slate-300'
              }`}
            >
              {role}
            </button>
          ))}
        </div>
      </div>

      {/* Player Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-56 rounded-2xl glass-cricket-card animate-pulse" />
          ))}
        </div>
      ) : displayedPlayers.length === 0 ? (
        <div className="glass-cricket-card p-12 text-center space-y-3">
          <Users className="w-10 h-10 mx-auto text-[#087B50]/60" />
          <p className="text-slate-500 dark:text-slate-400 text-sm">
            No players found matching your search or filter.
          </p>
          {canCreatePlayer && (
            <button onClick={openCreate} className="btn-glow-emerald mt-2">
              <UserPlus className="w-4 h-4" /> Add First Player
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {displayedPlayers.map((p) => {
            const bat = p.stats?.batting;
            const bowl = p.stats?.bowling;
            const plTeams = playerTeamsMap.get(String(p._id)) || [];

            return (
              <TiltCard key={p._id} maxTilt={4}>
                <div className="glass-cricket-card p-5 h-full flex flex-col justify-between hover:border-[#13A875] transition-colors">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="relative shrink-0">
                          <div className="themed-ring-avatar p-0.5 rounded-full">
                            <Avatar src={p.profilePhoto} name={p.fullName} size="lg" />
                          </div>
                          <span className="absolute -bottom-1 -right-1 px-1.5 py-0.5 rounded-full bg-[#F2B544] text-[#172C24] text-[10px] font-extrabold border border-white dark:border-[#0D1F18]">
                            #{p.jerseyNumber}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <span className="themed-pill text-[10px] font-bold px-2 py-0.5 rounded-full border">
                            {p.playerId}
                          </span>
                          <h3 className="font-extrabold text-base text-[#172C24] dark:text-white truncate mt-1">
                            {p.fullName}
                          </h3>
                          <p className="text-xs font-bold themed-accent-text">
                            {p.playingRole}
                          </p>
                        </div>
                      </div>
                    </div>

                    {plTeams.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {plTeams.slice(0, 2).map((t) => (
                          <span
                            key={t._id}
                            className="themed-surface-soft inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-semibold text-[#172C24] dark:text-emerald-200"
                          >
                            <Shield className="w-3 h-3 themed-accent-text" /> {t.name}
                          </span>
                        ))}
                        {plTeams.length > 2 && (
                          <span className="text-[11px] text-slate-400 font-semibold">
                            +{plTeams.length - 2} more
                          </span>
                        )}
                      </div>
                    )}

                    <div className="mt-3.5 grid grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-300">
                      <span className="flex items-center gap-1.5 truncate">
                        <MapPin className="w-3.5 h-3.5 themed-accent-text shrink-0" /> {p.area}
                      </span>
                      <span>
                        Age: <strong className="text-[#172C24] dark:text-white">{p.age}</strong>
                      </span>
                      <span>
                        Bat: <strong className="text-[#172C24] dark:text-white">{p.battingStyle}</strong>
                      </span>
                      <span>
                        Bowl: <strong className="text-[#172C24] dark:text-white">{p.bowlingStyle}</strong>
                      </span>
                    </div>

                    {/* Quick career snapshot */}
                    <div className="mt-4 pt-3 border-t border-slate-200/60 dark:border-emerald-900/40 grid grid-cols-3 gap-2 text-center">
                      <div className="themed-surface-soft border rounded-xl py-2 px-2">
                        <p className="text-[10px] uppercase font-bold text-slate-400">Matches</p>
                        <p className="font-extrabold text-sm text-[#172C24] dark:text-white">
                          {bat?.totalMatches || 0}
                        </p>
                      </div>
                      <div className="themed-surface-highlight border rounded-xl py-2 px-2">
                        <p className="text-[10px] uppercase themed-accent-text font-bold">Runs</p>
                        <p className="font-extrabold text-sm themed-accent-text">
                          {bat?.totalRuns || 0}
                        </p>
                      </div>
                      <div className="themed-surface-soft border rounded-xl py-2 px-2">
                        <p className="text-[10px] uppercase font-bold text-slate-400">Wickets</p>
                        <p className="font-extrabold text-sm themed-accent-text">
                          {bowl?.totalWickets || 0}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center gap-2">
                    <button onClick={() => openProfile(p._id)} className="btn-secondary flex-1 py-2 text-xs">
                      <Eye className="w-3.5 h-3.5" /> View Profile
                    </button>
                    {canEditPlayer && (
                      <button
                        onClick={() => openEdit(p)}
                        className="themed-surface-soft border p-2 rounded-xl themed-accent-text transition-colors"
                        title="Edit player"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                    )}
                    {canDeletePlayer && (
                      <button
                        onClick={() => setDeleteTarget(p)}
                        className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-rose-600 dark:text-rose-400 transition-colors"
                        title="Delete player"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </TiltCard>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingPlayer ? `Edit Player (${editingPlayer.playerId})` : 'Register New Player'}
        subtitle="Player ID is automatically generated upon registration."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-center gap-4">
            <Avatar src={form.profilePhoto} name={form.fullName || 'P'} size="xl" />
            <div className="space-y-1.5">
              <label className="btn-secondary text-xs cursor-pointer">
                <Upload className="w-3.5 h-3.5" /> Upload Photo
                <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
              </label>
              {form.profilePhoto && (
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, profilePhoto: '' }))}
                  className="block text-xs text-rose-600 hover:underline"
                >
                  Remove photo
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label-text">Full Name *</label>
              <input
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="e.g. Aarav Sharma"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Area / Location *</label>
              <input
                required
                value={form.area}
                onChange={(e) => setForm({ ...form, area: e.target.value })}
                placeholder="e.g. Green Park"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Age *</label>
              <input
                type="number"
                required
                min={5}
                max={90}
                value={form.age}
                onChange={(e) => setForm({ ...form, age: Number(e.target.value) })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Jersey Number *</label>
              <input
                type="number"
                required
                min={0}
                max={999}
                value={form.jerseyNumber}
                onChange={(e) => setForm({ ...form, jerseyNumber: Number(e.target.value) })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Mobile Number (Optional)</label>
              <input
                value={form.mobileNumber}
                onChange={(e) => setForm({ ...form, mobileNumber: e.target.value })}
                placeholder="Optional contact number"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Playing Role *</label>
              <select
                value={form.playingRole}
                onChange={(e) => setForm({ ...form, playingRole: e.target.value })}
                className="input-field"
              >
                <option value="Batsman">Batsman</option>
                <option value="Bowler">Bowler</option>
                <option value="All-rounder">All-rounder</option>
                <option value="Wicketkeeper">Wicketkeeper</option>
              </select>
            </div>
            <div>
              <label className="label-text">Batting Style *</label>
              <select
                value={form.battingStyle}
                onChange={(e) => setForm({ ...form, battingStyle: e.target.value })}
                className="input-field"
              >
                <option value="Right-hand">Right-hand</option>
                <option value="Left-hand">Left-hand</option>
              </select>
            </div>
            <div>
              <label className="label-text">Bowling Style *</label>
              <select
                value={form.bowlingStyle}
                onChange={(e) => setForm({ ...form, bowlingStyle: e.target.value })}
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
            <label className="label-text">Additional Notes</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Playing strengths, availability, etc."
              className="input-field"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-glow-emerald">
              {saving ? 'Saving...' : editingPlayer ? 'Update Player' : 'Register Player'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Player Profile Modal */}
      <Modal
        isOpen={profileOpen}
        onClose={() => setProfileOpen(false)}
        title="Player Profile & Statistics"
        maxWidth="max-w-3xl"
      >
        {profileLoading || !selectedProfile ? (
          <div className="py-12 text-center text-sm text-slate-500">Loading player profile...</div>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-4 border-b border-[#E9EFEC] dark:border-emerald-900/40">
              <Avatar src={selectedProfile.profilePhoto} name={selectedProfile.fullName} size="xl" />
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#DFF5E9] dark:bg-emerald-950 text-[#087B50] dark:text-[#13A875]">
                    {selectedProfile.playerId}
                  </span>
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#F2B544]/20 text-amber-800 dark:text-[#F2B544]">
                    Jersey #{selectedProfile.jerseyNumber}
                  </span>
                  {selectedProfile.stats?.manOfTheMatchCount > 0 && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                      <Award className="w-3.5 h-3.5" /> {selectedProfile.stats.manOfTheMatchCount} POTM
                    </span>
                  )}
                </div>
                <h2 className="text-xl font-extrabold text-[#172C24] dark:text-white mt-1">
                  {selectedProfile.fullName}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  {selectedProfile.playingRole} &bull; {selectedProfile.battingStyle} bat &bull;{' '}
                  {selectedProfile.bowlingStyle} bowl
                </p>
                <div className="flex flex-wrap gap-4 mt-2 text-xs text-slate-500">
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" /> {selectedProfile.area}
                  </span>
                  <span>Age: {selectedProfile.age}</span>
                  {selectedProfile.mobileNumber && (
                    <span className="flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5" /> {selectedProfile.mobileNumber}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {selectedProfile.teams?.length > 0 && (
              <div>
                <h4 className="label-text">Teams</h4>
                <div className="flex flex-wrap gap-2">
                  {selectedProfile.teams.map((t) => (
                    <span
                      key={t._id}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#F5FAF7] dark:bg-emerald-950/50 text-xs font-semibold"
                    >
                      <Avatar src={t.logo} name={t.name} size="xs" square /> {t.name}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Batting Stats */}
            <div>
              <h4 className="label-text">Career Batting</h4>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 text-center">
                {[
                  ['Mat', selectedProfile.stats?.batting?.totalMatches || 0],
                  ['Inn', selectedProfile.stats?.batting?.totalInnings || 0],
                  ['Runs', selectedProfile.stats?.batting?.totalRuns || 0],
                  ['HS', selectedProfile.stats?.batting?.highestScoreDisplay || '0'],
                  ['Avg', selectedProfile.stats?.batting?.battingAverage || 0],
                  ['SR', selectedProfile.stats?.batting?.strikeRate || 0],
                  ['4s', selectedProfile.stats?.batting?.totalFours || 0],
                  ['6s', selectedProfile.stats?.batting?.totalSixes || 0],
                  ['50s', selectedProfile.stats?.batting?.halfCenturies || 0],
                  ['100s', selectedProfile.stats?.batting?.centuries || 0],
                  ['NO', selectedProfile.stats?.batting?.notOuts || 0]
                ].map(([k, v]) => (
                  <div key={k} className="p-2.5 rounded-xl bg-[#F5FAF7] dark:bg-emerald-950/40">
                    <p className="text-[11px] text-slate-500">{k}</p>
                    <p className="font-extrabold text-sm text-[#172C24] dark:text-white">{v}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Bowling Stats */}
            <div>
              <h4 className="label-text">Career Bowling</h4>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 text-center">
                {[
                  ['Overs', selectedProfile.stats?.bowling?.totalOvers || '0.0'],
                  ['Wkts', selectedProfile.stats?.bowling?.totalWickets || 0],
                  ['Runs', selectedProfile.stats?.bowling?.totalRunsConceded || 0],
                  ['Best', selectedProfile.stats?.bowling?.bestBowlingFigures || '-'],
                  ['Avg', selectedProfile.stats?.bowling?.bowlingAverage || 0],
                  ['Econ', selectedProfile.stats?.bowling?.economyRate || 0]
                ].map(([k, v]) => (
                  <div key={k} className="p-2.5 rounded-xl bg-[#F5FAF7] dark:bg-emerald-950/40">
                    <p className="text-[11px] text-slate-500">{k}</p>
                    <p className="font-extrabold text-sm text-[#172C24] dark:text-white">{v}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Match Performances */}
            {selectedProfile.stats?.performances?.length > 0 && (
              <div>
                <h4 className="label-text">Recent Match Performances</h4>
                <div className="space-y-2">
                  {selectedProfile.stats.performances.slice(0, 6).map((perf, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-xl border border-[#E9EFEC] dark:border-emerald-900/40 text-xs flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <p className="font-bold text-[#172C24] dark:text-white">{perf.matchName}</p>
                        <p className="text-slate-500">
                          {new Date(perf.matchDate).toLocaleDateString()} &bull; {perf.ground}
                        </p>
                      </div>
                      <div className="flex gap-3 font-semibold">
                        {perf.batting && (
                          <span className="px-2.5 py-1 rounded-lg bg-[#DFF5E9] dark:bg-emerald-950 text-[#087B50] dark:text-emerald-300">
                            Bat: {perf.batting.runs}({perf.batting.ballsFaced}){perf.batting.isOut ? '' : '*'}
                          </span>
                        )}
                        {perf.bowling && (
                          <span className="px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-950 text-sky-700 dark:text-sky-300">
                            Bowl: {perf.bowling.wickets}/{perf.bowling.runsConceded} ({perf.bowling.overs})
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedProfile.notes && (
              <div className="p-3 rounded-xl bg-[#F5FAF7] dark:bg-emerald-950/40 text-xs text-slate-600 dark:text-slate-300">
                <strong>Notes:</strong> {selectedProfile.notes}
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Player"
        message={`Are you sure you want to delete ${deleteTarget?.fullName}? This removes them from any teams they belong to.`}
        confirmLabel="Delete Player"
        loading={deleting}
      />
    </div>
  );
}
