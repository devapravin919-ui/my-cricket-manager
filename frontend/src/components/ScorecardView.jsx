import React from 'react';

export default function ScorecardView({ innings, strikerId, nonStrikerId }) {
  if (!innings) return null;

  const extras = innings.extras || {};

  return (
    <div className="space-y-4">
      {/* Batting Scorecard */}
      <div className="glass-cricket-card overflow-hidden">
        <div className="themed-tab-active px-4 py-3.5 text-white flex items-center justify-between">
          <h4 className="font-bold text-sm">
            {innings.battingTeam?.name || `Innings ${innings.inningsNumber}`} — Batting
          </h4>
          <span className="text-sm font-extrabold px-2.5 py-0.5 rounded-lg bg-white/15 backdrop-blur-sm">
            {innings.totalRuns}/{innings.totalWickets} ({innings.oversDisplay} ov)
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="themed-table-head text-left text-xs uppercase tracking-wider border-b">
                <th className="py-2.5 px-4">Batsman</th>
                <th className="py-2.5 px-3">Dismissal</th>
                <th className="py-2.5 px-3 text-right">R</th>
                <th className="py-2.5 px-3 text-right">B</th>
                <th className="py-2.5 px-3 text-right">4s</th>
                <th className="py-2.5 px-3 text-right">6s</th>
                <th className="py-2.5 px-4 text-right">SR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9EFEC] dark:divide-emerald-900/30">
              {(innings.battingScorecard || []).length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-5 text-center text-slate-400 text-xs">
                    No batting records yet
                  </td>
                </tr>
              ) : (
                innings.battingScorecard.map((b) => {
                  const pid = String(b.player?._id || b.player);
                  const isStriker = strikerId && pid === String(strikerId);
                  const isNonStriker = nonStrikerId && pid === String(nonStrikerId);
                  return (
                    <tr
                      key={pid}
                      className={
                        isStriker
                          ? 'themed-surface-highlight'
                          : 'themed-row-hover'
                      }
                    >
                      <td className="py-2.5 px-4 font-semibold text-[#172C24] dark:text-white whitespace-nowrap">
                        {b.player?.fullName || 'Unknown'}
                        {isStriker && (
                          <span className="ml-1.5 themed-accent-text font-extrabold">*</span>
                        )}
                        {isNonStriker && !isStriker && (
                          <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded themed-pill font-bold">
                            Crease
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-500 dark:text-slate-400">
                        {b.isOut ? (
                          b.dismissalText
                        ) : (
                          <span className="themed-accent-text font-semibold">not out</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-extrabold text-[#172C24] dark:text-white">{b.runs}</td>
                      <td className="py-2.5 px-3 text-right text-slate-600 dark:text-slate-300">{b.ballsFaced}</td>
                      <td className="py-2.5 px-3 text-right text-slate-600 dark:text-slate-300">{b.fours}</td>
                      <td className="py-2.5 px-3 text-right text-slate-600 dark:text-slate-300">{b.sixes}</td>
                      <td className="py-2.5 px-4 text-right text-slate-600 dark:text-slate-300">
                        {Number(b.strikeRate || 0).toFixed(1)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="themed-surface-soft px-4 py-2.5 border-t text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center justify-between gap-2">
          <span>
            Extras: <strong className="text-[#172C24] dark:text-white">{extras.total || 0}</strong>{' '}
            (wd {extras.wides || 0}, nb {extras.noBalls || 0}, b {extras.byes || 0}, lb {extras.legByes || 0})
          </span>
          <span>
            Total: <strong className="themed-accent-text">{innings.totalRuns}/{innings.totalWickets}</strong> in {innings.oversDisplay} overs
          </span>
        </div>
      </div>

      {/* Bowling Scorecard */}
      <div className="glass-cricket-card overflow-hidden">
        <div className="scoreboard-hero px-4 py-3 text-white border-b">
          <h4 className="font-bold text-sm">
            {innings.bowlingTeam?.name || 'Bowling'} — Bowling
          </h4>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="themed-table-head text-left text-xs uppercase tracking-wider border-b">
                <th className="py-2.5 px-4">Bowler</th>
                <th className="py-2.5 px-3 text-right">O</th>
                <th className="py-2.5 px-3 text-right">M</th>
                <th className="py-2.5 px-3 text-right">R</th>
                <th className="py-2.5 px-3 text-right">W</th>
                <th className="py-2.5 px-3 text-right">WD</th>
                <th className="py-2.5 px-3 text-right">NB</th>
                <th className="py-2.5 px-4 text-right">Econ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9EFEC] dark:divide-emerald-900/30">
              {(innings.bowlingScorecard || []).length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-5 text-center text-slate-400 text-xs">
                    No bowling records yet
                  </td>
                </tr>
              ) : (
                innings.bowlingScorecard.map((bw) => (
                  <tr key={String(bw.player?._id || bw.player)} className="themed-row-hover">
                    <td className="py-2.5 px-4 font-semibold text-[#172C24] dark:text-white whitespace-nowrap">
                      {bw.player?.fullName || 'Unknown'}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-700 dark:text-slate-300">{bw.overs}</td>
                    <td className="py-2.5 px-3 text-right text-slate-600 dark:text-slate-300">{bw.maidens}</td>
                    <td className="py-2.5 px-3 text-right text-slate-600 dark:text-slate-300">{bw.runsConceded}</td>
                    <td className="py-2.5 px-3 text-right font-extrabold themed-accent-text">{bw.wickets}</td>
                    <td className="py-2.5 px-3 text-right text-slate-500">{bw.wides}</td>
                    <td className="py-2.5 px-3 text-right text-slate-500">{bw.noBalls}</td>
                    <td className="py-2.5 px-4 text-right text-slate-700 dark:text-slate-300">
                      {Number(bw.economy || 0).toFixed(2)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
