import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  PlusCircle,
  Play,
  Edit3,
  Trash2,
  Calendar,
  Clock,
  MapPin,
  Check,
  Sliders,
  Trophy,
  Shield,
  Sparkles,
  Coins
} from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import ConfirmDialog from '../components/ConfirmDialog';
import PageHeader from '../components/PageHeader';
import TiltCard from '../components/TiltCard';

const OVERS_FORMATS = ['5', '6', '10', '12', '15', '20', 'custom'];

export default function CreateMatch() {
  const [teams, setTeams] = useState([]);
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingMatchId, setEditingMatchId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [showAdvancedRules, setShowAdvancedRules] = useState(false);

  const [form, setForm] = useState({
    matchName: '',
    matchDate: new Date().toISOString().slice(0, 10),
    matchTime: '09:00',
    ground: '',
    teamA: '',
    teamB: '',
    oversFormat: '10',
    totalOvers: 10,
    playersPerTeam: 11,
    tossWinner: '',
    tossDecision: 'Bat',
    teamAPlayers: [],
    teamBPlayers: [],
    matchType: 'Friendly',
    rules: {
      ballsPerOver: 6,
      wideRuns: 1,
      noBallRuns: 1,
      countWideAsBall: false,
      countNoBallAsBall: false,
      freeHitOnNoBall: true,
      allowLastManBatting: false,
      maxOversPerBowler: 0
    }
  });

  const { showToast } = useToast();
  const canEdit = true;
  const navigate = useNavigate();

  const loadData = async () => {
    try {
      setLoading(true);
      const [tRes, mRes, sRes] = await Promise.all([
        api.get('/teams'),
        api.get('/matches'),
        api.get('/settings')
      ]);
      setTeams(tRes.data || []);
      setMatches(mRes.data || []);
      if (sRes.data && !editingMatchId) {
        setForm((prev) => ({
          ...prev,
          playersPerTeam: sRes.data.defaultPlayersPerTeam || 11,
          rules: {
            ...prev.rules,
            ballsPerOver: sRes.data.defaultBallsPerOver || 6,
            wideRuns: sRes.data.wideRuns ?? 1,
            noBallRuns: sRes.data.noBallRuns ?? 1,
            freeHitOnNoBall: sRes.data.freeHitOnNoBall ?? true,
            allowLastManBatting: Boolean(sRes.data.allowLastManBatting)
          }
        }));
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const selectedTeamA = teams.find((t) => t._id === form.teamA);
  const selectedTeamB = teams.find((t) => t._id === form.teamB);

  const handleSelectTeamA = (teamId) => {
    if (teamId && teamId === form.teamB) {
      return showToast('Team A and Team B cannot be the same team.', 'error');
    }
    const team = teams.find((t) => t._id === teamId);
    const defaultPlayers = (team?.playingXI?.length ? team.playingXI : team?.players || [])
      .slice(0, form.playersPerTeam)
      .map((p) => p._id || p);
    setForm((prev) => ({
      ...prev,
      teamA: teamId,
      teamAPlayers: defaultPlayers,
      tossWinner: prev.tossWinner === prev.teamA || !prev.tossWinner ? teamId : prev.tossWinner
    }));
  };

  const handleSelectTeamB = (teamId) => {
    if (teamId && teamId === form.teamA) {
      return showToast('Team A and Team B cannot be the same team.', 'error');
    }
    const team = teams.find((t) => t._id === teamId);
    const defaultPlayers = (team?.playingXI?.length ? team.playingXI : team?.players || [])
      .slice(0, form.playersPerTeam)
      .map((p) => p._id || p);
    setForm((prev) => ({
      ...prev,
      teamB: teamId,
      teamBPlayers: defaultPlayers
    }));
  };

  const toggleMatchPlayer = (side, playerId) => {
    const key = side === 'A' ? 'teamAPlayers' : 'teamBPlayers';
    setForm((prev) => {
      const list = prev[key];
      if (list.includes(playerId)) {
        return { ...prev, [key]: list.filter((id) => id !== playerId) };
      }
      if (list.length >= prev.playersPerTeam) {
        showToast(`Maximum ${prev.playersPerTeam} players allowed per team for this match.`, 'info');
        return prev;
      }
      return { ...prev, [key]: [...list, playerId] };
    });
  };

  const handleEditUpcoming = async (match) => {
    try {
      const res = await api.get(`/matches/${match._id}`);
      const m = res.data.match;
      const dt = new Date(m.matchDate);
      const hh = String(dt.getHours()).padStart(2, '0');
      const mm = String(dt.getMinutes()).padStart(2, '0');
      setEditingMatchId(m._id);
      setForm({
        matchName: m.matchName,
        matchDate: dt.toISOString().slice(0, 10),
        matchTime: `${hh}:${mm}`,
        ground: m.ground,
        teamA: m.teamA._id,
        teamB: m.teamB._id,
        oversFormat: m.oversFormat,
        totalOvers: m.totalOvers,
        playersPerTeam: m.playersPerTeam,
        tossWinner: m.tossWinner._id,
        tossDecision: m.tossDecision,
        teamAPlayers: (m.teamAPlayers || []).map((p) => p._id),
        teamBPlayers: (m.teamBPlayers || []).map((p) => p._id),
        matchType: m.matchType,
        rules: m.rules || form.rules
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const resetForm = () => {
    setEditingMatchId(null);
    setForm((prev) => ({
      ...prev,
      matchName: '',
      ground: '',
      teamA: '',
      teamB: '',
      tossWinner: '',
      teamAPlayers: [],
      teamBPlayers: []
    }));
  };

  const handleSubmit = async (e, startImmediately = false) => {
    e.preventDefault();
    if (form.teamA === form.teamB) {
      return showToast('Team A and Team B cannot be the same team.', 'error');
    }
    try {
      setSaving(true);
      const combinedDate = form.matchTime
        ? new Date(`${form.matchDate}T${form.matchTime}:00`).toISOString()
        : form.matchDate;
      const payload = {
        ...form,
        matchDate: combinedDate,
        totalOvers: form.oversFormat === 'custom' ? Number(form.totalOvers) : Number(form.oversFormat)
      };

      let savedMatch;
      if (editingMatchId) {
        const res = await api.put(`/matches/${editingMatchId}`, payload);
        savedMatch = res.data;
        showToast('Match updated successfully');
      } else {
        const res = await api.post('/matches', payload);
        savedMatch = res.data;
        showToast(`Match ${savedMatch.matchId} created!`);
      }

      if (startImmediately) {
        await api.post(`/matches/${savedMatch._id}/start`);
        navigate(`/score-calculator?match=${savedMatch._id}`);
      } else {
        resetForm();
        await loadData();
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleStartMatch = async (matchId) => {
    try {
      await api.post(`/matches/${matchId}/start`);
      navigate(`/score-calculator?match=${matchId}`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteMatch = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/matches/${deleteTarget._id}`);
      showToast('Match deleted');
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const upcomingMatches = matches.filter((m) => m.status !== 'Completed');
  const completedMatches = matches.filter((m) => m.status === 'Completed');

  return (
    <div className="space-y-7">
      <PageHeader
        title={editingMatchId ? 'Edit Upcoming Match' : 'Create New Match'}
        subtitle="Set up your local fixture, pit Team A vs Team B, pick squads, toss winner, and overs format"
        breadcrumb="Create Match"
        badge={editingMatchId ? 'Editing Fixture' : 'Match Setup'}
        icon={PlusCircle}
        showBall
      />

      {/* Interactive Match Setup Form */}
      {canEdit && (
        <form onSubmit={(e) => handleSubmit(e, false)} className="glass-cricket-card p-5 sm:p-7 space-y-6">
          {/* Interactive Team A vs Team B Arena */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="themed-accent-text text-sm font-extrabold uppercase tracking-wider flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#F2B544]" /> Step 1: Select Opponents
              </h2>
              {form.teamA && form.teamA === form.teamB && (
                <span className="text-xs font-bold text-rose-600">Teams must be different!</span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center gap-4">
              {/* Team A Card */}
              <div
                className={`p-4 sm:p-5 rounded-2xl border-2 transition-all duration-200 ${
                  selectedTeamA
                    ? 'themed-surface-highlight shadow-md'
                    : 'themed-surface-soft border-dashed'
                }`}
              >
                <div className="flex items-center gap-3.5 mb-3">
                  {selectedTeamA ? (
                    <div className="themed-ring-avatar p-1 rounded-2xl shadow">
                      <Avatar src={selectedTeamA.logo} name={selectedTeamA.name} size="lg" square />
                    </div>
                  ) : (
                    <div className="themed-surface-soft border w-14 h-14 rounded-2xl flex items-center justify-center themed-accent-text">
                      <Shield className="w-7 h-7" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <span className="themed-accent-text text-[10px] font-extrabold uppercase tracking-widest">
                      Home / Team A
                    </span>
                    <h3 className="text-base font-extrabold text-[#172C24] dark:text-white truncate">
                      {selectedTeamA ? selectedTeamA.name : 'Choose Team A'}
                    </h3>
                    <p className="text-xs text-slate-500 truncate">
                      {selectedTeamA
                        ? `${selectedTeamA.location} • ${selectedTeamA.players?.length || 0} players`
                        : 'Select from your registered clubs'}
                    </p>
                  </div>
                </div>
                <select
                  required
                  value={form.teamA}
                  onChange={(e) => handleSelectTeamA(e.target.value)}
                  className="input-field text-sm font-semibold"
                >
                  <option value="">-- Select Team A --</option>
                  {teams.map((t) => (
                    <option key={t._id} value={t._id} disabled={t._id === form.teamB}>
                      {t.name} ({t.players?.length || 0} players)
                    </option>
                  ))}
                </select>
              </div>

              {/* Center Large VS Medallion */}
              <div className="flex items-center justify-center py-1">
                <div className="relative flex items-center justify-center">
                  <div className="absolute inset-0 rounded-full bg-[#F2B544]/35 blur-lg animate-pulse" />
                  <div className="themed-ring-avatar relative w-16 h-16 rounded-full p-0.5 shadow-xl">
                    <div className="scoreboard-hero w-full h-full rounded-full flex items-center justify-center">
                      <span className="text-lg font-black tracking-wider bg-gradient-to-r from-white via-white to-[#F2B544] bg-clip-text text-transparent">
                        VS
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Team B Card */}
              <div
                className={`p-4 sm:p-5 rounded-2xl border-2 transition-all duration-200 ${
                  selectedTeamB
                    ? 'themed-surface-highlight shadow-md'
                    : 'themed-surface-soft border-dashed'
                }`}
              >
                <div className="flex items-center gap-3.5 mb-3">
                  {selectedTeamB ? (
                    <div className="themed-ring-avatar p-1 rounded-2xl shadow">
                      <Avatar src={selectedTeamB.logo} name={selectedTeamB.name} size="lg" square />
                    </div>
                  ) : (
                    <div className="themed-surface-soft border w-14 h-14 rounded-2xl flex items-center justify-center themed-accent-text">
                      <Shield className="w-7 h-7" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <span className="themed-accent-text text-[10px] font-extrabold uppercase tracking-widest">
                      Away / Team B
                    </span>
                    <h3 className="text-base font-extrabold text-[#172C24] dark:text-white truncate">
                      {selectedTeamB ? selectedTeamB.name : 'Choose Team B'}
                    </h3>
                    <p className="text-xs text-slate-500 truncate">
                      {selectedTeamB
                        ? `${selectedTeamB.location} • ${selectedTeamB.players?.length || 0} players`
                        : 'Select opponent club'}
                    </p>
                  </div>
                </div>
                <select
                  required
                  value={form.teamB}
                  onChange={(e) => handleSelectTeamB(e.target.value)}
                  className="input-field text-sm font-semibold"
                >
                  <option value="">-- Select Team B --</option>
                  {teams.map((t) => (
                    <option key={t._id} value={t._id} disabled={t._id === form.teamA}>
                      {t.name} ({t.players?.length || 0} players)
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Match Details & Schedule */}
          <div className="pt-4 border-t border-[#E9EFEC] dark:border-emerald-900/40 space-y-3">
            <h2 className="themed-accent-text text-sm font-extrabold uppercase tracking-wider">
              Step 2: Match Details, Venue &amp; Format
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="sm:col-span-2">
                <label className="label-text">Match Name *</label>
                <input
                  required
                  value={form.matchName}
                  onChange={(e) => setForm({ ...form, matchName: e.target.value })}
                  placeholder="e.g. Sunday Morning Neighbourhood Cup"
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Match Date *</label>
                <input
                  type="date"
                  required
                  value={form.matchDate}
                  onChange={(e) => setForm({ ...form, matchDate: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text flex items-center gap-1">
                  <Clock className="w-3 h-3" /> Match Time
                </label>
                <input
                  type="time"
                  value={form.matchTime}
                  onChange={(e) => setForm({ ...form, matchTime: e.target.value })}
                  className="input-field"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="label-text">Venue / Cricket Ground *</label>
                <input
                  required
                  value={form.ground}
                  onChange={(e) => setForm({ ...form, ground: e.target.value })}
                  placeholder="e.g. Central Turf Ground"
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Match Type</label>
                <select
                  value={form.matchType}
                  onChange={(e) => setForm({ ...form, matchType: e.target.value })}
                  className="input-field"
                >
                  <option value="Friendly">Friendly</option>
                  <option value="Practice">Practice</option>
                  <option value="Tournament">Tournament</option>
                </select>
              </div>
              <div>
                <label className="label-text">Match Format (Overs)</label>
                <select
                  value={form.oversFormat}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      oversFormat: e.target.value,
                      totalOvers: e.target.value === 'custom' ? form.totalOvers : Number(e.target.value)
                    })
                  }
                  className="input-field"
                >
                  {OVERS_FORMATS.map((fmt) => (
                    <option key={fmt} value={fmt}>
                      {fmt === 'custom' ? 'Custom Overs' : `${fmt} Overs`}
                    </option>
                  ))}
                </select>
              </div>
              {form.oversFormat === 'custom' && (
                <div>
                  <label className="label-text">Number of Overs *</label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    required
                    value={form.totalOvers}
                    onChange={(e) => setForm({ ...form, totalOvers: Number(e.target.value) })}
                    className="input-field"
                  />
                </div>
              )}
              <div>
                <label className="label-text">Players Per Team</label>
                <input
                  type="number"
                  min={2}
                  max={15}
                  required
                  value={form.playersPerTeam}
                  onChange={(e) => setForm({ ...form, playersPerTeam: Number(e.target.value) })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text flex items-center gap-1">
                  <Coins className="w-3 h-3 text-[#F2B544]" /> Toss Winner *
                </label>
                <select
                  required
                  value={form.tossWinner}
                  onChange={(e) => setForm({ ...form, tossWinner: e.target.value })}
                  className="input-field"
                >
                  <option value="">-- Toss Winner --</option>
                  {selectedTeamA && <option value={selectedTeamA._id}>{selectedTeamA.name}</option>}
                  {selectedTeamB && <option value={selectedTeamB._id}>{selectedTeamB.name}</option>}
                </select>
              </div>
              <div>
                <label className="label-text">Toss Decision *</label>
                <select
                  value={form.tossDecision}
                  onChange={(e) => setForm({ ...form, tossDecision: e.target.value })}
                  className="input-field"
                >
                  <option value="Bat">Bat First</option>
                  <option value="Bowl">Bowl First</option>
                </select>
              </div>
            </div>
          </div>

          {/* Playing Squad Selection */}
          {(selectedTeamA || selectedTeamB) && (
            <div className="pt-4 border-t border-slate-200/60 dark:border-emerald-900/40 space-y-3">
              <h2 className="themed-accent-text text-sm font-extrabold uppercase tracking-wider">
                Step 3: Confirm Playing Squads
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[
                  { side: 'A', team: selectedTeamA, selected: form.teamAPlayers },
                  { side: 'B', team: selectedTeamB, selected: form.teamBPlayers }
                ].map(({ side, team, selected }) => (
                  <div
                    key={side}
                    className="themed-surface-soft border rounded-2xl p-4"
                  >
                    <div className="flex items-center justify-between mb-2.5">
                      <span className="text-xs font-extrabold text-[#172C24] dark:text-white">
                        {team ? `${team.name} Playing Players` : `Team ${side} Players`}
                      </span>
                      <span className="themed-pill text-xs font-bold px-2 py-0.5 rounded-full border">
                        {selected.length}/{form.playersPerTeam} selected
                      </span>
                    </div>
                    {!team ? (
                      <p className="text-xs text-slate-400">Select Team {side} above.</p>
                    ) : (team.players || []).length === 0 ? (
                      <p className="text-xs text-amber-600">This team has no players yet.</p>
                    ) : (
                      <div className="max-h-48 overflow-y-auto space-y-1">
                        {team.players.map((pl) => {
                          const active = selected.includes(pl._id);
                          return (
                            <button
                              key={pl._id}
                              type="button"
                              onClick={() => toggleMatchPlayer(side, pl._id)}
                              className={`w-full flex items-center justify-between px-3 py-1.5 rounded-xl text-xs transition-colors ${
                                active
                                  ? 'themed-surface-highlight border font-bold'
                                  : 'hover:bg-white dark:hover:bg-emerald-950/40 text-slate-600 dark:text-slate-400'
                              }`}
                            >
                              <span>
                                {pl.fullName} ({pl.playingRole})
                              </span>
                              {active && <Check className="w-3.5 h-3.5 themed-accent-text" />}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Configurable Local Match Rules */}
          <div>
            <button
              type="button"
              onClick={() => setShowAdvancedRules((v) => !v)}
              className="text-xs font-bold themed-accent-text flex items-center gap-1.5 hover:underline"
            >
              <Sliders className="w-3.5 h-3.5" />
              {showAdvancedRules
                ? 'Hide Local Match Rules'
                : 'Configure Local Match Rules (Extras, Free Hit, Last Man, Bowler Limit)'}
            </button>

            {showAdvancedRules && (
              <div className="mt-3 p-4 rounded-2xl bg-[#F5FAF7] dark:bg-emerald-950/35 border border-[#E9EFEC] dark:border-emerald-900/40 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                <div>
                  <label className="label-text">Balls Per Over</label>
                  <input
                    type="number"
                    min={4}
                    max={8}
                    value={form.rules.ballsPerOver}
                    onChange={(e) =>
                      setForm({ ...form, rules: { ...form.rules, ballsPerOver: Number(e.target.value) } })
                    }
                    className="input-field py-2"
                  />
                </div>
                <div>
                  <label className="label-text">Wide Penalty Runs</label>
                  <input
                    type="number"
                    min={0}
                    max={4}
                    value={form.rules.wideRuns}
                    onChange={(e) =>
                      setForm({ ...form, rules: { ...form.rules, wideRuns: Number(e.target.value) } })
                    }
                    className="input-field py-2"
                  />
                </div>
                <div>
                  <label className="label-text">No-Ball Penalty Runs</label>
                  <input
                    type="number"
                    min={0}
                    max={4}
                    value={form.rules.noBallRuns}
                    onChange={(e) =>
                      setForm({ ...form, rules: { ...form.rules, noBallRuns: Number(e.target.value) } })
                    }
                    className="input-field py-2"
                  />
                </div>
                <div>
                  <label className="label-text">Max Overs / Bowler (0 = ∞)</label>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={form.rules.maxOversPerBowler}
                    onChange={(e) =>
                      setForm({ ...form, rules: { ...form.rules, maxOversPerBowler: Number(e.target.value) } })
                    }
                    className="input-field py-2"
                  />
                </div>
                <label className="flex items-center gap-2 font-semibold cursor-pointer col-span-2 sm:col-span-1">
                  <input
                    type="checkbox"
                    checked={form.rules.freeHitOnNoBall}
                    onChange={(e) =>
                      setForm({ ...form, rules: { ...form.rules, freeHitOnNoBall: e.target.checked } })
                    }
                    className="rounded text-[#087B50]"
                  />
                  Free Hit on No-Ball
                </label>
                <label className="flex items-center gap-2 font-semibold cursor-pointer col-span-2 sm:col-span-1">
                  <input
                    type="checkbox"
                    checked={form.rules.allowLastManBatting}
                    onChange={(e) =>
                      setForm({ ...form, rules: { ...form.rules, allowLastManBatting: e.target.checked } })
                    }
                    className="rounded text-[#087B50]"
                  />
                  Allow Last-Man Batting
                </label>
                <label className="flex items-center gap-2 font-semibold cursor-pointer col-span-2 sm:col-span-1">
                  <input
                    type="checkbox"
                    checked={form.rules.countWideAsBall}
                    onChange={(e) =>
                      setForm({ ...form, rules: { ...form.rules, countWideAsBall: e.target.checked } })
                    }
                    className="rounded text-[#087B50]"
                  />
                  Count Wide as Ball
                </label>
                <label className="flex items-center gap-2 font-semibold cursor-pointer col-span-2 sm:col-span-1">
                  <input
                    type="checkbox"
                    checked={form.rules.countNoBallAsBall}
                    onChange={(e) =>
                      setForm({ ...form, rules: { ...form.rules, countNoBallAsBall: e.target.checked } })
                    }
                    className="rounded text-[#087B50]"
                  />
                  Count No-Ball as Ball
                </label>
              </div>
            )}
          </div>

          <div className="flex flex-wrap justify-end gap-3 pt-2">
            {editingMatchId && (
              <button type="button" onClick={resetForm} className="btn-secondary">
                Cancel Edit
              </button>
            )}
            <button type="submit" disabled={saving} className="btn-secondary">
              <PlusCircle className="w-4 h-4" /> {editingMatchId ? 'Save Changes' : 'Save Upcoming Match'}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={(e) => handleSubmit(e, true)}
              className="btn-glow-emerald"
            >
              <Play className="w-4 h-4" /> {editingMatchId ? 'Save & Start Match' : 'Start Match'}
            </button>
          </div>
        </form>
      )}

      {/* Upcoming & Live Matches */}
      <div className="space-y-4">
        <h2 className="text-lg font-extrabold text-[#172C24] dark:text-white flex items-center gap-2">
          <Play className="w-5 h-5 text-[#087B50]" />
          Upcoming &amp; Live Matches ({upcomingMatches.length})
        </h2>
        {loading ? (
          <div className="h-32 rounded-2xl glass-cricket-card animate-pulse" />
        ) : upcomingMatches.length === 0 ? (
          <div className="glass-cricket-card p-8 text-center text-sm text-slate-500">
            No upcoming or live matches scheduled yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {upcomingMatches.map((m) => (
              <TiltCard key={m._id} maxTilt={3}>
                <div className="glass-cricket-card p-5 flex flex-col justify-between gap-4 h-full">
                  <div>
                    <div className="flex items-center justify-between text-xs mb-2">
                      <span className="font-bold themed-accent-text">
                        {m.matchId} &bull; {m.matchType} &bull; {m.totalOvers} Overs
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-bold ${
                          m.status === 'Live'
                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                            : 'bg-[#F2B544]/20 text-amber-800 dark:text-[#F2B544]'
                        }`}
                      >
                        {m.status}
                      </span>
                    </div>
                    <h3 className="font-extrabold text-[#172C24] dark:text-white text-base">{m.matchName}</h3>
                    <div className="mt-2.5 flex items-center gap-3 text-sm font-bold">
                      <div className="flex items-center gap-1.5">
                        <Avatar src={m.teamA?.logo} name={m.teamA?.name} size="xs" square />
                        <span>{m.teamA?.name}</span>
                      </div>
                      <span className="themed-pill text-xs px-2 py-0.5 rounded-full border font-black">
                        VS
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Avatar src={m.teamB?.logo} name={m.teamB?.name} size="xs" square />
                        <span>{m.teamB?.name}</span>
                      </div>
                    </div>
                    <p className="text-xs text-slate-500 mt-3 flex flex-wrap items-center gap-3">
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 themed-accent-text" /> {m.ground}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 themed-accent-text" /> {new Date(m.matchDate).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                      </span>
                    </p>
                  </div>

                  {canEdit && (
                    <div className="flex items-center gap-2 pt-3 border-t border-[#E9EFEC] dark:border-emerald-900/40">
                      <button onClick={() => handleStartMatch(m._id)} className="btn-glow-emerald flex-1 py-2 text-xs">
                        <Play className="w-3.5 h-3.5" /> {m.status === 'Upcoming' ? 'Start Match' : 'Resume Scoring'}
                      </button>
                      {m.status === 'Upcoming' && (
                        <button
                          onClick={() => handleEditUpcoming(m)}
                          className="p-2 rounded-xl bg-[#E9EFEC] dark:bg-emerald-950/60 hover:bg-[#DFF5E9] text-[#087B50] dark:text-emerald-300"
                          title="Edit match before starting"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        onClick={() => setDeleteTarget(m)}
                        className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-rose-600"
                        title="Delete match"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </TiltCard>
            ))}
          </div>
        )}
      </div>

      {/* Completed Matches Snapshot */}
      {completedMatches.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-[#172C24] dark:text-white flex items-center gap-2">
              <Trophy className="w-5 h-5 text-[#F2B544]" /> Recently Completed ({completedMatches.length})
            </h2>
            <button
              onClick={() => navigate('/match-history')}
              className="text-xs font-bold text-[#087B50] dark:text-[#13A875] hover:underline"
            >
              Open Match History &rarr;
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {completedMatches.slice(0, 4).map((m) => (
              <div
                key={m._id}
                onClick={() => navigate(`/match-history?match=${m._id}`)}
                className="glass-cricket-card p-4 cursor-pointer hover:border-[#13A875] transition-colors"
              >
                <div className="flex justify-between text-xs text-slate-500">
                  <span>
                    {m.matchId} &bull; {new Date(m.matchDate).toLocaleDateString()}
                  </span>
                  <span className="font-bold text-[#087B50] dark:text-[#13A875]">Completed</span>
                </div>
                <p className="font-bold text-sm text-[#172C24] dark:text-white mt-1">{m.matchName}</p>
                <p className="text-xs text-[#087B50] dark:text-[#13A875] font-semibold mt-1">
                  {m.result?.marginText}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteMatch}
        title="Delete Match"
        message={`Delete "${deleteTarget?.matchName}"? All innings and ball-by-ball records for this match will be permanently removed.`}
        confirmLabel="Delete Match"
      />
    </div>
  );
}
