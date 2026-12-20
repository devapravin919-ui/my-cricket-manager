const ActivityLog = require('../models/ActivityLog');

function computeFieldChanges(beforeDoc, afterDoc, fields) {
  const changes = {};
  const parts = [];
  for (const f of fields) {
    const prev = beforeDoc?.[f] ?? '';
    const next = afterDoc?.[f] ?? '';
    const prevStr = prev instanceof Date ? prev.toISOString().slice(0, 10) : String(prev);
    const nextStr = next instanceof Date ? next.toISOString().slice(0, 10) : String(next);
    if (prevStr !== nextStr) {
      const displayPrev = prevStr.length > 40 ? `${prevStr.slice(0, 37)}...` : prevStr || '(empty)';
      const displayNext = nextStr.length > 40 ? `${nextStr.slice(0, 37)}...` : nextStr || '(empty)';
      changes[f] = { from: displayPrev, to: displayNext };
      parts.push(`${f}: ${displayPrev} → ${displayNext}`);
    }
  }
  return {
    changes: parts.length > 0 ? changes : null,
    details: parts.join(' | ').slice(0, 600)
  };
}

async function logActivity({
  actor = null,
  actorRole = '',
  action,
  targetType,
  targetId = '',
  team = null,
  summary,
  changes = null,
  details = ''
}) {
  try {
    await ActivityLog.create({
      actor,
      actorRole,
      action,
      targetType,
      targetId: String(targetId || ''),
      team,
      summary,
      changes,
      details
    });
  } catch (err) {
    console.error('ActivityLog error:', err.message);
  }
}

module.exports = { logActivity, computeFieldChanges };
