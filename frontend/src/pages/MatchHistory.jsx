import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import {
  Search,
  Calendar,
  MapPin,
  Trophy,
  Eye,
  Edit3,
  Trash2,
  Award,
  Play,
  History,
  PlusCircle
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import ScorecardView from '../components/ScorecardView';
import PageHeader from '../components/PageHeader';
import TiltCard from '../components/TiltCard';
import { CricketGroundIllustration } from '../components/CricketGroundIllustration';

const STATUS_TABS = ['All', 'Completed', 'Live', 'Upcoming'];

export default function MatchHistory() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const { showToast } = useToast();
  const canEdit = isAdmin;

  const [matches, setMatches] = useState([]);
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [teamFilter, setTeamFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailBundle, setDetailBundle] = useState(null);
  const [detailTab, setDetailTab] = useState('scorecard');

  const [editMatch, setEditMatch] = useState(null);
  const [editForm, setEditForm] = useState({
    matchName: '',
    matchDate: '',
    ground: '',
    matchType: 'Friendly',
    playerOfTheMatch: ''
  });
  const [editParticipants, setEditParticipants] = useState([]);

  const [deleteTarget, setDeleteTarget] = useState(null);

  const fetchMatches = async () => {
    try {
      setLoading(true);
      const res = await api.get('/matches', {
        params: {
          search: search || undefined,
          teamId: teamFilter || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined
        }
      });
      setMatches(res.data || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    api.get('/teams').then((res) => setTeams(res.data || [])).catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(fetchMatches, 200);
    return () => clearTimeout(timer);
  }, [search, teamFilter, startDate, endDate]);

  useEffect(() => {
    const urlMatchId = searchParams.get('match');
    if (urlMatchId) {
      openMatchDetail(urlMatchId);
    }
  }, []);

  const statusCounts = useMemo(() => {
    const counts = { All: matches.length, Completed: 0, Live: 0, Upcoming: 0 };
    for (const m of matches) {
      if (m.status === 'Completed') counts.Completed += 1;
      else if (m.status === 'Live' || m.status === 'Paused') counts.Live += 1;
      else counts.Upcoming += 1;
    }
    return counts;
  }, [matches]);

  const displayedMatches = useMemo(() => {
    if (statusFilter === 'All') return matches;
    if (statusFilter === 'Live') return matches.filter((m) => m.status === 'Live' || m.status === 'Paused');
    return matches.filter((m) => m.status === statusFilter);
  }, [matches, statusFilter]);

  const openMatchDetail = async (id) => {
    try {
      setDetailOpen(true);
      setDetailBundle(null);
      setDetailTab('scorecard');
      const res = await api.get(`/matches/${id}`);
      setDetailBundle(res.data);
    } catch (err) {
      showToast(err.message, 'error');
      setDetailOpen(false);
    }
  };

  const openEditMatch = async (m) => {
    try {
      const res = await api.get(`/matches/${m._id}`);
      const full = res.data.match;
      const participants = [...(full.teamAPlayers || []), ...(full.teamBPlayers || [])];
      setEditParticipants(participants);
      setEditMatch(full);
      setEditForm({
        matchName: full.matchName,
        matchDate: new Date(full.matchDate).toISOString().slice(0, 10),
        ground: full.ground,
        matchType: full.matchType,
        playerOfTheMatch: full.result?.playerOfTheMatch?._id || full.result?.playerOfTheMatch || ''
      });
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    try {
      await api.put(`/matches/${editMatch._id}`, editForm);
      showToast('Match information updated');
      setEditMatch(null);
      await fetchMatches();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/matches/${deleteTarget._id}`);
      showToast('Match deleted');
      setDeleteTarget(null);
      await fetchMatches();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const closeDetail = () => {
    setDetailOpen(false);
    if (searchParams.has('match')) {
      setSearchParams({});
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Match History & Scorecards"
        subtitle="Browse completed results, live games, upcoming fixtures, full scorecards, and ball-by-ball history"
        breadcrumb="Match History"
        badge={`${matches.length} Matches`}
        icon={History}
        actions={
          canEdit ? (
            <Link to="/create-match" className="btn-gold text-xs sm:text-sm">
              <PlusCircle className="w-4 h-4" /> New Match
            </Link>
          ) : null
        }
      />

      {/* Status Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((st) => {
          const active = statusFilter === st;
          return (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                active
                  ? 'themed-tab-active'
                  : 'glass-cricket-card px-4 py-2 text-[#172C24] dark:text-slate-300'
              }`}
            >
              <span>{st === 'All' ? 'All Matches' : `${st} Matches`}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                  active
                    ? 'bg-white/20 text-white'
                    : 'themed-pill border'
                }`}
              >
                {statusCounts[st] || 0}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search & Date / Team Filters */}
      <div className="glass-cricket-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 themed-accent-text absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search match, ID, ground..."
            className="input-field pl-10"
          />
        </div>
        <select
          value={teamFilter}
          onChange={(e) => setTeamFilter(e.target.value)}
          className="input-field"
        >
          <option value="">All Teams</option>
          {teams.map((t) => (
            <option key={t._id} value={t._id}>
              {t.name}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="input-field"
          title="From Date"
        />
        <input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className="input-field"
          title="To Date"
        />
      </div>

      {/* Matches List */}
      {loading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-36 rounded-2xl glass-cricket-card animate-pulse" />
          ))}
        </div>
      ) : displayedMatches.length === 0 ? (
        <div className="glass-cricket-card p-10 text-center flex flex-col items-center gap-3">
          <CricketGroundIllustration className="w-48 h-36" />
          <h3 className="text-base font-extrabold text-[#172C24] dark:text-white">
            No Match Records Found
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md">
            No matches match the current filters. Create a new local match or clear your filters to view history.
          </p>
          {canEdit && (
            <Link to="/create-match" className="btn-glow-emerald text-xs mt-1">
              <PlusCircle className="w-4 h-4" /> Create Your First Match
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {displayedMatches.map((m) => {
            const inn1 = m.inningsSummary?.find((i) => i.inningsNumber === 1);
            const inn2 = m.inningsSummary?.find((i) => i.inningsNumber === 2);

            const scoreForTeam = (teamObj) => {
              const tid = String(teamObj?._id);
              const found = [inn1, inn2].find((i) => i && String(i.battingTeam) === tid);
              return found ? `${found.totalRuns}/${found.totalWickets} (${found.oversDisplay} ov)` : '—';
            };

            const isTeamAWinner =
              m.result?.winnerTeam && String(m.result.winnerTeam) === String(m.teamA?._id);
            const isTeamBWinner =
              m.result?.winnerTeam && String(m.result.winnerTeam) === String(m.teamB?._id);

            return (
              <TiltCard key={m._id} maxTilt={2.5}>
                <div className="glass-cricket-card p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-3 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="themed-pill border font-bold px-2.5 py-0.5 rounded-full">
                        {m.matchId} &bull; {m.matchType} &bull; {m.totalOvers} Overs
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-bold ${
                          m.status === 'Completed'
                            ? 'themed-pill border'
                            : m.status === 'Live'
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                              : 'bg-[#F2B544]/20 text-amber-800 dark:text-[#F2B544]'
                        }`}
                      >
                        {m.status === 'Live' && <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping" />}
                        {m.status}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 themed-accent-text" /> {new Date(m.matchDate).toLocaleDateString()}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 themed-accent-text" /> {m.ground}
                      </span>
                    </div>

                    <h3 className="text-lg font-extrabold text-[#172C24] dark:text-white">{m.matchName}</h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-2xl text-sm">
                      {[
                        { team: m.teamA, won: isTeamAWinner },
                        { team: m.teamB, won: isTeamBWinner }
                      ].map(({ team, won }) => (
                        <div
                          key={team?._id || Math.random()}
                          className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border ${
                            won
                              ? 'themed-surface-highlight'
                              : 'themed-surface-soft'
                          }`}
                        >
                          <span className="flex items-center gap-2 font-bold text-[#172C24] dark:text-white truncate">
                            <Avatar src={team?.logo} name={team?.name} size="xs" square />
                            <span className="truncate">{team?.name}</span>
                            {won && (
                              <span className="themed-tab-active px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase shrink-0">
                                Won
                              </span>
                            )}
                          </span>
                          <span className="font-extrabold text-[#172C24] dark:text-white shrink-0">
                            {scoreForTeam(team)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      {m.result?.marginText && (
                        <span className="themed-pill border inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-bold">
                          <Trophy className="w-3.5 h-3.5 text-[#F2B544]" /> {m.result.marginText}
                        </span>
                      )}
                      {m.result?.playerOfTheMatch && (
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#F2B544]/20 font-bold text-amber-800 dark:text-[#F2B544]">
                          <Award className="w-3.5 h-3.5" /> POTM: {m.result.playerOfTheMatch.fullName}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {canEdit && m.status !== 'Completed' && (
                      <button
                        onClick={() => navigate(`/score-calculator?match=${m._id}`)}
                        className="btn-glow-emerald py-2 text-xs"
                      >
                        <Play className="w-3.5 h-3.5" /> Score
                      </button>
                    )}
                    <button onClick={() => openMatchDetail(m._id)} className="btn-primary py-2 text-xs">
                      <Eye className="w-3.5 h-3.5" /> View Full Scorecard
                    </button>
                    {canEdit && (
                      <>
                        <button
                          onClick={() => openEditMatch(m)}
                          className="themed-surface-soft border p-2 rounded-xl themed-accent-text"
                          title="Edit match info"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(m)}
                          className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-rose-600"
                          title="Delete match"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </TiltCard>
            );
          })}
        </div>
      )}

      {/* Full Match Scorecard & Ball-by-Ball Modal */}
      <Modal
        isOpen={detailOpen}
        onClose={closeDetail}
        title={detailBundle?.match?.matchName || 'Match Scorecard'}
        subtitle={
          detailBundle?.match
            ? `${detailBundle.match.matchId} • ${new Date(detailBundle.match.matchDate).toLocaleDateString()} • ${detailBundle.match.ground}`
            : ''
        }
        maxWidth="max-w-4xl"
      >
        {!detailBundle ? (
          <div className="py-12 text-center text-sm text-slate-500">Loading full scorecard...</div>
        ) : (
          <div className="space-y-5">
            {detailBundle.match.result?.marginText && (
              <div className="p-3.5 rounded-2xl bg-[#DFF5E9]/70 dark:bg-emerald-950/50 border border-[#13A875]/40 flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-extrabold text-[#087B50] dark:text-[#13A875] flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-[#F2B544]" /> {detailBundle.match.result.marginText}
                </span>
                {detailBundle.match.result.playerOfTheMatch && (
                  <span className="text-xs font-bold text-amber-800 dark:text-[#F2B544] flex items-center gap-1">
                    <Award className="w-4 h-4" /> Player of the Match:{' '}
                    {detailBundle.match.result.playerOfTheMatch.fullName}
                  </span>
                )}
              </div>
            )}

            <div className="flex gap-2">
              <button
                onClick={() => setDetailTab('scorecard')}
                className={`px-4 py-2 rounded-xl text-xs font-bold ${
                  detailTab === 'scorecard'
                    ? 'themed-tab-active'
                    : 'themed-surface-soft border text-[#172C24] dark:text-slate-300'
                }`}
              >
                Full Scorecards
              </button>
              <button
                onClick={() => setDetailTab('balls')}
                className={`px-4 py-2 rounded-xl text-xs font-bold ${
                  detailTab === 'balls'
                    ? 'themed-tab-active'
                    : 'themed-surface-soft border text-[#172C24] dark:text-slate-300'
                }`}
              >
                Ball-by-Ball ({detailBundle.deliveries.length})
              </button>
            </div>

            {detailTab === 'scorecard' ? (
              detailBundle.innings.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">Match has not started yet.</p>
              ) : (
                <div className="space-y-6">
                  {detailBundle.innings.map((inn) => (
                    <ScorecardView key={inn._id} innings={inn} />
                  ))}
                </div>
              )
            ) : (
              <div className="divide-y divide-[#E9EFEC] dark:divide-emerald-900/30 border border-[#E9EFEC] dark:border-emerald-900/40 rounded-2xl">
                {detailBundle.deliveries.length === 0 ? (
                  <p className="p-6 text-center text-sm text-slate-500">No deliveries recorded.</p>
                ) : (
                  detailBundle.deliveries.map((d) => (
                    <div key={d._id} className="p-3 text-xs sm:text-sm flex items-center gap-3">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#DFF5E9] dark:bg-emerald-950 text-[#087B50] dark:text-[#13A875] font-bold text-xs shrink-0">
                        Inn {d.inningsNumber} &bull; {d.ballLabel}
                      </span>
                      <span className="text-[#172C24] dark:text-slate-200">{d.commentary}</span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Edit Match Metadata Modal */}
      <Modal
        isOpen={Boolean(editMatch)}
        onClose={() => setEditMatch(null)}
        title={`Edit Match (${editMatch?.matchId || ''})`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div>
            <label className="label-text">Match Name</label>
            <input
              required
              value={editForm.matchName}
              onChange={(e) => setEditForm({ ...editForm, matchName: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Match Date</label>
            <input
              type="date"
              required
              value={editForm.matchDate}
              onChange={(e) => setEditForm({ ...editForm, matchDate: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Ground / Location</label>
            <input
              required
              value={editForm.ground}
              onChange={(e) => setEditForm({ ...editForm, ground: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Match Type</label>
            <select
              value={editForm.matchType}
              onChange={(e) => setEditForm({ ...editForm, matchType: e.target.value })}
              className="input-field"
            >
              <option value="Friendly">Friendly</option>
              <option value="Practice">Practice</option>
              <option value="Tournament">Tournament</option>
            </select>
          </div>
          {editMatch?.status === 'Completed' && (
            <div>
              <label className="label-text">Player of the Match</label>
              <select
                value={editForm.playerOfTheMatch}
                onChange={(e) => setEditForm({ ...editForm, playerOfTheMatch: e.target.value })}
                className="input-field"
              >
                <option value="">-- None --</option>
                {editParticipants.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.fullName}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setEditMatch(null)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-glow-emerald">
              Save Changes
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Match"
        message={`Are you sure you want to permanently delete "${deleteTarget?.matchName}" and its scorecards? Statistics will update automatically.`}
        confirmLabel="Delete Match"
      />
    </div>
  );
}
