import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import {
  Users,
  Shield,
  Trophy,
  Flame,
  PlusCircle,
  Calculator,
  Calendar,
  MapPin,
  ArrowRight,
  Activity,
  Crown,
  Award,
  UserCheck,
  UserPlus,
  LogIn,
  CheckCircle2,
  Edit3,
  Trash2,
  Sparkles,
  Clock,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import CricketBall3D from '../components/CricketBall3D';
import TiltCard from '../components/TiltCard';
import { CricketGroundIllustration, StumpsIcon } from '../components/CricketGroundIllustration';

function getActivityMeta(activity) {
  const text = `${activity?.action || ''} ${activity?.summary || ''}`.toLowerCase();
  if (text.includes('login') || text.includes('logged in')) {
    return {
      icon: LogIn,
      badgeBg: 'bg-sky-100 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300',
    };
  }
  if (text.includes('player') && (text.includes('register') || text.includes('creat') || text.includes('add'))) {
    return {
      icon: UserPlus,
      badgeBg: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300',
    };
  }
  if (text.includes('team')) {
    return {
      icon: Shield,
      badgeBg: 'bg-teal-100 text-teal-700 dark:bg-teal-950/70 dark:text-teal-300',
    };
  }
  if (text.includes('complet') || text.includes('won') || text.includes('finish')) {
    return {
      icon: CheckCircle2,
      badgeBg: 'bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300',
    };
  }
  if (text.includes('match') || text.includes('schedul')) {
    return {
      icon: Trophy,
      badgeBg: 'bg-green-100 text-green-700 dark:bg-green-950/70 dark:text-green-300',
    };
  }
  if (text.includes('score') || text.includes('ball') || text.includes('innings')) {
    return {
      icon: Calculator,
      badgeBg: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300',
    };
  }
  if (text.includes('delet') || text.includes('remov')) {
    return {
      icon: Trash2,
      badgeBg: 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300',
    };
  }
  if (text.includes('updat') || text.includes('edit')) {
    return {
      icon: Edit3,
      badgeBg: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300',
    };
  }
  return {
    icon: Activity,
    badgeBg: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300',
  };
}

function AnimatedCounter({ value }) {
  const numRef = useRef(null);
  const target = Number(value) || 0;

  useEffect(() => {
    const el = numRef.current;
    if (!el) return;
    const obj = { current: 0 };
    const tween = gsap.to(obj, {
      current: target,
      duration: target === 0 ? 0.2 : 1.05,
      ease: 'power2.out',
      onUpdate: () => {
        if (numRef.current) {
          numRef.current.textContent = Math.round(obj.current).toLocaleString();
        }
      },
    });
    return () => tween.kill();
  }, [target]);

  return <span ref={numRef}>{target.toLocaleString()}</span>;
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const { user, hasRole } = useAuth();
  const toast = useToast();
  const rootRef = useRef(null);

  useEffect(() => {
    let active = true;
    api
      .get('/dashboard')
      .then((res) => {
        if (active) setData(res.data);
      })
      .catch(() => {
        toast.error('Failed to load dashboard data.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Subtle entrance motion on transforms only (never hide interactive elements at opacity 0)
  useEffect(() => {
    if (loading || !data || !rootRef.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.dash-stagger',
        { y: 14 },
        {
          y: 0,
          duration: 0.45,
          stagger: 0.055,
          ease: 'power2.out',
          clearProps: 'transform',
        }
      );
    }, rootRef);
    return () => ctx.revert();
  }, [loading, data]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="page-hero-banner rounded-3xl p-8 text-white border flex flex-col items-center justify-center gap-3 min-h-[190px]">
          <div className="w-12 h-12 rounded-full border-4 border-white/30 border-t-white animate-spin" />
          <p className="text-sm font-semibold tracking-wide text-white/90">
            Preparing your cricket pitch &amp; club stats...
          </p>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="glass-cricket-card h-28 animate-pulse bg-white/70 dark:bg-slate-900/70" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="glass-cricket-card h-56 animate-pulse bg-white/70 dark:bg-slate-900/70" />
          ))}
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="glass-cricket-card p-8 text-center space-y-3">
        <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
          Unable to load your dashboard right now.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="btn-glow-emerald text-sm"
        >
          Retry
        </button>
      </div>
    );
  }

  const isAdmin = hasRole('Admin');
  const isSuperAdmin = isAdmin;
  const counts = data.counts || {};
  const displayName = user?.fullName || user?.username || 'Captain';

  const statCards = [
    {
      label: 'Registered Players',
      value: counts.totalPlayers || 0,
      icon: Users,
      iconBg: 'bg-gradient-to-br from-emerald-500 to-green-600 text-white shadow-emerald-500/30',
      ring: 'hover:border-emerald-400/70',
      to: '/players',
    },
    {
      label: 'Total Teams',
      value: counts.totalTeams || 0,
      icon: Shield,
      iconBg: 'bg-gradient-to-br from-teal-500 to-emerald-600 text-white shadow-teal-500/30',
      ring: 'hover:border-teal-400/70',
      to: '/teams',
    },
    {
      label: 'Total Matches',
      value: counts.totalMatches || 0,
      icon: Trophy,
      iconBg: 'bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-amber-500/30',
      ring: 'hover:border-amber-400/70',
      to: '/match-history',
    },
    {
      label: 'Total Runs',
      value: counts.totalRuns || 0,
      icon: Flame,
      iconBg: 'bg-gradient-to-br from-orange-500 to-rose-500 text-white shadow-orange-500/30',
      ring: 'hover:border-orange-400/70',
      to: '/statistics',
    },
    {
      label: 'Total Wickets',
      value: counts.totalWickets || 0,
      icon: StumpsIcon,
      iconBg: 'bg-gradient-to-br from-green-600 to-emerald-800 text-white shadow-green-600/30',
      ring: 'hover:border-green-500/70',
      to: '/statistics',
    },
  ];

  return (
    <div ref={rootRef} className="space-y-6">
      {/* Welcome Header Banner with 3D Rotating Cricket Ball */}
      <section className="dash-stagger page-hero-banner relative overflow-hidden rounded-3xl text-white border">
        {/* Subtle Cricket Ground & Pitch Lines Backdrop */}
        <svg
          className="absolute inset-0 w-full h-full opacity-15 pointer-events-none"
          viewBox="0 0 900 280"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <ellipse cx="700" cy="140" rx="320" ry="210" stroke="#a7f3d0" strokeWidth="2" fill="none" />
          <ellipse cx="700" cy="140" rx="220" ry="140" stroke="#6ee7b7" strokeWidth="1.5" strokeDasharray="8 6" fill="none" />
          <rect x="650" y="95" width="100" height="90" rx="6" stroke="#d1fae5" strokeWidth="1.5" fill="rgba(255,255,255,0.06)" />
          <line x1="650" y1="115" x2="750" y2="115" stroke="#ecfdf5" strokeWidth="1.2" />
          <line x1="650" y1="165" x2="750" y2="165" stroke="#ecfdf5" strokeWidth="1.2" />
        </svg>

        {/* Subtle Floating Stadium Particles */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
          <span className="cricket-particle absolute top-6 left-[28%] w-2 h-2 rounded-full bg-emerald-300/60" />
          <span className="cricket-particle absolute bottom-8 left-[45%] w-2.5 h-2.5 rounded-full bg-lime-200/50" style={{ animationDelay: '1.4s' }} />
          <span className="cricket-particle absolute top-10 right-[26%] w-2 h-2 rounded-full bg-amber-300/50" style={{ animationDelay: '2.6s' }} />
          <span className="cricket-particle absolute bottom-6 right-[14%] w-1.5 h-1.5 rounded-full bg-white/50" style={{ animationDelay: '3.4s' }} />
        </div>

        <div className="relative z-10 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-xs font-semibold text-white/90">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>Welcome back, <strong className="text-white">{displayName}</strong></span>
              <span className="px-2 py-0.5 rounded-full bg-white/25 text-[10px] font-bold uppercase tracking-wider">
                {user?.role || 'Player'}
              </span>
            </div>

            <div>
              <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white drop-shadow-sm">
                My Cricket Manager
              </h1>
              <p className="text-white/90 text-sm sm:text-base font-medium mt-1">
                Your Local Cricket Match Hub
              </p>
            </div>

            <div className="pt-1 flex flex-wrap items-center gap-3">
              {isAdmin && (
                <Link
                  to="/create-match"
                  className="btn-glow-emerald px-5 py-2.5 text-sm border border-white/30"
                >
                  <PlusCircle className="w-4 h-4" /> New Match
                </Link>
              )}
              <Link
                to="/score-calculator"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm bg-white text-slate-900 hover:bg-white/90 transition-colors shadow-lg"
              >
                <Calculator className="w-4 h-4 themed-accent-text" /> {isAdmin ? 'Live Scorer' : 'Live Scores'}
              </Link>
              {isAdmin && (
                <Link
                  to="/users"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-sm bg-black/25 hover:bg-black/35 text-white border border-white/20 transition-colors"
                >
                  <UserCheck className="w-4 h-4 text-white/90" /> Manage Users
                </Link>
              )}
            </div>
          </div>

          {/* Interactive 3D Cricket Ball */}
          <div className="flex items-center justify-center md:justify-end shrink-0">
            <div className="relative flex items-center justify-center">
              <div className="absolute inset-3 rounded-full bg-emerald-400/20 blur-2xl pointer-events-none" />
              <CricketBall3D className="w-36 h-36 sm:w-44 sm:h-44" />
            </div>
          </div>
        </div>
      </section>

      {/* 5 Floating 3D Statistics Cards */}
      <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <TiltCard key={card.label} className="dash-stagger">
              <Link
                to={card.to}
                className="glass-cricket-card p-4 sm:p-5 flex flex-col justify-between gap-3 h-full transition-shadow hover:shadow-xl"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 leading-tight">
                    {card.label}
                  </span>
                  <div className="themed-icon-badge w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                </div>
                <div className="flex items-baseline justify-between">
                  <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                    <AnimatedCounter value={card.value} />
                  </p>
                  <ArrowRight className="w-4 h-4 themed-accent-text opacity-75" />
                </div>
              </Link>
            </TiltCard>
          );
        })}
      </section>

      {/* Super Admin / Admin Club Overview */}
      {isSuperAdmin && data.usersByRole && (
        <section className="dash-stagger glass-cricket-card p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="themed-pill border w-10 h-10 rounded-xl flex items-center justify-center">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-sm text-slate-900 dark:text-white">System &amp; User Overview</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Total Users: <strong>{counts.totalUsers || 0}</strong> &bull; Active Sessions:{' '}
                <strong>{counts.activeSessions || 0}</strong>
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {Object.entries(data.usersByRole).map(([r, cnt]) => (
              <span
                key={r}
                className="themed-surface-soft px-3 py-1.5 rounded-xl border text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                {r}: <span className="themed-accent-text">{cnt}</span>
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Recent Matches Local Scoreboard */}
      <section className="dash-stagger glass-cricket-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Trophy className="w-5 h-5 themed-accent-text" />
              Recent Matches
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Latest neighbourhood &amp; club fixtures from your scoreboard
            </p>
          </div>
          <Link
            to="/match-history"
            className="themed-pill border inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors"
          >
            View All <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {(data.recentMatches || []).length === 0 ? (
          <div className="themed-surface-soft py-8 px-4 rounded-2xl border border-dashed flex flex-col items-center text-center gap-3">
            <CricketGroundIllustration className="w-48 h-36" />
            <div className="space-y-1 max-w-md">
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
                The Pitch is Ready!
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No matches have been played or scheduled yet. Set up your local teams and kick off your first match.
              </p>
            </div>
            {isAdmin && (
              <Link to="/create-match" className="btn-glow-emerald text-sm mt-1">
                <PlusCircle className="w-4 h-4" /> Create Your First Match
              </Link>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.recentMatches.map((m) => {
              const inn1 = m.inningsSummary?.find((i) => i.inningsNumber === 1);
              const inn2 = m.inningsSummary?.find((i) => i.inningsNumber === 2);
              const isLive = m.status === 'Live';
              const isCompleted = m.status === 'Completed';

              return (
                <TiltCard key={m._id} maxTilt={4}>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() =>
                      isCompleted
                        ? navigate(`/match-history?match=${m._id}`)
                        : navigate(`/score-calculator?match=${m._id}`)
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        isCompleted
                          ? navigate(`/match-history?match=${m._id}`)
                          : navigate(`/score-calculator?match=${m._id}`);
                      }
                    }}
                    className="glass-cricket-card cursor-pointer h-full p-4 hover:shadow-lg transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2.5">
                        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wide">
                          {m.matchId} &bull; {m.totalOvers} Overs
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                            isLive
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                              : isCompleted
                                ? 'themed-pill border'
                                : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                          }`}
                        >
                          {isLive && <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping" />}
                          {m.status}
                        </span>
                      </div>

                      <h3 className="font-bold text-slate-900 dark:text-white text-sm truncate mb-3">
                        {m.matchName}
                      </h3>

                      <div className="space-y-2 text-sm">
                        {[m.teamA, m.teamB].map((team, idx) => {
                          const inn = [inn1, inn2].find((i) => i && String(i.battingTeam) === String(team?._id));
                          const isWinner =
                            m.result?.winnerTeam && String(m.result.winnerTeam) === String(team?._id);
                          return (
                            <div
                              key={team?._id || idx}
                              className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border ${
                                isWinner
                                  ? 'themed-surface-highlight'
                                  : 'themed-surface-soft'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <Avatar src={team?.logo} name={team?.name || 'Team'} size="xs" square />
                                <span className="font-semibold text-slate-800 dark:text-slate-100 truncate text-xs sm:text-sm">
                                  {team?.name || 'TBD'}
                                </span>
                                {isWinner && <Trophy className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                              </div>
                              {inn ? (
                                <span className="font-extrabold text-slate-900 dark:text-white text-xs sm:text-sm shrink-0">
                                  {inn.totalRuns}/{inn.totalWickets}{' '}
                                  <span className="font-medium text-slate-500 dark:text-slate-400 text-[11px]">
                                    ({inn.oversDisplay})
                                  </span>
                                </span>
                              ) : (
                                <span className="text-[11px] font-medium text-slate-400 shrink-0">
                                  {isCompleted ? 'Did not bat' : 'Pending'}
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-slate-200/70 dark:border-slate-800 space-y-1.5">
                      {m.result?.marginText && (
                        <p className="text-xs font-bold themed-accent-text truncate">
                          {m.result.marginText}
                        </p>
                      )}
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="flex items-center gap-1 truncate">
                          <MapPin className="w-3 h-3 themed-accent-text shrink-0" /> {m.ground}
                        </span>
                        <span className="flex items-center gap-1 shrink-0">
                          <Calendar className="w-3 h-3 themed-accent-text shrink-0" />{' '}
                          {new Date(m.matchDate).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </div>
                </TiltCard>
              );
            })}
          </div>
        )}
      </section>

      {/* Top 5 Batsmen, Top 5 Bowlers & Saved Change History */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Top 5 Batsmen */}
        <div className="dash-stagger glass-cricket-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-base sm:text-lg text-slate-900 dark:text-white flex items-center gap-2">
              <Crown className="w-5 h-5 text-amber-500" />
              Top 5 Batsmen
            </h2>
            <Link to="/statistics" className="text-xs font-bold themed-accent-text hover:underline">
              Full Stats
            </Link>
          </div>

          {(data.topBatsmen || []).length === 0 ? (
            <div className="py-8 text-center space-y-2 text-slate-500 dark:text-slate-400">
              <Flame className="w-8 h-8 mx-auto themed-accent-text opacity-50" />
              <p className="text-xs">Complete a match to view top batsmen.</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {data.topBatsmen.map((entry, idx) => {
                const isFirst = idx === 0;
                return (
                  <div
                    key={entry.player._id}
                    className={`flex items-center justify-between gap-3 p-3 rounded-2xl border transition-colors ${
                      isFirst
                        ? 'themed-surface-highlight shadow-sm'
                        : 'themed-surface-soft'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${
                          isFirst
                            ? 'bg-amber-400 text-amber-950 shadow-sm'
                            : 'themed-pill border'
                        }`}
                      >
                        {isFirst ? <Crown className="w-3.5 h-3.5" /> : idx + 1}
                      </span>
                      <Avatar src={entry.player.profilePhoto} name={entry.player.fullName} size="sm" />
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                          {entry.player.fullName}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {entry.batting.totalMatches} M &bull; Avg {entry.batting.battingAverage} &bull; SR{' '}
                          {entry.batting.strikeRate}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-extrabold themed-accent-text">
                        {entry.batting.totalRuns}
                      </p>
                      <p className="text-[10px] font-semibold uppercase text-slate-400">Runs</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Top 5 Bowlers */}
        <div className="dash-stagger glass-cricket-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-base sm:text-lg text-slate-900 dark:text-white flex items-center gap-2">
              <Award className="w-5 h-5 themed-accent-text" />
              Top 5 Bowlers
            </h2>
            <Link to="/statistics" className="text-xs font-bold themed-accent-text hover:underline">
              Full Stats
            </Link>
          </div>

          {(data.topBowlers || []).length === 0 ? (
            <div className="py-8 text-center space-y-2 text-slate-500 dark:text-slate-400">
              <StumpsIcon className="w-8 h-8 mx-auto themed-accent-text opacity-50" />
              <p className="text-xs">Complete a match to view top bowlers.</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {data.topBowlers.map((entry, idx) => {
                const isFirst = idx === 0;
                return (
                  <div
                    key={entry.player._id}
                    className={`flex items-center justify-between gap-3 p-3 rounded-2xl border transition-colors ${
                      isFirst
                        ? 'themed-surface-highlight shadow-sm'
                        : 'themed-surface-soft'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${
                          isFirst
                            ? 'themed-tab-active'
                            : 'themed-pill border'
                        }`}
                      >
                        {isFirst ? <Award className="w-3.5 h-3.5" /> : idx + 1}
                      </span>
                      <Avatar src={entry.player.profilePhoto} name={entry.player.fullName} size="sm" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                            {entry.player.fullName}
                          </p>
                          {isFirst && (
                            <span className="themed-tab-active px-1.5 py-0.5 rounded text-[9px] font-bold uppercase">
                              Ace
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {entry.bowling.totalOvers} Ov &bull; Econ {entry.bowling.economyRate} &bull; Best{' '}
                          {entry.bowling.bestBowlingFigures}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-extrabold themed-accent-text">
                        {entry.bowling.totalWickets}
                      </p>
                      <p className="text-[10px] font-semibold uppercase text-slate-400">Wkts</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Saved Change History Timeline */}
        <div className="dash-stagger glass-cricket-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-base sm:text-lg text-slate-900 dark:text-white flex items-center gap-2">
              <Activity className="w-5 h-5 themed-accent-text" />
              Saved Change History
            </h2>
            <span className="themed-pill border text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full">
              Live DB
            </span>
          </div>

          {(data.recentActivities || []).length === 0 ? (
            <div className="py-8 text-center space-y-2 text-slate-500 dark:text-slate-400">
              <Clock className="w-8 h-8 mx-auto themed-accent-text opacity-50" />
              <p className="text-xs">No changes saved yet.</p>
            </div>
          ) : (
            <div className="themed-timeline-line relative pl-4 space-y-3 max-h-[340px] overflow-y-auto pr-1 before:content-[''] before:absolute before:left-[15px] before:top-2 before:bottom-2 before:w-0.5">
              {data.recentActivities.map((a) => {
                const { icon: ActionIcon, badgeBg } = getActivityMeta(a);
                return (
                  <div key={a._id} className="relative pl-5">
                    <span
                      className={`absolute -left-[9px] top-1.5 w-6 h-6 rounded-full flex items-center justify-center ring-4 ring-white dark:ring-slate-900 ${badgeBg}`}
                    >
                      <ActionIcon className="w-3 h-3" />
                    </span>
                    <div className="themed-surface-soft p-2.5 rounded-xl border text-xs space-y-1">
                      <p className="font-bold text-slate-800 dark:text-slate-100 leading-snug">
                        {a.summary}
                      </p>
                      {a.details && (
                        <p className="text-[11px] themed-accent-text break-words">
                          {a.details}
                        </p>
                      )}
                      <div className="flex items-center justify-between text-[10px] text-slate-400 pt-0.5">
                        <span className="truncate">
                          {a.actor?.fullName ? `By ${a.actor.fullName}` : 'System'}
                        </span>
                        <span className="shrink-0">{new Date(a.createdAt).toLocaleString()}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
