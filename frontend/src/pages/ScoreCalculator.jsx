import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  RotateCcw,
  Pause,
  Play,
  Flag,
  CheckCircle2,
  ArrowLeftRight,
  Edit3,
  Trophy,
  Zap,
  UserCheck,
  AlertCircle,
  Calculator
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

const DISMISSAL_TYPES = ['Bowled', 'Caught', 'LBW', 'Run out', 'Stumped', 'Hit wicket', 'Other'];

export default function ScoreCalculator() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const { showToast } = useToast();
  const canEdit = isAdmin;

  const [matches, setMatches] = useState([]);
  const [selectedMatchId, setSelectedMatchId] = useState(searchParams.get('match') || '');
  const [matchBundle, setMatchBundle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [scorecardTab, setScorecardTab] = useState('live'); // 'live' | 'inn1' | 'inn2' | 'balls'
  const [extraMode, setExtraMode] = useState(null); // null | 'Wide' | 'NoBall' | 'Bye' | 'LegBye'
  const [extraRunsValue, setExtraRunsValue] = useState(0);

  const [wicketOpen, setWicketOpen] = useState(false);
  const [wicketForm, setWicketForm] = useState({
    dismissalType: 'Caught',
    dismissedPlayer: '',
    fielder: '',
    runsOffBat: 0,
    extraType: 'None',
    crossedBeforeWicket: false
  });

  const [playerModalOpen, setPlayerModalOpen] = useState(false);
  const [playerSelection, setPlayerSelection] = useState({
    striker: '',
    nonStriker: '',
    currentBowler: ''
  });

  const [editingBall, setEditingBall] = useState(null);
  const [editBallForm, setEditBallForm] = useState({
    runsOffBat: 0,
    extraType: 'None',
    extraRuns: 0,
    additionalRuns: 0,
    isWicket: false,
    dismissalType: 'None'
  });

  const [confirmEndInnings, setConfirmEndInnings] = useState(false);
  const [confirmCompleteMatch, setConfirmCompleteMatch] = useState(false);
  const [completeAsDraw, setCompleteAsDraw] = useState(false);

  const loadMatchesList = async () => {
    const res = await api.get('/matches');
    setMatches(res.data || []);
    return res.data || [];
  };

  const loadMatchDetails = async (id) => {
    if (!id) {
      setMatchBundle(null);
      return;
    }
    const res = await api.get(`/matches/${id}`);
    setMatchBundle(res.data);
    return res.data;
  };

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const list = await loadMatchesList();
        const urlMatch = searchParams.get('match');
        const targetId =
          urlMatch ||
          list.find((m) => m.status === 'Live' || m.status === 'Paused')?._id ||
          list.find((m) => m.status === 'Upcoming')?._id ||
          list[0]?._id ||
          '';
        setSelectedMatchId(targetId);
        if (targetId) {
          await loadMatchDetails(targetId);
        }
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleSelectMatch = async (id) => {
    setSelectedMatchId(id);
    if (id) setSearchParams({ match: id });
    else setSearchParams({});
    try {
      setLoading(true);
      await loadMatchDetails(id);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const refresh = async () => {
    if (!selectedMatchId) return;
    await Promise.all([loadMatchDetails(selectedMatchId), loadMatchesList()]);
  };

  const match = matchBundle?.match;
  const inningsList = matchBundle?.innings || [];
  const deliveries = matchBundle?.deliveries || [];

  const activeInnings = useMemo(() => {
    if (!match || !inningsList.length) return null;
    return (
      inningsList.find((i) => i.inningsNumber === match.currentInningsNumber) ||
      inningsList[inningsList.length - 1]
    );
  }, [match, inningsList]);

  const { battingSquad, bowlingSquad } = useMemo(() => {
    if (!match || !activeInnings) return { battingSquad: [], bowlingSquad: [] };
    const batTeamId = String(activeInnings.battingTeam?._id || activeInnings.battingTeam);
    const teamAId = String(match.teamA?._id || match.teamA);
    if (batTeamId === teamAId) {
      return { battingSquad: match.teamAPlayers || [], bowlingSquad: match.teamBPlayers || [] };
    }
    return { battingSquad: match.teamBPlayers || [], bowlingSquad: match.teamAPlayers || [] };
  }, [match, activeInnings]);

  const dismissedIds = useMemo(() => {
    const set = new Set();
    for (const b of activeInnings?.battingScorecard || []) {
      if (b.isOut) set.add(String(b.player?._id || b.player));
    }
    return set;
  }, [activeInnings]);

  const availableBatsmen = useMemo(
    () => battingSquad.filter((p) => !dismissedIds.has(String(p._id))),
    [battingSquad, dismissedIds]
  );

  const openPlayerModal = () => {
    setPlayerSelection({
      striker: activeInnings?.striker?._id || activeInnings?.striker || '',
      nonStriker: activeInnings?.nonStriker?._id || activeInnings?.nonStriker || '',
      currentBowler: activeInnings?.currentBowler?._id || activeInnings?.currentBowler || ''
    });
    setPlayerModalOpen(true);
  };

  useEffect(() => {
    if (
      match?.status === 'Live' &&
      activeInnings &&
      activeInnings.status === 'InProgress' &&
      (!activeInnings.striker ||
        (!activeInnings.nonStriker && !match.rules?.allowLastManBatting) ||
        !activeInnings.currentBowler ||
        activeInnings.needsNewBatsman ||
        activeInnings.needsNewBowler)
    ) {
      setPlayerSelection({
        striker: activeInnings.striker?._id || activeInnings.striker || '',
        nonStriker: activeInnings.nonStriker?._id || activeInnings.nonStriker || '',
        currentBowler: activeInnings.currentBowler?._id || activeInnings.currentBowler || ''
      });
    }
  }, [
    match?.status,
    activeInnings?.striker,
    activeInnings?.nonStriker,
    activeInnings?.currentBowler,
    activeInnings?.needsNewBatsman,
    activeInnings?.needsNewBowler
  ]);

  const handleStartMatch = async () => {
    try {
      setBusy(true);
      await api.post(`/matches/${match._id}/start`);
      showToast('Match started! Select opening batsmen and bowler.');
      await refresh();
      setPlayerModalOpen(true);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSavePlayers = async (e) => {
    e.preventDefault();
    try {
      setBusy(true);
      await api.post(`/scoring/${match._id}/players`, {
        inningsNumber: activeInnings.inningsNumber,
        striker: playerSelection.striker || null,
        nonStriker: playerSelection.nonStriker || null,
        currentBowler: playerSelection.currentBowler || null
      });
      setPlayerModalOpen(false);
      await refresh();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSwapStrike = async () => {
    try {
      setBusy(true);
      await api.post(`/scoring/${match._id}/swap-strike`, {
        inningsNumber: activeInnings.inningsNumber
      });
      await refresh();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const submitBall = async (payload) => {
    if (!activeInnings?.striker || !activeInnings?.currentBowler) {
      openPlayerModal();
      return showToast('Please select striker, non-striker, and bowler first.', 'info');
    }
    try {
      setBusy(true);
      await api.post(`/scoring/${match._id}/ball`, {
        inningsNumber: activeInnings.inningsNumber,
        ...payload
      });
      setExtraMode(null);
      setExtraRunsValue(0);
      await refresh();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickRun = (runs) => {
    submitBall({ runsOffBat: runs, extraType: 'None' });
  };

  const handleOpenExtra = (type) => {
    setExtraMode(type);
    setExtraRunsValue(type === 'Bye' || type === 'LegBye' ? 1 : 0);
  };

  const handleConfirmExtra = () => {
    if (!extraMode) return;
    if (extraMode === 'Wide') {
      submitBall({ extraType: 'Wide', additionalRuns: extraRunsValue });
    } else if (extraMode === 'NoBall') {
      submitBall({ extraType: 'NoBall', runsOffBat: extraRunsValue });
    } else {
      submitBall({ extraType: extraMode, extraRuns: Math.max(1, extraRunsValue) });
    }
  };

  const openWicketModal = () => {
    setWicketForm({
      dismissalType: activeInnings?.freeHitNext ? 'Run out' : 'Caught',
      dismissedPlayer: activeInnings?.striker?._id || activeInnings?.striker || '',
      fielder: '',
      runsOffBat: 0,
      extraType: 'None',
      crossedBeforeWicket: false
    });
    setWicketOpen(true);
  };

  const handleSubmitWicket = async (e) => {
    e.preventDefault();
    setWicketOpen(false);
    await submitBall({
      isWicket: true,
      dismissalType: wicketForm.dismissalType,
      dismissedPlayer: wicketForm.dismissedPlayer,
      fielder: wicketForm.fielder || null,
      runsOffBat: wicketForm.extraType === 'None' ? Number(wicketForm.runsOffBat) : 0,
      extraType: wicketForm.extraType,
      additionalRuns: wicketForm.extraType === 'Wide' ? Number(wicketForm.runsOffBat) : 0,
      crossedBeforeWicket: wicketForm.crossedBeforeWicket
    });
  };

  const handleUndo = async () => {
    try {
      setBusy(true);
      await api.post(`/scoring/${match._id}/undo`);
      showToast('Last delivery undone', 'info');
      await refresh();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handlePauseResume = async () => {
    try {
      setBusy(true);
      const res = await api.post(`/scoring/${match._id}/pause-resume`);
      showToast(res.data.status === 'Paused' ? 'Scoring paused' : 'Scoring resumed', 'info');
      await refresh();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleEndInnings = async () => {
    try {
      setBusy(true);
      const res = await api.post(`/scoring/${match._id}/end-innings`);
      setConfirmEndInnings(false);
      showToast(res.data.message);
      await refresh();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteMatch = async () => {
    try {
      setBusy(true);
      const res = await api.post(`/scoring/${match._id}/complete`, { asDraw: completeAsDraw });
      setConfirmCompleteMatch(false);
      showToast(res.data.message);
      await refresh();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const openEditBall = (ball) => {
    const wideBase = match?.rules?.wideRuns ?? 1;
    const nbBase = match?.rules?.noBallRuns ?? 1;
    setEditingBall(ball);
    setEditBallForm({
      runsOffBat: ball.runsOffBat || 0,
      extraType: ball.extraType || 'None',
      extraRuns: ball.extraRuns || 0,
      additionalRuns:
        ball.extraType === 'Wide'
          ? Math.max(0, (ball.extraRuns || 0) - wideBase)
          : ball.extraType === 'NoBall'
            ? Math.max(0, (ball.extraRuns || 0) - nbBase)
            : 0,
      isWicket: Boolean(ball.isWicket),
      dismissalType: ball.dismissalType || 'None'
    });
  };

  const handleSaveEditBall = async (e) => {
    e.preventDefault();
    try {
      setBusy(true);
      await api.put(`/scoring/${match._id}/ball/${editingBall._id}`, editBallForm);
      setEditingBall(null);
      showToast('Delivery updated & scorecard recalculated');
      await refresh();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const bpo = match?.rules?.ballsPerOver || 6;
  const oversFloat = activeInnings ? activeInnings.legalBalls / bpo : 0;
  const crr = oversFloat > 0 ? (activeInnings.totalRuns / oversFloat).toFixed(2) : '0.00';

  const isSecondInnings = activeInnings?.inningsNumber === 2 && match?.targetScore;
  const remainingRuns = isSecondInnings ? Math.max(0, match.targetScore - activeInnings.totalRuns) : null;
  const totalMatchBalls = (match?.totalOvers || 0) * bpo;
  const remainingBalls = isSecondInnings ? Math.max(0, totalMatchBalls - activeInnings.legalBalls) : null;
  const rrr =
    isSecondInnings && remainingBalls > 0
      ? ((remainingRuns / remainingBalls) * bpo).toFixed(2)
      : isSecondInnings && remainingRuns === 0
        ? '0.00'
        : '—';

  const activeDeliveries = deliveries.filter(
    (d) => d.inningsNumber === (activeInnings?.inningsNumber || 1)
  );
  const currentOverIndex = activeInnings ? Math.floor(activeInnings.legalBalls / bpo) : 0;
  const currentOverBalls = activeDeliveries.filter((d) => d.overNumber === currentOverIndex);

  const strikerCard = activeInnings?.battingScorecard?.find(
    (b) => String(b.player?._id || b.player) === String(activeInnings.striker?._id || activeInnings.striker)
  );
  const nonStrikerCard = activeInnings?.battingScorecard?.find(
    (b) => String(b.player?._id || b.player) === String(activeInnings.nonStriker?._id || activeInnings.nonStriker)
  );
  const bowlerCard = activeInnings?.bowlingScorecard?.find(
    (b) => String(b.player?._id || b.player) === String(activeInnings.currentBowler?._id || activeInnings.currentBowler)
  );

  const needsSetup =
    match?.status === 'Live' &&
    activeInnings?.status === 'InProgress' &&
    (!activeInnings.striker ||
      (!activeInnings.nonStriker && !match.rules?.allowLastManBatting) ||
      !activeInnings.currentBowler ||
      activeInnings.needsNewBatsman ||
      activeInnings.needsNewBowler);

  const inn1 = inningsList.find((i) => i.inningsNumber === 1);
  const inn2 = inningsList.find((i) => i.inningsNumber === 2);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Live Cricket Score Calculator"
        subtitle="Ball-by-ball digital scoring with automatic strike rotation, extras, and real-time DB sync"
        breadcrumb="Score Calculator"
        badge={canEdit ? (match?.status || 'Ready') : `${match?.status || 'Ready'} • Read-Only`}
        icon={Calculator}
        showBall
        actions={
          <select
            value={selectedMatchId}
            onChange={(e) => handleSelectMatch(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl bg-white/95 text-[#172C24] border border-white/40 text-xs sm:text-sm font-bold shadow-md w-full sm:w-72 focus:outline-none focus:ring-2 focus:ring-[#F2B544]"
          >
            <option value="">-- Select a Match --</option>
            {matches.map((m) => (
              <option key={m._id} value={m._id}>
                [{m.status}] {m.matchName} ({m.teamA?.name} vs {m.teamB?.name})
              </option>
            ))}
          </select>
        }
      />

      {loading ? (
        <div className="h-64 rounded-3xl glass-cricket-card animate-pulse" />
      ) : !match ? (
        <div className="glass-cricket-card p-10 text-center space-y-3">
          <p className="text-slate-500">
            {canEdit
              ? 'Select a match above or create a new match to begin scoring.'
              : 'Select a match above to view live scores and scorecards.'}
          </p>
          {canEdit && (
            <button onClick={() => navigate('/create-match')} className="btn-glow-emerald">
              Create Match
            </button>
          )}
        </div>
      ) : match.status === 'Upcoming' ? (
        <div className="glass-cricket-card p-8 sm:p-10 text-center space-y-4">
          <span className="inline-block px-3.5 py-1 rounded-full bg-[#F2B544]/20 text-amber-800 dark:text-[#F2B544] text-xs font-extrabold">
            Upcoming Match &bull; {match.matchId}
          </span>
          <h2 className="text-2xl font-extrabold text-[#172C24] dark:text-white">{match.matchName}</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {match.teamA?.name} vs {match.teamB?.name} &bull; {match.totalOvers} Overs &bull; {match.ground}
          </p>
          <p className="text-xs text-slate-500">
            Toss: <strong>{match.tossWinner?.name}</strong> won and elected to{' '}
            <strong>{match.tossDecision}</strong>
          </p>
          {canEdit && (
            <button onClick={handleStartMatch} disabled={busy} className="btn-glow-emerald mx-auto">
              <Play className="w-4 h-4" /> Start Match Now
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Premium Digital Stadium Scoreboard */}
          <div className="scoreboard-hero relative overflow-hidden rounded-3xl text-white p-5 sm:p-7 border">
            <div className="absolute -right-20 -top-20 w-72 h-72 rounded-full bg-[#13A875]/20 blur-3xl pointer-events-none" />

            <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 text-xs text-[#DFF5E9] mb-4">
              <span className="font-bold tracking-wide">
                {match.matchId} &bull; {match.matchName} &bull; Innings {activeInnings?.inningsNumber}/2
              </span>
              <div className="flex items-center gap-2">
                {activeInnings?.freeHitNext && (
                  <span className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full bg-[#F2B544] text-[#172C24] font-extrabold animate-pulse">
                    <Zap className="w-3.5 h-3.5" /> FREE HIT
                  </span>
                )}
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full font-bold ${
                    match.status === 'Live'
                      ? 'bg-emerald-500/25 text-[#DFF5E9] border border-emerald-300/40'
                      : match.status === 'Paused'
                        ? 'bg-[#F2B544]/25 text-[#F2B544] border border-[#F2B544]/40'
                        : 'bg-sky-500/20 text-sky-200 border border-sky-400/40'
                  }`}
                >
                  {match.status === 'Live' && <span className="w-2 h-2 rounded-full bg-rose-400 animate-ping" />}
                  {match.status}
                </span>
              </div>
            </div>

            <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
              <div className="flex items-center gap-4">
                <div className="p-1 rounded-2xl bg-white/15 backdrop-blur-sm border border-white/20 shrink-0">
                  <Avatar
                    src={activeInnings?.battingTeam?.logo}
                    name={activeInnings?.battingTeam?.name}
                    size="lg"
                    square
                  />
                </div>
                <div>
                  <p className="text-sm font-bold text-[#DFF5E9]">
                    {activeInnings?.battingTeam?.name}{' '}
                    <span className="text-emerald-200/70 font-normal">
                      vs {activeInnings?.bowlingTeam?.name}
                    </span>
                  </p>
                  <div className="flex flex-wrap items-baseline gap-3 mt-1">
                    <span className="text-4xl sm:text-6xl font-black tracking-tight text-white drop-shadow">
                      {activeInnings?.totalRuns || 0}/{activeInnings?.totalWickets || 0}
                    </span>
                    <span className="text-lg sm:text-2xl font-bold text-[#DFF5E9]">
                      ({activeInnings?.oversDisplay || '0.0'} / {match.totalOvers} ov)
                    </span>
                  </div>
                </div>
              </div>

              {/* Digital Run Rate & Target Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center bg-[#06130E]/45 backdrop-blur-md border border-white/15 rounded-2xl p-3.5">
                <div className="px-2">
                  <p className="text-[10px] uppercase text-emerald-200/75 font-bold">CRR</p>
                  <p className="text-lg font-extrabold text-white">{crr}</p>
                </div>
                {isSecondInnings ? (
                  <>
                    <div className="px-2">
                      <p className="text-[10px] uppercase text-emerald-200/75 font-bold">Target</p>
                      <p className="text-lg font-extrabold text-[#F2B544]">{match.targetScore}</p>
                    </div>
                    <div className="px-2">
                      <p className="text-[10px] uppercase text-emerald-200/75 font-bold">Need</p>
                      <p className="text-lg font-extrabold text-[#13A875]">
                        {remainingRuns} <span className="text-xs font-semibold">({remainingBalls}b)</span>
                      </p>
                    </div>
                    <div className="px-2">
                      <p className="text-[10px] uppercase text-emerald-200/75 font-bold">RRR</p>
                      <p className="text-lg font-extrabold text-rose-300">{rrr}</p>
                    </div>
                  </>
                ) : (
                  <div className="col-span-1 sm:col-span-3 flex items-center justify-center text-xs sm:text-sm font-semibold text-[#DFF5E9] px-3">
                    1st Innings &bull; Extras: <strong className="ml-1 text-[#F2B544]">{activeInnings?.extras?.total || 0}</strong>
                  </div>
                )}
              </div>
            </div>

            {match.status === 'Completed' && match.result?.marginText && (
              <div className="relative z-10 mt-4 p-3.5 rounded-2xl bg-white/15 backdrop-blur-md border border-[#F2B544]/40 flex flex-wrap items-center justify-between gap-2">
                <span className="font-extrabold text-white flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-[#F2B544]" /> {match.result.marginText}
                </span>
                <button
                  onClick={() => navigate(`/match-history?match=${match._id}`)}
                  className="btn-gold py-1.5 px-3.5 text-xs"
                >
                  View Full Match Report
                </button>
              </div>
            )}

            {/* Current Over Chips */}
            <div className="relative z-10 mt-5 pt-4 border-t border-white/15 flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-[#DFF5E9]/80 uppercase mr-1">This Over:</span>
              {currentOverBalls.length === 0 ? (
                <span className="text-xs text-emerald-200/70">New over starting</span>
              ) : (
                currentOverBalls.map((b) => {
                  let label = String(b.runsOffBat);
                  let cls = 'bg-white/15 text-white border border-white/20';
                  if (b.isWicket) {
                    label = b.totalRunsOnBall > 0 ? `W+${b.totalRunsOnBall}` : 'W';
                    cls = 'bg-rose-600 text-white shadow-sm';
                  } else if (b.extraType === 'Wide') {
                    label = b.extraRuns > 1 ? `WD+${b.extraRuns - 1}` : 'WD';
                    cls = 'bg-[#F2B544] text-[#172C24]';
                  } else if (b.extraType === 'NoBall') {
                    label = b.runsOffBat > 0 ? `NB+${b.runsOffBat}` : 'NB';
                    cls = 'bg-[#F2B544] text-[#172C24]';
                  } else if (b.extraType === 'Bye') {
                    label = `B${b.extraRuns}`;
                    cls = 'bg-sky-500 text-white';
                  } else if (b.extraType === 'LegBye') {
                    label = `LB${b.extraRuns}`;
                    cls = 'bg-sky-500 text-white';
                  } else if (b.runsOffBat === 4) {
                    cls = 'bg-[#13A875] text-white ring-2 ring-white/40';
                  } else if (b.runsOffBat === 6) {
                    cls = 'bg-gradient-to-br from-[#F2B544] to-amber-500 text-[#172C24] ring-2 ring-white/40';
                  } else if (b.runsOffBat === 0) {
                    label = '•';
                  }
                  return (
                    <span
                      key={b._id}
                      className={`min-w-[2.1rem] h-8 px-2.5 rounded-full text-xs font-extrabold flex items-center justify-center ${cls}`}
                      title={b.commentary}
                    >
                      {label}
                    </span>
                  );
                })
              )}
            </div>
          </div>

          {/* Active Striker, Non-Striker & Bowler Cards */}
          {match.status !== 'Completed' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <TiltCard maxTilt={4}>
                <div className="glass-cricket-card p-4 flex items-center justify-between border-l-4 border-l-[#087B50]">
                  <div>
                    <p className="text-[11px] font-extrabold uppercase themed-accent-text">
                      Striker *
                    </p>
                    <p className="font-extrabold text-[#172C24] dark:text-white mt-0.5">
                      {activeInnings?.striker?.fullName || 'Select Striker'}
                    </p>
                    <p className="text-xs text-slate-500">
                      {strikerCard
                        ? `${strikerCard.runs} (${strikerCard.ballsFaced}) • SR ${strikerCard.strikeRate}`
                        : '0 (0)'}
                    </p>
                  </div>
                  {canEdit && (
                    <button
                      onClick={handleSwapStrike}
                      disabled={busy || !activeInnings?.nonStriker}
                      className="themed-pill border p-2.5 rounded-xl transition-colors"
                      title="Swap Strike"
                    >
                      <ArrowLeftRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </TiltCard>

              <TiltCard maxTilt={4}>
                <div className="glass-cricket-card p-4 flex items-center justify-between border-l-4 border-l-[#13A875]">
                  <div>
                    <p className="text-[11px] font-extrabold uppercase text-slate-500 dark:text-emerald-300/70">
                      Non-Striker
                    </p>
                    <p className="font-extrabold text-[#172C24] dark:text-white mt-0.5">
                      {activeInnings?.nonStriker?.fullName ||
                        (match.rules?.allowLastManBatting ? 'Last Man Batting' : 'Select Non-Striker')}
                    </p>
                    <p className="text-xs text-slate-500">
                      {nonStrikerCard
                        ? `${nonStrikerCard.runs} (${nonStrikerCard.ballsFaced}) • SR ${nonStrikerCard.strikeRate}`
                        : '0 (0)'}
                    </p>
                  </div>
                  {canEdit && (
                    <button
                      onClick={openPlayerModal}
                      className="themed-pill border px-3 py-1.5 rounded-xl text-xs font-bold"
                    >
                      Change
                    </button>
                  )}
                </div>
              </TiltCard>

              <TiltCard maxTilt={4}>
                <div className="glass-cricket-card p-4 flex items-center justify-between border-l-4 border-l-[#F2B544]">
                  <div>
                    <p className="text-[11px] font-extrabold uppercase text-amber-700 dark:text-[#F2B544]">
                      Current Bowler
                    </p>
                    <p className="font-extrabold text-[#172C24] dark:text-white mt-0.5">
                      {activeInnings?.currentBowler?.fullName || 'Select Bowler'}
                    </p>
                    <p className="text-xs text-slate-500">
                      {bowlerCard
                        ? `${bowlerCard.overs}-${bowlerCard.maidens}-${bowlerCard.runsConceded}-${bowlerCard.wickets}`
                        : '0.0-0-0-0'}
                    </p>
                  </div>
                  {canEdit && (
                    <button
                      onClick={openPlayerModal}
                      className="px-3 py-1.5 rounded-xl bg-[#F2B544]/20 text-xs font-bold text-amber-800 dark:text-[#F2B544] hover:bg-[#F2B544]/30"
                    >
                      Select
                    </button>
                  )}
                </div>
              </TiltCard>
            </div>
          )}

          {/* Setup Prompt Banner */}
          {canEdit && needsSetup && (
            <div className="p-4 rounded-2xl bg-[#F2B544]/15 border border-[#F2B544]/50 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-[#172C24] dark:text-amber-200 text-sm font-semibold">
                <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
                <span>
                  {activeInnings.needsNewBowler && activeInnings.needsNewBatsman
                    ? 'Over completed and wicket fell! Select replacement batsman and next bowler.'
                    : activeInnings.needsNewBowler
                      ? 'Over completed! Select the bowler for the next over.'
                      : activeInnings.needsNewBatsman
                        ? 'Wicket fell! Select the incoming batsman.'
                        : 'Select opening striker, non-striker, and bowler to start scoring.'}
                </span>
              </div>
              <button onClick={openPlayerModal} className="btn-glow-emerald py-2 text-xs">
                <UserCheck className="w-4 h-4" /> Select Players Now
              </button>
            </div>
          )}

          {/* Main Mobile-friendly Scoring Pad */}
          {canEdit && match.status !== 'Completed' && (
            <div className="glass-cricket-card p-5 sm:p-6 space-y-5">
              {match.status === 'Paused' && (
                <div className="p-3 rounded-xl bg-[#F2B544]/20 text-amber-900 dark:text-amber-200 text-xs font-bold text-center">
                  Match scoring is paused. Click "Resume" below to continue recording deliveries.
                </div>
              )}

              <div>
                <p className="label-text mb-2.5">Runs Off Bat</p>
                <div className="grid grid-cols-4 sm:grid-cols-7 gap-3">
                  {[0, 1, 2, 3, 4, 5, 6].map((r) => (
                    <button
                      key={r}
                      disabled={busy || match.status === 'Paused'}
                      onClick={() => handleQuickRun(r)}
                      className={`h-14 sm:h-16 rounded-2xl text-xl font-black transition-all active:scale-95 shadow-md border ${
                        r === 4
                          ? 'themed-tab-active border-white/30'
                          : r === 6
                            ? 'bg-gradient-to-br from-[#F2B544] to-amber-500 hover:brightness-105 text-[#172C24] border-amber-300 shadow-[#F2B544]/30'
                            : 'themed-surface-soft text-[#172C24] dark:text-white hover:opacity-90'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              {/* Extras & Wicket */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {['Wide', 'NoBall', 'Bye', 'LegBye'].map((ext) => (
                  <button
                    key={ext}
                    disabled={busy || match.status === 'Paused'}
                    onClick={() => handleOpenExtra(ext)}
                    className={`py-3.5 rounded-2xl font-bold text-sm border transition-all active:scale-95 ${
                      extraMode === ext
                        ? 'bg-[#F2B544] text-[#172C24] border-[#F2B544] shadow-md'
                        : 'bg-[#F5FAF7] dark:bg-emerald-950/40 hover:bg-[#DFF5E9] dark:hover:bg-emerald-950 text-[#172C24] dark:text-emerald-100 border-[#d6e4dc] dark:border-emerald-800/50'
                    }`}
                  >
                    {ext === 'NoBall' ? 'No Ball' : ext === 'LegBye' ? 'Leg Bye' : ext}
                  </button>
                ))}
                <button
                  disabled={busy || match.status === 'Paused'}
                  onClick={openWicketModal}
                  className="col-span-2 sm:col-span-1 py-3.5 rounded-2xl font-black text-sm bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/25 active:scale-95 transition-all"
                >
                  WICKET!
                </button>
              </div>

              {/* Extra Sub-selector Bar */}
              {extraMode && (
                <div className="p-4 rounded-2xl bg-[#F2B544]/15 border border-[#F2B544]/40 space-y-3 animate-slide-up">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-[#172C24] dark:text-amber-200">
                      {extraMode === 'Wide'
                        ? `Wide (+${match.rules?.wideRuns ?? 1} penalty) + additional runs:`
                        : extraMode === 'NoBall'
                          ? `No Ball (+${match.rules?.noBallRuns ?? 1} penalty) + runs off bat:`
                          : `${extraMode === 'LegBye' ? 'Leg Bye' : 'Bye'} runs:`}
                    </span>
                    <button onClick={() => setExtraMode(null)} className="text-xs text-slate-500 hover:underline">
                      Cancel
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(extraMode === 'Wide' || extraMode === 'NoBall' ? [0, 1, 2, 3, 4, 6] : [1, 2, 3, 4]).map(
                      (val) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setExtraRunsValue(val)}
                          className={`px-4 py-2 rounded-xl font-bold text-sm ${
                            extraRunsValue === val
                              ? 'bg-[#087B50] text-white'
                              : 'bg-white dark:bg-[#081610] border border-[#d6e4dc] dark:border-emerald-800'
                          }`}
                        >
                          +{val}
                        </button>
                      )
                    )}
                    <button
                      type="button"
                      onClick={handleConfirmExtra}
                      disabled={busy}
                      className="btn-glow-emerald ml-auto py-2"
                    >
                      Save Score ({extraMode})
                    </button>
                  </div>
                </div>
              )}

              {/* Additional Controls */}
              <div className="pt-3 border-t border-[#E9EFEC] dark:border-emerald-900/40 flex flex-wrap gap-2">
                <button
                  onClick={handleUndo}
                  disabled={busy || deliveries.length === 0}
                  className="btn-secondary text-xs py-2"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Undo Last Ball
                </button>
                <button onClick={handlePauseResume} disabled={busy} className="btn-secondary text-xs py-2">
                  {match.status === 'Paused' ? (
                    <>
                      <Play className="w-3.5 h-3.5" /> Resume
                    </>
                  ) : (
                    <>
                      <Pause className="w-3.5 h-3.5" /> Pause
                    </>
                  )}
                </button>
                <button onClick={openPlayerModal} className="btn-secondary text-xs py-2">
                  <UserCheck className="w-3.5 h-3.5" /> Change Batsman / Bowler
                </button>
                <button
                  onClick={() => setConfirmEndInnings(true)}
                  disabled={busy}
                  className="btn-secondary text-xs py-2 text-amber-700 dark:text-[#F2B544]"
                >
                  <Flag className="w-3.5 h-3.5" /> End Innings
                </button>
                <button
                  onClick={() => {
                    setCompleteAsDraw(false);
                    setConfirmCompleteMatch(true);
                  }}
                  disabled={busy}
                  className="btn-glow-emerald text-xs py-2 ml-auto"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Complete Match
                </button>
              </div>
            </div>
          )}

          {/* Scorecard & Ball-by-Ball Commentary Tabs */}
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'live', label: `Live Scorecard (Inn ${activeInnings?.inningsNumber || 1})` },
                ...(inn1 && activeInnings?.inningsNumber !== 1 ? [{ id: 'inn1', label: '1st Innings' }] : []),
                ...(inn2 && activeInnings?.inningsNumber !== 2 ? [{ id: 'inn2', label: '2nd Innings' }] : []),
                { id: 'balls', label: `Ball-by-Ball Commentary (${deliveries.length})` }
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setScorecardTab(t.id)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                    scorecardTab === t.id
                      ? 'themed-tab-active'
                      : 'glass-cricket-card px-4 py-2 text-[#172C24] dark:text-slate-300'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {scorecardTab === 'live' && (
              <ScorecardView
                innings={activeInnings}
                strikerId={activeInnings?.striker?._id || activeInnings?.striker}
                nonStrikerId={activeInnings?.nonStriker?._id || activeInnings?.nonStriker}
              />
            )}
            {scorecardTab === 'inn1' && <ScorecardView innings={inn1} />}
            {scorecardTab === 'inn2' && <ScorecardView innings={inn2} />}

            {scorecardTab === 'balls' && (
              <div className="glass-cricket-card divide-y divide-[#E9EFEC] dark:divide-emerald-900/30">
                {deliveries.length === 0 ? (
                  <p className="p-6 text-center text-sm text-slate-500">No deliveries bowled yet.</p>
                ) : (
                  [...deliveries].reverse().map((d) => (
                    <div key={d._id} className="p-3.5 flex items-center justify-between gap-3 text-sm">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="themed-pill border text-xs font-bold px-2.5 py-0.5 rounded-full">
                            Inn {d.inningsNumber} &bull; {d.ballLabel}
                          </span>
                          {d.isWicket && (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                              WICKET
                            </span>
                          )}
                          {d.isFreeHit && (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#F2B544]/25 text-amber-800 dark:text-[#F2B544]">
                              Free Hit
                            </span>
                          )}
                        </div>
                        <p className="text-xs sm:text-sm text-[#172C24] dark:text-slate-200 mt-1">
                          {d.commentary}
                        </p>
                      </div>
                      {canEdit && (
                        <button
                          onClick={() => openEditBall(d)}
                          className="p-2 rounded-lg text-slate-400 hover:text-[#087B50] hover:bg-[#DFF5E9] dark:hover:bg-emerald-950 shrink-0"
                          title="Edit this delivery"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </>
      )}

      {/* Select Striker / Non-Striker / Bowler Modal */}
      <Modal
        isOpen={playerModalOpen}
        onClose={() => setPlayerModalOpen(false)}
        title="Select Active Batsmen & Bowler"
        subtitle={`Innings ${activeInnings?.inningsNumber || 1}: ${activeInnings?.battingTeam?.name || ''} batting`}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSavePlayers} className="space-y-4">
          <div>
            <label className="label-text">Striker *</label>
            <select
              required
              value={playerSelection.striker}
              onChange={(e) => setPlayerSelection({ ...playerSelection, striker: e.target.value })}
              className="input-field"
            >
              <option value="">-- Select Striker --</option>
              {availableBatsmen.map((p) => (
                <option key={p._id} value={p._id} disabled={p._id === playerSelection.nonStriker}>
                  {p.fullName} ({p.playingRole})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-text">
              Non-Striker {match?.rules?.allowLastManBatting ? '(Optional - Last Man Mode)' : '*'}
            </label>
            <select
              required={!match?.rules?.allowLastManBatting}
              value={playerSelection.nonStriker}
              onChange={(e) => setPlayerSelection({ ...playerSelection, nonStriker: e.target.value })}
              className="input-field"
            >
              <option value="">-- Select Non-Striker --</option>
              {availableBatsmen.map((p) => (
                <option key={p._id} value={p._id} disabled={p._id === playerSelection.striker}>
                  {p.fullName} ({p.playingRole})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-text">Current Bowler *</label>
            <select
              required
              value={playerSelection.currentBowler}
              onChange={(e) => setPlayerSelection({ ...playerSelection, currentBowler: e.target.value })}
              className="input-field"
            >
              <option value="">-- Select Bowler --</option>
              {bowlingSquad.map((p) => {
                const isLastOverBowler =
                  activeInnings?.lastCompletedOverBowler &&
                  String(activeInnings.lastCompletedOverBowler._id || activeInnings.lastCompletedOverBowler) ===
                    String(p._id);
                return (
                  <option key={p._id} value={p._id}>
                    {p.fullName} ({p.bowlingStyle}) {isLastOverBowler ? '— Bowled Last Over' : ''}
                  </option>
                );
              })}
            </select>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setPlayerModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="btn-glow-emerald">
              Confirm Players
            </button>
          </div>
        </form>
      </Modal>

      {/* Wicket Modal */}
      <Modal
        isOpen={wicketOpen}
        onClose={() => setWicketOpen(false)}
        title="Record Wicket"
        subtitle={
          activeInnings?.freeHitNext
            ? 'Free Hit active: Only Run out or Other dismissals are valid.'
            : 'Specify dismissal type and fielder if applicable.'
        }
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSubmitWicket} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label-text">Dismissal Type</label>
              <select
                value={wicketForm.dismissalType}
                onChange={(e) => setWicketForm({ ...wicketForm, dismissalType: e.target.value })}
                className="input-field"
              >
                {DISMISSAL_TYPES.map((dt) => (
                  <option
                    key={dt}
                    value={dt}
                    disabled={activeInnings?.freeHitNext && dt !== 'Run out' && dt !== 'Other'}
                  >
                    {dt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Dismissed Batsman</label>
              <select
                value={wicketForm.dismissedPlayer}
                onChange={(e) => setWicketForm({ ...wicketForm, dismissedPlayer: e.target.value })}
                className="input-field"
              >
                {activeInnings?.striker && (
                  <option value={activeInnings.striker._id || activeInnings.striker}>
                    {activeInnings.striker.fullName} (Striker)
                  </option>
                )}
                {activeInnings?.nonStriker && (
                  <option value={activeInnings.nonStriker._id || activeInnings.nonStriker}>
                    {activeInnings.nonStriker.fullName} (Non-Striker)
                  </option>
                )}
              </select>
            </div>
          </div>

          {['Caught', 'Run out', 'Stumped'].includes(wicketForm.dismissalType) && (
            <div>
              <label className="label-text">Fielder / Wicketkeeper</label>
              <select
                value={wicketForm.fielder}
                onChange={(e) => setWicketForm({ ...wicketForm, fielder: e.target.value })}
                className="input-field"
              >
                <option value="">-- Optional Fielder --</option>
                {bowlingSquad.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.fullName}
                  </option>
                ))}
              </select>
            </div>
          )}

          {wicketForm.dismissalType === 'Run out' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-3 rounded-xl bg-[#F5FAF7] dark:bg-emerald-950/40">
              <div>
                <label className="label-text">Runs Completed Before Out</label>
                <input
                  type="number"
                  min={0}
                  max={3}
                  value={wicketForm.runsOffBat}
                  onChange={(e) => setWicketForm({ ...wicketForm, runsOffBat: Number(e.target.value) })}
                  className="input-field py-2"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer self-end pb-2">
                <input
                  type="checkbox"
                  checked={wicketForm.crossedBeforeWicket}
                  onChange={(e) =>
                    setWicketForm({ ...wicketForm, crossedBeforeWicket: e.target.checked })
                  }
                />
                Batsmen crossed before dismissal
              </label>
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setWicketOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="btn-danger">
              Confirm Wicket
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Past Delivery Modal */}
      <Modal
        isOpen={Boolean(editingBall)}
        onClose={() => setEditingBall(null)}
        title={`Edit Delivery (${editingBall?.ballLabel || ''})`}
        subtitle="Scorecard and overs will be recalculated automatically."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveEditBall} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label-text">Extra Type</label>
              <select
                value={editBallForm.extraType}
                onChange={(e) => setEditBallForm({ ...editBallForm, extraType: e.target.value })}
                className="input-field"
              >
                <option value="None">Legal Ball (None)</option>
                <option value="Wide">Wide</option>
                <option value="NoBall">No Ball</option>
                <option value="Bye">Bye</option>
                <option value="LegBye">Leg Bye</option>
              </select>
            </div>
            <div>
              <label className="label-text">
                {editBallForm.extraType === 'Bye' || editBallForm.extraType === 'LegBye'
                  ? 'Bye / LB Runs'
                  : editBallForm.extraType === 'Wide'
                    ? 'Extra Runs on Wide'
                    : 'Runs Off Bat'}
              </label>
              <input
                type="number"
                min={0}
                max={6}
                value={
                  editBallForm.extraType === 'Bye' || editBallForm.extraType === 'LegBye'
                    ? editBallForm.extraRuns
                    : editBallForm.extraType === 'Wide'
                      ? editBallForm.additionalRuns
                      : editBallForm.runsOffBat
                }
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (editBallForm.extraType === 'Bye' || editBallForm.extraType === 'LegBye') {
                    setEditBallForm({ ...editBallForm, extraRuns: val, runsOffBat: 0 });
                  } else if (editBallForm.extraType === 'Wide') {
                    setEditBallForm({ ...editBallForm, additionalRuns: val, runsOffBat: 0 });
                  } else {
                    setEditBallForm({ ...editBallForm, runsOffBat: val });
                  }
                }}
                className="input-field"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={editBallForm.isWicket}
              onChange={(e) =>
                setEditBallForm({
                  ...editBallForm,
                  isWicket: e.target.checked,
                  dismissalType:
                    e.target.checked && editBallForm.dismissalType === 'None' ? 'Bowled' : editBallForm.dismissalType
                })
              }
            />
            Wicket fell on this ball
          </label>

          {editBallForm.isWicket && (
            <div>
              <label className="label-text">Dismissal Type</label>
              <select
                value={editBallForm.dismissalType}
                onChange={(e) => setEditBallForm({ ...editBallForm, dismissalType: e.target.value })}
                className="input-field"
              >
                {DISMISSAL_TYPES.map((dt) => (
                  <option key={dt} value={dt}>
                    {dt}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setEditingBall(null)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="btn-glow-emerald">
              Save &amp; Recalculate
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={confirmEndInnings}
        onClose={() => setConfirmEndInnings(false)}
        onConfirm={handleEndInnings}
        title="End Current Innings"
        message={
          activeInnings?.inningsNumber === 1
            ? 'End the 1st innings now and automatically start the 2nd innings chase?'
            : 'End the 2nd innings and calculate the final match result?'
        }
        confirmLabel="End Innings"
        danger={false}
        loading={busy}
      />

      <Modal
        isOpen={confirmCompleteMatch}
        onClose={() => setConfirmCompleteMatch(false)}
        title="Complete Match"
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Finalize this match and save its result to Match History and Player Statistics.
          </p>
          <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={completeAsDraw}
              onChange={(e) => setCompleteAsDraw(e.target.checked)}
            />
            Declare Match as Drawn (no winner)
          </label>
          <div className="flex justify-end gap-2.5 pt-2">
            <button onClick={() => setConfirmCompleteMatch(false)} className="btn-secondary">
              Cancel
            </button>
            <button onClick={handleCompleteMatch} disabled={busy} className="btn-glow-emerald">
              Complete Match
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
