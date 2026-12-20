import React, { useEffect, useMemo, useState } from 'react';
import {
  ShieldPlus,
  Shield,
  Edit3,
  Trash2,
  MapPin,
  Users,
  Crown,
  Upload,
  UserMinus,
  Check,
  Eye,
  Trophy,
  Flame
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

const EMPTY_TEAM = {
  name: '',
  logo: '',
  location: '',
  players: [],
  captain: '',
  wicketkeeper: '',
  playingXI: []
};

export default function Teams() {
  const [teams, setTeams] = useState([]);
  const [allPlayers, setAllPlayers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editingTeam, setEditingTeam] = useState(null);
  const [form, setForm] = useState(EMPTY_TEAM);
  const [playerSearch, setPlayerSearch] = useState('');
  const [saving, setSaving] = useState(false);

  const [viewTeam, setViewTeam] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const { isAdmin } = useAuth();
  const { showToast } = useToast();
  const canManageTeam = isAdmin;

  const loadData = async () => {
    try {
      setLoading(true);
      const [tRes, pRes] = await Promise.all([api.get('/teams'), api.get('/players')]);
      setTeams(tRes.data || []);
      setAllPlayers(pRes.data || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const summary = useMemo(() => {
    const memberIds = new Set();
    let totalMatches = 0;
    let totalWins = 0;
    for (const t of teams) {
      for (const pl of t.players || []) {
        memberIds.add(String(pl._id || pl));
      }
      totalMatches += t.stats?.matchesPlayed || 0;
      totalWins += t.stats?.wins || 0;
    }
    return {
      totalTeams: teams.length,
      totalMembers: memberIds.size,
      totalMatches,
      totalWins
    };
  }, [teams]);

  const openCreate = () => {
    setEditingTeam(null);
    setForm(EMPTY_TEAM);
    setPlayerSearch('');
    setFormOpen(true);
  };

  const openEdit = (team) => {
    setEditingTeam(team);
    setForm({
      name: team.name || '',
      logo: team.logo || '',
      location: team.location || '',
      players: (team.players || []).map((p) => p._id || p),
      captain: team.captain?._id || team.captain || '',
      wicketkeeper: team.wicketkeeper?._id || team.wicketkeeper || '',
      playingXI: (team.playingXI || []).map((p) => p._id || p)
    });
    setPlayerSearch('');
    setFormOpen(true);
  };

  const handleLogoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToCompressedDataUrl(file, 260);
      setForm((prev) => ({ ...prev, logo: dataUrl }));
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const togglePlayerInSquad = (playerId) => {
    setForm((prev) => {
      const exists = prev.players.includes(playerId);
      if (exists) {
        return {
          ...prev,
          players: prev.players.filter((id) => id !== playerId),
          playingXI: prev.playingXI.filter((id) => id !== playerId),
          captain: prev.captain === playerId ? '' : prev.captain,
          wicketkeeper: prev.wicketkeeper === playerId ? '' : prev.wicketkeeper
        };
      } else {
        const nextXI = prev.playingXI.length < 11 ? [...prev.playingXI, playerId] : prev.playingXI;
        return {
          ...prev,
          players: [...prev.players, playerId],
          playingXI: nextXI
        };
      }
    });
  };

  const togglePlayingXI = (playerId) => {
    setForm((prev) => {
      if (!prev.players.includes(playerId)) return prev;
      const inXI = prev.playingXI.includes(playerId);
      if (inXI) {
        return { ...prev, playingXI: prev.playingXI.filter((id) => id !== playerId) };
      }
      if (prev.playingXI.length >= 11) {
        showToast('Playing XI can have at most 11 players.', 'info');
        return prev;
      }
      return { ...prev, playingXI: [...prev.playingXI, playerId] };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      const payload = {
        ...form,
        captain: form.captain || null,
        wicketkeeper: form.wicketkeeper || null
      };
      if (editingTeam) {
        await api.put(`/teams/${editingTeam._id}`, payload);
        showToast('Team updated successfully');
      } else {
        await api.post('/teams', payload);
        showToast('Team created successfully');
      }
      setFormOpen(false);
      await loadData();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickRemovePlayer = async (teamId, playerId, playerName) => {
    try {
      await api.delete(`/teams/${teamId}/players/${playerId}`);
      showToast(`${playerName} removed from team`);
      await loadData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      await api.delete(`/teams/${deleteTarget._id}`);
      showToast(`${deleteTarget.name} deleted`);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setDeleting(false);
    }
  };

  const squadPlayersList = allPlayers.filter((p) => form.players.includes(p._id));
  const filteredAvailablePlayers = allPlayers.filter(
    (p) =>
      p.fullName.toLowerCase().includes(playerSearch.toLowerCase()) ||
      p.area.toLowerCase().includes(playerSearch.toLowerCase()) ||
      p.playingRole.toLowerCase().includes(playerSearch.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team Management"
        subtitle="Build neighbourhood clubs from registered players, assign captains & keepers, and set Playing XIs"
        breadcrumb="Teams"
        badge={`${summary.totalTeams} Clubs`}
        icon={Shield}
        actions={
          isAdmin && (
            <button onClick={openCreate} className="btn-gold shrink-0 text-xs sm:text-sm">
              <ShieldPlus className="w-4 h-4" /> Add New Team
            </button>
          )
        }
      />

      {/* Team Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Teams', value: summary.totalTeams, icon: Shield, grad: 'from-[#087B50] to-[#13A875]' },
          { label: 'Total Team Members', value: summary.totalMembers, icon: Users, grad: 'from-teal-600 to-emerald-500' },
          { label: 'Team Appearances', value: summary.totalMatches, icon: Flame, grad: 'from-amber-500 to-orange-500' },
          { label: 'Combined Wins', value: summary.totalWins, icon: Trophy, grad: 'from-[#087B50] to-[#F2B544]' }
        ].map((card) => {
          const Icon = card.icon;
          return (
            <TiltCard key={card.label} maxTilt={5}>
              <div className="glass-cricket-card p-4 sm:p-5 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {card.label}
                  </p>
                  <p className="text-2xl sm:text-3xl font-extrabold text-[#172C24] dark:text-white mt-1">
                    <AnimatedCounter value={card.value} />
                  </p>
                </div>
                <div className="themed-icon-badge w-11 h-11 rounded-2xl flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
              </div>
            </TiltCard>
          );
        })}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {[...Array(2)].map((_, i) => (
            <div key={i} className="h-72 rounded-2xl glass-cricket-card animate-pulse" />
          ))}
        </div>
      ) : teams.length === 0 ? (
        <div className="glass-cricket-card p-12 text-center space-y-3">
          <Shield className="w-10 h-10 mx-auto text-[#087B50]/60" />
          <p className="text-slate-500 dark:text-slate-400 text-sm">No teams created yet.</p>
          {isAdmin && (
            <button onClick={openCreate} className="btn-glow-emerald mt-2">
              <ShieldPlus className="w-4 h-4" /> Create First Team
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {teams.map((team) => {
            const xiSet = new Set((team.playingXI || []).map((p) => String(p._id || p)));
            return (
              <TiltCard key={team._id} maxTilt={3}>
                <div className="glass-cricket-card p-5 sm:p-6 space-y-4 h-full flex flex-col justify-between">
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="themed-ring-avatar p-1 rounded-2xl shadow-md shrink-0">
                          <Avatar src={team.logo} name={team.name} size="lg" square />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="themed-pill text-[11px] font-bold px-2 py-0.5 rounded-full border">
                              {team.teamId}
                            </span>
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#F2B544]/20 text-amber-800 dark:text-[#F2B544]">
                              {team.players?.length || 0} Players
                            </span>
                          </div>
                          <h3 className="text-lg font-extrabold text-[#172C24] dark:text-white truncate mt-1">
                            {team.name}
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 themed-accent-text" /> {team.location} &bull;{' '}
                            {team.playingXI?.length || 0} in Playing XI
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => setViewTeam(team)}
                          className="themed-surface-highlight border p-2 rounded-xl themed-accent-text"
                          title="View team squad"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {canManageTeam && (
                          <>
                            <button
                              onClick={() => openEdit(team)}
                              className="themed-surface-soft border p-2 rounded-xl themed-accent-text"
                              title="Edit team"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setDeleteTarget(team)}
                              className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-rose-600 dark:text-rose-400"
                              title="Delete team"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Team Stats Strip */}
                    <div className="themed-surface-soft grid grid-cols-4 gap-2 text-center border p-3 rounded-2xl">
                      <div>
                        <p className="text-[10px] uppercase font-bold text-slate-400">Matches</p>
                        <p className="font-extrabold text-sm text-[#172C24] dark:text-white">
                          {team.stats?.matchesPlayed || 0}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase font-bold text-slate-400">Wins</p>
                        <p className="font-extrabold text-sm themed-accent-text">
                          {team.stats?.wins || 0}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase font-bold text-slate-400">Win %</p>
                        <p className="font-extrabold text-sm text-[#172C24] dark:text-white">
                          {team.stats?.winRate || 0}%
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase font-bold text-slate-400">Runs</p>
                        <p className="font-extrabold text-sm text-[#172C24] dark:text-white">
                          {team.stats?.totalRunsScored || 0}
                        </p>
                      </div>
                    </div>

                    {/* Captain, WK & Member Photos Strip */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#F2B544]/20 text-amber-800 dark:text-[#F2B544] font-bold">
                          <Crown className="w-3.5 h-3.5" /> C: {team.captain?.fullName || 'Unassigned'}
                        </span>
                        <span className="themed-pill inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border font-bold">
                          WK: {team.wicketkeeper?.fullName || 'Unassigned'}
                        </span>
                      </div>

                      {(team.players || []).length > 0 && (
                        <div className="flex -space-x-2">
                          {team.players.slice(0, 5).map((pl) => (
                            <div
                              key={pl._id}
                              className="rounded-full ring-2 ring-white dark:ring-[#0D1F18]"
                              title={pl.fullName}
                            >
                              <Avatar src={pl.profilePhoto} name={pl.fullName} size="xs" />
                            </div>
                          ))}
                          {team.players.length > 5 && (
                            <span className="w-7 h-7 rounded-full bg-[#172C24] text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white dark:ring-[#0D1F18]">
                              +{team.players.length - 5}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Squad Members List */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <h4 className="label-text mb-0 flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5" /> Squad Members
                        </h4>
                        <button
                          type="button"
                          onClick={() => setViewTeam(team)}
                          className="text-[11px] font-bold themed-accent-text hover:underline"
                        >
                          View Full Squad
                        </button>
                      </div>
                      {(team.players || []).length === 0 ? (
                        <p className="text-xs text-slate-400">No players added yet.</p>
                      ) : (
                        <div className="max-h-52 overflow-y-auto divide-y divide-[#E9EFEC] dark:divide-emerald-900/30 border border-[#E9EFEC] dark:border-emerald-900/40 rounded-2xl">
                          {team.players.map((pl) => {
                            const isCap = team.captain && String(team.captain._id) === String(pl._id);
                            const isWk = team.wicketkeeper && String(team.wicketkeeper._id) === String(pl._id);
                            const isXI = xiSet.has(String(pl._id));
                            return (
                              <div key={pl._id} className="flex items-center justify-between px-3 py-2 text-xs">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <Avatar src={pl.profilePhoto} name={pl.fullName} size="xs" />
                                  <div className="min-w-0">
                                    <p className="font-bold text-[#172C24] dark:text-white truncate">
                                      {pl.fullName}
                                      {isCap && <span className="ml-1 text-amber-600 dark:text-[#F2B544]">(C)</span>}
                                      {isWk && <span className="ml-1 text-[#087B50] dark:text-[#13A875]">(WK)</span>}
                                    </p>
                                    <p className="text-[11px] text-slate-500">
                                      {pl.playingRole} &bull; #{pl.jerseyNumber}
                                    </p>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  {isXI && (
                                    <span className="themed-pill px-2 py-0.5 rounded-md border font-bold text-[10px]">
                                      XI
                                    </span>
                                  )}
                                  {canManageTeam && (
                                    <button
                                      onClick={() => handleQuickRemovePlayer(team._id, pl._id, pl.fullName)}
                                      className="p-1 text-slate-400 hover:text-rose-600 transition-colors"
                                      title="Remove from team"
                                    >
                                      <UserMinus className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </TiltCard>
            );
          })}
        </div>
      )}

      {/* View Team Full Squad Modal */}
      <Modal
        isOpen={Boolean(viewTeam)}
        onClose={() => setViewTeam(null)}
        title={viewTeam?.name || 'Team Details'}
        subtitle={viewTeam ? `${viewTeam.teamId} • ${viewTeam.location} • ${viewTeam.players?.length || 0} Squad Players` : ''}
        maxWidth="max-w-3xl"
      >
        {viewTeam && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-[#F5FAF7] dark:bg-emerald-950/40 border border-[#E9EFEC] dark:border-emerald-900/40">
              <div className="flex items-center gap-3.5">
                <Avatar src={viewTeam.logo} name={viewTeam.name} size="xl" square />
                <div>
                  <h3 className="text-xl font-extrabold text-[#172C24] dark:text-white">{viewTeam.name}</h3>
                  <p className="text-xs text-slate-500">
                    Captain: <strong className="text-[#172C24] dark:text-white">{viewTeam.captain?.fullName || 'Unassigned'}</strong> &bull;
                    Wicketkeeper: <strong className="text-[#172C24] dark:text-white">{viewTeam.wicketkeeper?.fullName || 'Unassigned'}</strong>
                  </p>
                </div>
              </div>
              {canManageTeam && (
                <button
                  type="button"
                  onClick={() => {
                    const target = viewTeam;
                    setViewTeam(null);
                    openEdit(target);
                  }}
                  className="btn-primary text-xs py-2"
                >
                  <Edit3 className="w-3.5 h-3.5" /> Edit Squad
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(viewTeam.players || []).map((pl) => {
                const isCap = viewTeam.captain && String(viewTeam.captain._id) === String(pl._id);
                const isWk = viewTeam.wicketkeeper && String(viewTeam.wicketkeeper._id) === String(pl._id);
                const inXI = (viewTeam.playingXI || []).some((x) => String(x._id || x) === String(pl._id));
                return (
                  <div
                    key={pl._id}
                    className="p-3 rounded-2xl border border-[#E9EFEC] dark:border-emerald-900/40 flex items-center justify-between gap-3 bg-white dark:bg-[#0D1F18]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar src={pl.profilePhoto} name={pl.fullName} size="md" />
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-[#172C24] dark:text-white truncate">
                          {pl.fullName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {pl.playingRole} &bull; #{pl.jerseyNumber}
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-1.5 shrink-0">
                      {isCap && (
                        <span className="px-2 py-0.5 rounded-full bg-[#F2B544] text-[#172C24] text-[10px] font-extrabold">
                          CAP
                        </span>
                      )}
                      {isWk && (
                        <span className="px-2 py-0.5 rounded-full bg-[#087B50] text-white text-[10px] font-extrabold">
                          WK
                        </span>
                      )}
                      {inXI && (
                        <span className="px-2 py-0.5 rounded-full bg-[#DFF5E9] dark:bg-emerald-950 text-[#087B50] dark:text-[#13A875] text-[10px] font-extrabold">
                          XI
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Modal>

      {/* Create / Edit Team Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingTeam ? `Edit Team (${editingTeam.teamId})` : 'Create New Team'}
        subtitle="Select from existing registered players — player records are shared, never duplicated."
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="flex items-center gap-4">
            <Avatar src={form.logo} name={form.name || 'T'} size="xl" square />
            <div className="space-y-1.5">
              <label className="btn-secondary text-xs cursor-pointer">
                <Upload className="w-3.5 h-3.5" /> Upload Team Logo
                <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
              </label>
              {form.logo && (
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, logo: '' }))}
                  className="block text-xs text-rose-600 hover:underline"
                >
                  Remove logo
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label-text">Team Name *</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Green Park Strikers"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Team Location *</label>
              <input
                required
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="e.g. Green Park"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Captain</label>
              <select
                value={form.captain}
                onChange={(e) => setForm({ ...form, captain: e.target.value })}
                className="input-field"
              >
                <option value="">-- Select Captain --</option>
                {squadPlayersList.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.fullName} ({p.playingRole})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Wicketkeeper</label>
              <select
                value={form.wicketkeeper}
                onChange={(e) => setForm({ ...form, wicketkeeper: e.target.value })}
                className="input-field"
              >
                <option value="">-- Select Wicketkeeper --</option>
                {squadPlayersList.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.fullName} ({p.playingRole})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Add Players from Registry */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <label className="label-text mb-0">
                Select Squad Players ({form.players.length} selected &bull; {form.playingXI.length}/11 in Playing XI)
              </label>
              <input
                type="text"
                value={playerSearch}
                onChange={(e) => setPlayerSearch(e.target.value)}
                placeholder="Filter players..."
                className="px-3 py-1.5 text-xs rounded-lg border border-[#d6e4dc] dark:border-emerald-900/60 bg-white dark:bg-[#081610]"
              />
            </div>

            {allPlayers.length === 0 ? (
              <p className="text-xs text-amber-700 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40">
                No registered players found. Register players in the Players tab first.
              </p>
            ) : (
              <div className="max-h-60 overflow-y-auto border border-[#E9EFEC] dark:border-emerald-900/40 rounded-xl divide-y divide-[#E9EFEC] dark:divide-emerald-900/30">
                {filteredAvailablePlayers.map((p) => {
                  const inSquad = form.players.includes(p._id);
                  const inXI = form.playingXI.includes(p._id);
                  return (
                    <div
                      key={p._id}
                      className="flex items-center justify-between px-3 py-2 text-xs hover:bg-[#F5FAF7] dark:hover:bg-emerald-950/30"
                    >
                      <button
                        type="button"
                        onClick={() => togglePlayerInSquad(p._id)}
                        className="flex items-center gap-2.5 text-left flex-1 min-w-0"
                      >
                        <div
                          className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                            inSquad
                              ? 'bg-[#087B50] border-[#087B50] text-white'
                              : 'border-slate-300 dark:border-slate-600'
                          }`}
                        >
                          {inSquad && <Check className="w-3.5 h-3.5" />}
                        </div>
                        <Avatar src={p.profilePhoto} name={p.fullName} size="xs" />
                        <div className="min-w-0">
                          <p className="font-bold text-[#172C24] dark:text-white truncate">
                            {p.fullName} <span className="text-slate-400 font-normal">({p.playerId})</span>
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {p.playingRole} &bull; {p.area}
                          </p>
                        </div>
                      </button>

                      {inSquad && (
                        <button
                          type="button"
                          onClick={() => togglePlayingXI(p._id)}
                          className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-colors shrink-0 ${
                            inXI
                              ? 'bg-[#DFF5E9] dark:bg-emerald-950 text-[#087B50] dark:text-[#13A875]'
                              : 'bg-[#E9EFEC] dark:bg-slate-800 text-slate-500'
                          }`}
                        >
                          {inXI ? 'In Playing XI' : '+ Playing XI'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-glow-emerald">
              {saving ? 'Saving...' : editingTeam ? 'Save Team Changes' : 'Create Team'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Team"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? Player records will remain intact.`}
        confirmLabel="Delete Team"
        loading={deleting}
      />
    </div>
  );
}
