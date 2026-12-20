import React, { useEffect, useMemo, useState } from 'react';
import {
  Trophy,
  Flame,
  Award,
  Search,
  BarChart3,
  Crown,
  Zap,
  ArrowLeftRight
} from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import Modal from '../components/Modal';
import PageHeader from '../components/PageHeader';
import TiltCard from '../components/TiltCard';
import AnimatedCounter from '../components/AnimatedCounter';
import { StumpsIcon } from '../components/CricketGroundIllustration';

const LEADERBOARD_TABS = [
  { id: 'topRunScorers', label: 'Top Run Scorers' },
  { id: 'topWicketTakers', label: 'Top Wicket Takers' },
  { id: 'highestIndividualScores', label: 'Highest Scores' },
  { id: 'bestBattingStrikeRates', label: 'Best Strike Rates' },
  { id: 'bestBowlingEconomy', label: 'Best Economy' },
  { id: 'mostFours', label: 'Most Fours' },
  { id: 'mostSixes', label: 'Most Sixes' }
];

export default function Statistics() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeBoard, setActiveBoard] = useState('topRunScorers');
  const [statsView, setStatsView] = useState('batting');
  const [search, setSearch] = useState('');
  const [selectedPlayerPerf, setSelectedPlayerPerf] = useState(null);
  const [compareA, setCompareA] = useState('');
  const [compareB, setCompareB] = useState('');
  const { showToast } = useToast();

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const res = await api.get('/statistics');
        setData(res.data);
        const list = res.data?.players || [];
        if (list.length >= 1) setCompareA(list[0].player._id);
        if (list.length >= 2) setCompareB(list[1].player._id);
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const allPlayers = data?.players || [];
  const top5Batsmen = useMemo(
    () => (data?.leaderboards?.topRunScorers || []).slice(0, 5),
    [data]
  );
  const top5Bowlers = useMemo(
    () => (data?.leaderboards?.topWicketTakers || []).slice(0, 5),
    [data]
  );

  const highlights = useMemo(() => {
    const topBat = top5Batsmen[0];
    const topBowl = top5Bowlers[0];
    const bestAvgEntry = [...allPlayers]
      .filter((e) => (e.batting?.totalInnings || 0) > 0)
      .sort((a, b) => Number(b.batting.battingAverage || 0) - Number(a.batting.battingAverage || 0))[0];
    const bestEconEntry = (data?.leaderboards?.bestBowlingEconomy || [])[0];
    const bestSrEntry = (data?.leaderboards?.bestBattingStrikeRates || [])[0];
    return { topBat, topBowl, bestAvgEntry, bestEconEntry, bestSrEntry };
  }, [allPlayers, top5Batsmen, top5Bowlers, data]);

  const compareEntryA = allPlayers.find((e) => e.player._id === compareA);
  const compareEntryB = allPlayers.find((e) => e.player._id === compareB);

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="h-32 rounded-3xl bg-gradient-to-r from-[#172C24] to-[#087B50] animate-pulse opacity-80" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-28 rounded-2xl glass-cricket-card animate-pulse" />
          ))}
        </div>
        <div className="h-72 rounded-2xl glass-cricket-card animate-pulse" />
      </div>
    );
  }

  const leaderList = data?.leaderboards?.[activeBoard] || [];
  const filteredPlayers = allPlayers.filter((entry) =>
    entry.player.fullName.toLowerCase().includes(search.toLowerCase())
  );

  const maxRuns = Math.max(1, ...top5Batsmen.map((e) => e.batting.totalRuns || 0));
  const maxWickets = Math.max(1, ...top5Bowlers.map((e) => e.bowling.totalWickets || 0));

  const renderLeaderboardMetric = (entry) => {
    switch (activeBoard) {
      case 'topRunScorers':
        return `${entry.batting.totalRuns} runs`;
      case 'topWicketTakers':
        return `${entry.bowling.totalWickets} wkts`;
      case 'highestIndividualScores':
        return `${entry.batting.highestScoreDisplay}`;
      case 'bestBattingStrikeRates':
        return `SR ${entry.batting.strikeRate}`;
      case 'bestBowlingEconomy':
        return `Econ ${entry.bowling.economyRate}`;
      case 'mostFours':
        return `${entry.batting.totalFours} fours`;
      case 'mostSixes':
        return `${entry.batting.totalSixes} sixes`;
      default:
        return '';
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Player Statistics & Performance Analytics"
        subtitle={`Real club leaderboards, charts, and head-to-head comparisons from ${
          data?.totals?.completedMatchesCount || 0
        } completed match(es)`}
        breadcrumb="Player Statistics"
        badge="Live Analytics"
        icon={BarChart3}
        showBall
      />

      {/* Analytics KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <TiltCard maxTilt={5}>
          <div className="glass-cricket-card p-4 h-full flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Runs</span>
              <Flame className="w-4 h-4 themed-accent-text" />
            </div>
            <p className="text-2xl font-extrabold text-[#172C24] dark:text-white mt-2">
              <AnimatedCounter value={data?.totals?.totalRuns || 0} />
            </p>
          </div>
        </TiltCard>

        <TiltCard maxTilt={5}>
          <div className="glass-cricket-card p-4 h-full flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Wickets</span>
              <StumpsIcon className="w-4 h-4 themed-accent-text" />
            </div>
            <p className="text-2xl font-extrabold text-[#172C24] dark:text-white mt-2">
              <AnimatedCounter value={data?.totals?.totalWickets || 0} />
            </p>
          </div>
        </TiltCard>

        <TiltCard maxTilt={5}>
          <div className="glass-cricket-card p-4 h-full flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Best Bat Avg</span>
              <Trophy className="w-4 h-4 text-[#F2B544]" />
            </div>
            <p className="text-2xl font-extrabold themed-accent-text mt-2">
              {highlights.bestAvgEntry ? highlights.bestAvgEntry.batting.battingAverage : '0'}
            </p>
            <p className="text-[11px] text-slate-500 truncate">
              {highlights.bestAvgEntry?.player.fullName || 'No data yet'}
            </p>
          </div>
        </TiltCard>

        <TiltCard maxTilt={5}>
          <div className="glass-cricket-card p-4 h-full flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Top Strike Rate</span>
              <Zap className="w-4 h-4 text-[#F2B544]" />
            </div>
            <p className="text-2xl font-extrabold text-[#172C24] dark:text-white mt-2">
              {highlights.bestSrEntry ? highlights.bestSrEntry.batting.strikeRate : '0'}
            </p>
            <p className="text-[11px] text-slate-500 truncate">
              {highlights.bestSrEntry?.player.fullName || 'No data yet'}
            </p>
          </div>
        </TiltCard>

        <TiltCard maxTilt={5}>
          <div className="glass-cricket-card p-4 h-full flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Highest Scorer</span>
              <Crown className="w-4 h-4 text-[#F2B544]" />
            </div>
            <p className="text-2xl font-extrabold themed-accent-text mt-2">
              {highlights.topBat ? `${highlights.topBat.batting.totalRuns} R` : '0 R'}
            </p>
            <p className="text-[11px] text-slate-500 truncate">
              {highlights.topBat?.player.fullName || 'No data yet'}
            </p>
          </div>
        </TiltCard>

        <TiltCard maxTilt={5}>
          <div className="glass-cricket-card p-4 h-full flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Best Economy</span>
              <Award className="w-4 h-4 themed-accent-text" />
            </div>
            <p className="text-2xl font-extrabold text-[#172C24] dark:text-white mt-2">
              {highlights.bestEconEntry ? highlights.bestEconEntry.bowling.economyRate : '0'}
            </p>
            <p className="text-[11px] text-slate-500 truncate">
              {highlights.bestEconEntry?.player.fullName || 'No data yet'}
            </p>
          </div>
        </TiltCard>
      </div>

      {/* Top 5 Batsmen & Top 5 Bowlers Interactive Charts + Spotlights */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-cricket-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-[#172C24] dark:text-white flex items-center gap-2">
              <Crown className="w-5 h-5 text-[#F2B544]" /> Top 5 Batsmen (Runs Chart)
            </h2>
            <span className="text-[11px] font-bold themed-accent-text">
              Sorted by Total Runs
            </span>
          </div>
          {top5Batsmen.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              Complete a match to visualize top run scorers.
            </p>
          ) : (
            <div className="space-y-3">
              {top5Batsmen.map((entry, idx) => {
                const pct = Math.max(8, Math.round(((entry.batting.totalRuns || 0) / maxRuns) * 100));
                return (
                  <div
                    key={entry.player._id}
                    onClick={() => setSelectedPlayerPerf(entry)}
                    className="cursor-pointer group space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-extrabold shrink-0 ${
                            idx === 0
                              ? 'bg-[#F2B544] text-[#172C24]'
                              : 'themed-pill border'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <Avatar src={entry.player.profilePhoto} name={entry.player.fullName} size="xs" />
                        <span className="font-bold text-[#172C24] dark:text-white truncate">
                          {entry.player.fullName}
                        </span>
                      </div>
                      <span className="font-extrabold themed-accent-text shrink-0">
                        {entry.batting.totalRuns} R{' '}
                        <span className="text-[10px] font-medium text-slate-400">
                          (SR {entry.batting.strikeRate})
                        </span>
                      </span>
                    </div>
                    <div className="themed-surface-soft h-2.5 w-full rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-700 ${
                          idx === 0 ? 'themed-chart-bar-top' : 'themed-chart-bar'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="glass-cricket-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-[#172C24] dark:text-white flex items-center gap-2">
              <Award className="w-5 h-5 themed-accent-text" /> Top 5 Bowlers (Wickets Chart)
            </h2>
            <span className="text-[11px] font-bold themed-accent-text">
              Sorted by Total Wickets
            </span>
          </div>
          {top5Bowlers.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              Complete a match to visualize top wicket takers.
            </p>
          ) : (
            <div className="space-y-3">
              {top5Bowlers.map((entry, idx) => {
                const pct = Math.max(8, Math.round(((entry.bowling.totalWickets || 0) / maxWickets) * 100));
                return (
                  <div
                    key={entry.player._id}
                    onClick={() => setSelectedPlayerPerf(entry)}
                    className="cursor-pointer group space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-extrabold shrink-0 ${
                            idx === 0
                              ? 'themed-tab-active'
                              : 'themed-pill border'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <Avatar src={entry.player.profilePhoto} name={entry.player.fullName} size="xs" />
                        <span className="font-bold text-[#172C24] dark:text-white truncate">
                          {entry.player.fullName}
                        </span>
                      </div>
                      <span className="font-extrabold themed-accent-text shrink-0">
                        {entry.bowling.totalWickets} W{' '}
                        <span className="text-[10px] font-medium text-slate-400">
                          (Econ {entry.bowling.economyRate})
                        </span>
                      </span>
                    </div>
                    <div className="themed-surface-soft h-2.5 w-full rounded-full overflow-hidden">
                      <div
                        className="themed-chart-bar-top h-full rounded-full transition-all duration-700"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Interactive Player Comparison */}
      <div className="glass-cricket-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-[#172C24] dark:text-white flex items-center gap-2">
              <ArrowLeftRight className="w-5 h-5 themed-accent-text" /> Player Comparison
            </h2>
            <p className="text-xs text-slate-500">
              Compare any two registered club players head-to-head using actual match records
            </p>
          </div>
          {allPlayers.length >= 2 && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={compareA}
                onChange={(e) => setCompareA(e.target.value)}
                className="input-field py-2 text-xs font-semibold w-44"
              >
                {allPlayers.map((e) => (
                  <option key={e.player._id} value={e.player._id}>
                    {e.player.fullName}
                  </option>
                ))}
              </select>
              <span className="text-xs font-black themed-accent-text px-1">VS</span>
              <select
                value={compareB}
                onChange={(e) => setCompareB(e.target.value)}
                className="input-field py-2 text-xs font-semibold w-44"
              >
                {allPlayers.map((e) => (
                  <option key={e.player._id} value={e.player._id}>
                    {e.player.fullName}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {allPlayers.length < 2 ? (
          <p className="text-xs text-slate-500 py-4 text-center">
            Register at least two players to compare career statistics side-by-side.
          </p>
        ) : compareEntryA && compareEntryB ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[compareEntryA, compareEntryB].map((entry, idx) => (
              <div
                key={`${entry.player._id}-${idx}`}
                className="themed-surface-soft p-4 rounded-2xl border space-y-3"
              >
                <div className="flex items-center gap-3">
                  <Avatar src={entry.player.profilePhoto} name={entry.player.fullName} size="md" />
                  <div>
                    <p className="font-extrabold text-sm text-[#172C24] dark:text-white">
                      {entry.player.fullName}
                    </p>
                    <p className="text-xs themed-accent-text font-semibold">
                      {entry.player.playingRole}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 text-center text-xs">
                  {[
                    ['Matches', entry.batting.totalMatches],
                    ['Runs', entry.batting.totalRuns],
                    ['HS', entry.batting.highestScoreDisplay],
                    ['Bat Avg', entry.batting.battingAverage],
                    ['Strike Rate', entry.batting.strikeRate],
                    ['4s / 6s', `${entry.batting.totalFours}/${entry.batting.totalSixes}`],
                    ['Wickets', entry.bowling.totalWickets],
                    ['Econ', entry.bowling.economyRate]
                  ].map(([k, v]) => (
                    <div key={k} className="p-2 rounded-xl bg-white dark:bg-[#0D1F18]">
                      <p className="text-[10px] text-slate-400 font-semibold uppercase">{k}</p>
                      <p className="font-extrabold text-[#172C24] dark:text-white mt-0.5">{v}</p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      {/* Leaderboards Section */}
      <div className="glass-cricket-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Trophy className="w-5 h-5 text-[#F2B544]" />
          <h2 className="text-lg font-extrabold text-[#172C24] dark:text-white">Club Leaderboards</h2>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {LEADERBOARD_TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveBoard(t.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                activeBoard === t.id
                  ? 'themed-tab-active'
                  : 'themed-surface-soft border text-[#172C24] dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {leaderList.length === 0 ? (
          <p className="text-sm text-slate-500 py-8 text-center">
            No leaderboard data yet. Complete a match in the Score Calculator to populate stats.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {leaderList.map((entry, idx) => (
              <div
                key={entry.player._id}
                onClick={() => setSelectedPlayerPerf(entry)}
                className="themed-surface-soft themed-row-hover cursor-pointer flex items-center justify-between p-3.5 rounded-2xl border transition-all"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-full text-xs font-black flex items-center justify-center shrink-0 ${
                      idx === 0
                        ? 'bg-[#F2B544] text-[#172C24]'
                        : idx === 1
                          ? 'bg-slate-300 text-slate-900'
                          : idx === 2
                            ? 'bg-amber-700 text-white'
                            : 'themed-pill border'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <Avatar src={entry.player.profilePhoto} name={entry.player.fullName} size="sm" />
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-[#172C24] dark:text-white truncate">
                      {entry.player.fullName}
                    </p>
                    <p className="text-[11px] text-slate-500">{entry.player.playingRole}</p>
                  </div>
                </div>
                <span className="font-extrabold text-sm themed-accent-text shrink-0 ml-2">
                  {renderLeaderboardMetric(entry)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Full Batting / Bowling Statistics Table */}
      <div className="glass-cricket-card overflow-hidden">
        <div className="p-4 border-b border-slate-200/70 dark:border-emerald-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex gap-2">
            <button
              onClick={() => setStatsView('batting')}
              className={`px-4 py-2 rounded-xl text-xs font-bold ${
                statsView === 'batting'
                  ? 'themed-tab-active'
                  : 'themed-surface-soft border text-[#172C24] dark:text-slate-300'
              }`}
            >
              Batting Statistics
            </button>
            <button
              onClick={() => setStatsView('bowling')}
              className={`px-4 py-2 rounded-xl text-xs font-bold ${
                statsView === 'bowling'
                  ? 'themed-tab-active'
                  : 'themed-surface-soft border text-[#172C24] dark:text-slate-300'
              }`}
            >
              Bowling Statistics
            </button>
          </div>
          <div className="relative sm:w-64">
            <Search className="w-4 h-4 themed-accent-text absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter player..."
              className="input-field pl-9 py-2 text-xs"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          {statsView === 'batting' ? (
            <table className="w-full text-sm">
              <thead>
                <tr className="themed-table-head text-left text-xs uppercase tracking-wider border-b">
                  <th className="py-3 px-4">Player</th>
                  <th className="py-3 px-2.5 text-right">Mat</th>
                  <th className="py-3 px-2.5 text-right">Inn</th>
                  <th className="py-3 px-2.5 text-right">NO</th>
                  <th className="py-3 px-2.5 text-right">Runs</th>
                  <th className="py-3 px-2.5 text-right">HS</th>
                  <th className="py-3 px-2.5 text-right">Avg</th>
                  <th className="py-3 px-2.5 text-right">SR</th>
                  <th className="py-3 px-2.5 text-right">50s</th>
                  <th className="py-3 px-2.5 text-right">100s</th>
                  <th className="py-3 px-2.5 text-right">4s</th>
                  <th className="py-3 px-4 text-right">6s</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-emerald-900/30">
                {filteredPlayers.map((entry) => {
                  const b = entry.batting;
                  return (
                    <tr
                      key={entry.player._id}
                      onClick={() => setSelectedPlayerPerf(entry)}
                      className="themed-row-hover cursor-pointer"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <Avatar src={entry.player.profilePhoto} name={entry.player.fullName} size="xs" />
                          <div>
                            <p className="font-bold text-[#172C24] dark:text-white">{entry.player.fullName}</p>
                            <p className="text-[11px] text-slate-500">{entry.player.playingRole}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-2.5 text-right">{b.totalMatches}</td>
                      <td className="py-3 px-2.5 text-right">{b.totalInnings}</td>
                      <td className="py-3 px-2.5 text-right">{b.notOuts}</td>
                      <td className="py-3 px-2.5 text-right font-extrabold themed-accent-text">
                        {b.totalRuns}
                      </td>
                      <td className="py-3 px-2.5 text-right font-semibold">{b.highestScoreDisplay}</td>
                      <td className="py-3 px-2.5 text-right">{b.battingAverage}</td>
                      <td className="py-3 px-2.5 text-right">{b.strikeRate}</td>
                      <td className="py-3 px-2.5 text-right">{b.halfCenturies}</td>
                      <td className="py-3 px-2.5 text-right">{b.centuries}</td>
                      <td className="py-3 px-2.5 text-right">{b.totalFours}</td>
                      <td className="py-3 px-4 text-right">{b.totalSixes}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="themed-table-head text-left text-xs uppercase tracking-wider border-b">
                  <th className="py-3 px-4">Player</th>
                  <th className="py-3 px-3 text-right">Mat</th>
                  <th className="py-3 px-3 text-right">Overs</th>
                  <th className="py-3 px-3 text-right">Maidens</th>
                  <th className="py-3 px-3 text-right">Runs</th>
                  <th className="py-3 px-3 text-right">Wickets</th>
                  <th className="py-3 px-3 text-right">Best</th>
                  <th className="py-3 px-3 text-right">Avg</th>
                  <th className="py-3 px-4 text-right">Economy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-emerald-900/30">
                {filteredPlayers.map((entry) => {
                  const bw = entry.bowling;
                  return (
                    <tr
                      key={entry.player._id}
                      onClick={() => setSelectedPlayerPerf(entry)}
                      className="themed-row-hover cursor-pointer"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <Avatar src={entry.player.profilePhoto} name={entry.player.fullName} size="xs" />
                          <div>
                            <p className="font-bold text-[#172C24] dark:text-white">{entry.player.fullName}</p>
                            <p className="text-[11px] text-slate-500">{entry.player.bowlingStyle}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right">{bw.totalMatches}</td>
                      <td className="py-3 px-3 text-right">{bw.totalOvers}</td>
                      <td className="py-3 px-3 text-right">{bw.totalMaidens}</td>
                      <td className="py-3 px-3 text-right">{bw.totalRunsConceded}</td>
                      <td className="py-3 px-3 text-right font-extrabold themed-accent-text">
                        {bw.totalWickets}
                      </td>
                      <td className="py-3 px-3 text-right font-semibold">{bw.bestBowlingFigures}</td>
                      <td className="py-3 px-3 text-right">{bw.bowlingAverage}</td>
                      <td className="py-3 px-4 text-right">{bw.economyRate}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Previous Match Performances Modal */}
      <Modal
        isOpen={Boolean(selectedPlayerPerf)}
        onClose={() => setSelectedPlayerPerf(null)}
        title={`${selectedPlayerPerf?.player?.fullName || ''} — Match Performances`}
        subtitle={`${selectedPlayerPerf?.player?.playingRole || ''} • ${selectedPlayerPerf?.player?.playerId || ''}`}
      >
        {selectedPlayerPerf && (
          <div className="space-y-3">
            {selectedPlayerPerf.performances.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">No completed match performances yet.</p>
            ) : (
              selectedPlayerPerf.performances.map((perf, i) => (
                <div
                  key={i}
                  className="p-3.5 rounded-xl border border-[#E9EFEC] dark:border-emerald-900/40 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <p className="font-bold text-sm text-[#172C24] dark:text-white">{perf.matchName}</p>
                    <p className="text-slate-500">
                      {new Date(perf.matchDate).toLocaleDateString()} &bull; {perf.teamA} vs {perf.teamB}
                    </p>
                    {perf.marginText && (
                      <p className="text-[#087B50] dark:text-[#13A875] font-semibold mt-0.5">{perf.marginText}</p>
                    )}
                  </div>
                  <div className="flex gap-2 font-bold">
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
              ))
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
