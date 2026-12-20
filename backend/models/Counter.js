const mongoose = require('mongoose');

const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 }
});

const Counter = mongoose.model('Counter', counterSchema);

/**
 * Generate next sequential formatted ID like PLY-0001, TEAM-0001, MAT-0001.
 */
async function getNextSequenceId(key, prefix, padLength = 4) {
  const counter = await Counter.findByIdAndUpdate(
    key,
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return `${prefix}-${String(counter.seq).padStart(padLength, '0')}`;
}

module.exports = { Counter, getNextSequenceId };
