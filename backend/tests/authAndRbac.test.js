require('dotenv').config();
const assert = require('assert');
const mongoose = require('mongoose');
const express = require('express');
const cookieParser = require('cookie-parser');

const authRoutes = require('../routes/authRoutes');
const profileRoutes = require('../routes/profileRoutes');
const userRoutes = require('../routes/userRoutes');
const playerRoutes = require('../routes/playerRoutes');
const teamRoutes = require('../routes/teamRoutes');
const matchRoutes = require('../routes/matchRoutes');
const scoringRoutes = require('../routes/scoringRoutes');
const statsRoutes = require('../routes/statsRoutes');

const User = require('../models/User');
const Session = require('../models/Session');
const ActivityLog = require('../models/ActivityLog');
const Notification = require('../models/Notification');
const Team = require('../models/Team');
const Player = require('../models/Player');
const Match = require('../models/Match');
const Innings = require('../models/Innings');
const BallDelivery = require('../models/BallDelivery');
const { Counter } = require('../models/Counter');
const { bootstrapSuperAdmin } = require('../utils/bootstrapAdmin');
const { hashPassword } = require('../utils/password');

async function runTests() {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/my-cricket-manager');

  const app = express();
  app.use(cookieParser());
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  app.use('/api/profile', profileRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/players', playerRoutes);
  app.use('/api/teams', teamRoutes);
  app.use('/api/matches', matchRoutes);
  app.use('/api/scoring', scoringRoutes);
  app.use('/api', statsRoutes);

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}/api`;

  const createdUserIds = [];
  const createdPlayerIds = [];
  const createdTeamIds = [];
  const createdMatchIds = [];
  let prevCounters = {};

  function makeClient() {
    let cookie = '';
    let csrf = '';
    return async function call(path, method = 'GET', body = null) {
      const headers = { 'Content-Type': 'application/json' };
      if (cookie) headers['Cookie'] = cookie;
      if (csrf) headers['X-CSRF-Token'] = csrf;
      const res = await fetch(baseUrl + path, {
        method,
        headers,
        body: body !== null ? JSON.stringify(body) : undefined
      });
      const setCookie = res.headers.get('set-cookie');
      if (setCookie) {
        const match = setCookie.match(/mcm_session=[^;]+/);
        if (match) cookie = match[0];
      }
      const data = await res.json();
      if (data && data.csrfToken) csrf = data.csrfToken;
      return { status: res.status, data };
    };
  }

  try {
    console.log('Running Admin vs User RBAC security & integration tests...');

    for (const k of ['user', 'player', 'team', 'match']) {
      prevCounters[k] = await Counter.findById(k).lean();
    }

    // 1. Unauthenticated requests rejected
    const anon = makeClient();
    assert.strictEqual((await anon('/dashboard')).status, 401);
    assert.strictEqual((await anon('/users')).status, 401);
    assert.strictEqual((await anon('/players')).status, 401);
    assert.strictEqual((await anon('/teams')).status, 401);
    assert.strictEqual((await anon('/matches')).status, 401);
    assert.strictEqual((await anon('/scoring/000000000000000000000000')).status, 401);

    // 2. Create temp Admin account
    const suffix = Date.now();
    const adminEmail = `admin.test.${suffix}@test.local`;
    const adminCountBefore = await User.countDocuments({ role: 'Admin' });
    let adminUser;
    if (adminCountBefore === 0) {
      await bootstrapSuperAdmin({
        fullName: 'Temp Admin',
        email: adminEmail,
        phoneNumber: '9000000000',
        password: 'Password123'
      });
      adminUser = await User.findOne({ email: adminEmail });
    } else {
      adminUser = await User.create({
        userId: `USR-TEST-${suffix}`,
        fullName: 'Temp Admin',
        email: adminEmail,
        phoneNumber: '9000000000',
        passwordHash: await hashPassword('Password123'),
        role: 'Admin',
        status: 'Active'
      });
    }
    createdUserIds.push(adminUser._id);

    const adminClient = makeClient();
    const adminLogin = await adminClient('/auth/login', 'POST', { email: adminEmail, password: 'Password123' });
    assert.strictEqual(adminLogin.status, 200);
    assert.strictEqual(adminLogin.data.user.role, 'Admin');

    // 3. Public registration always forces role: 'User' (even if role: 'Admin' is injected)
    const regUserClient = makeClient();
    const regEmail = `user.reg.${suffix}@test.local`;
    const regRes = await regUserClient('/auth/register', 'POST', {
      fullName: 'Public Registered User',
      email: regEmail,
      phoneNumber: '9000000001',
      password: 'Password123',
      confirmPassword: 'Password123',
      role: 'Admin'
    });
    assert.strictEqual(regRes.status, 201);
    assert.strictEqual(regRes.data.user.role, 'User');
    createdUserIds.push(regRes.data.user._id);

    // Also create a second User via Admin endpoint to test role switching later
    const createdUserRes = await adminClient('/users', 'POST', {
      fullName: 'Managed User',
      email: `user.managed.${suffix}@test.local`,
      phoneNumber: '9000000002',
      password: 'Password123',
      role: 'User'
    });
    assert.strictEqual(createdUserRes.status, 201);
    assert.strictEqual(createdUserRes.data.role, 'User');
    createdUserIds.push(createdUserRes.data._id);

    const managedClient = makeClient();
    const managedLogin = await managedClient('/auth/login', 'POST', {
      email: `user.managed.${suffix}@test.local`,
      password: 'Password123'
    });
    assert.strictEqual(managedLogin.status, 200);
    assert.strictEqual(managedLogin.data.user.role, 'User');

    // 4. Admin full CRUD: Players, Teams, Match, Live Scoring & Undo
    const pSpecs = [
      { fullName: `RBAC Batter ${suffix}`, age: 23, area: 'Club North', playingRole: 'Batsman', battingStyle: 'Right-hand', bowlingStyle: 'None', jerseyNumber: 10 },
      { fullName: `RBAC Bowler ${suffix}`, age: 24, area: 'Club North', playingRole: 'Bowler', battingStyle: 'Right-hand', bowlingStyle: 'Fast', jerseyNumber: 99 },
      { fullName: `RBAC Keeper ${suffix}`, age: 22, area: 'Club South', playingRole: 'Wicketkeeper', battingStyle: 'Left-hand', bowlingStyle: 'None', jerseyNumber: 1 },
      { fullName: `RBAC Allrounder ${suffix}`, age: 25, area: 'Club South', playingRole: 'All-rounder', battingStyle: 'Right-hand', bowlingStyle: 'Spin', jerseyNumber: 7 }
    ];
    const pIds = [];
    for (const sp of pSpecs) {
      const r = await adminClient('/players', 'POST', sp);
      assert.strictEqual(r.status, 201);
      pIds.push(r.data._id);
      createdPlayerIds.push(r.data._id);
    }

    const updPlayer = await adminClient(`/players/${pIds[0]}`, 'PUT', { jerseyNumber: 45, area: 'Updated Club Turf' });
    assert.strictEqual(updPlayer.status, 200);
    assert.strictEqual(updPlayer.data.jerseyNumber, 45);

    const t1 = await adminClient('/teams', 'POST', {
      name: `RBAC Team A ${suffix}`, location: 'Club North', players: [pIds[0], pIds[1]]
    });
    const t2 = await adminClient('/teams', 'POST', {
      name: `RBAC Team B ${suffix}`, location: 'Club South', players: [pIds[2], pIds[3]]
    });
    assert.strictEqual(t1.status, 201);
    assert.strictEqual(t2.status, 201);
    createdTeamIds.push(t1.data._id, t2.data._id);

    const mRes = await adminClient('/matches', 'POST', {
      matchName: `RBAC Match ${suffix}`,
      matchDate: '2026-12-20',
      ground: 'Club Turf',
      teamA: t1.data._id,
      teamB: t2.data._id,
      oversFormat: '5',
      totalOvers: 5,
      playersPerTeam: 2,
      tossWinner: t1.data._id,
      tossDecision: 'Bat',
      teamAPlayers: [pIds[0], pIds[1]],
      teamBPlayers: [pIds[2], pIds[3]],
      matchType: 'Friendly'
    });
    assert.strictEqual(mRes.status, 201);
    const matchId = mRes.data._id;
    createdMatchIds.push(matchId);

    assert.strictEqual((await adminClient(`/matches/${matchId}`, 'PUT', { ground: 'Updated Turf' })).status, 200);
    assert.strictEqual((await adminClient(`/matches/${matchId}/start`, 'POST', {})).status, 200);
    assert.strictEqual((await adminClient(`/scoring/${matchId}/players`, 'POST', {
      inningsNumber: 1, striker: pIds[0], nonStriker: pIds[1], currentBowler: pIds[2]
    })).status, 200);
    assert.strictEqual((await adminClient(`/scoring/${matchId}/ball`, 'POST', { runsOffBat: 6, extraType: 'None' })).status, 201);
    assert.strictEqual((await adminClient(`/scoring/${matchId}/undo`, 'POST', {})).status, 200);

    // 5. User role: Read-Only GET access across club endpoints succeeds (200)
    for (const readPath of [
      '/dashboard',
      '/players',
      `/players/${pIds[0]}`,
      '/teams',
      `/teams/${t1.data._id}`,
      '/matches',
      `/matches/${matchId}`,
      '/statistics',
      '/profile',
      '/settings'
    ]) {
      const r = await regUserClient(readPath);
      assert.strictEqual(r.status, 200, `Expected 200 for User GET ${readPath}, got ${r.status}`);
    }

    // Verify User sees Admin-created shared data
    const userPlayers = await regUserClient('/players');
    assert(userPlayers.data.some((p) => p._id === pIds[0]));
    const userMatch = await regUserClient(`/matches/${matchId}`);
    assert.strictEqual(userMatch.data.match.ground, 'Updated Turf');

    // 6. User role: ALL restricted write/admin endpoints strictly return 403 FORBIDDEN
    const forbiddenChecks = [
      ['/players', 'POST', { fullName: 'Blocked Player', age: 20, area: 'A', playingRole: 'Batsman', battingStyle: 'Right-hand', bowlingStyle: 'None', jerseyNumber: 88 }],
      [`/players/${pIds[0]}`, 'PUT', { fullName: 'Hacked' }],
      [`/players/${pIds[0]}`, 'DELETE'],
      ['/teams', 'POST', { name: 'Blocked Team', location: 'A', players: [] }],
      [`/teams/${t1.data._id}`, 'PUT', { name: 'Hacked Team' }],
      [`/teams/${t1.data._id}`, 'DELETE'],
      ['/matches', 'POST', { matchName: 'Blocked Match' }],
      [`/matches/${matchId}`, 'PUT', { ground: 'Hacked Ground' }],
      [`/matches/${matchId}`, 'DELETE'],
      [`/matches/${matchId}/start`, 'POST', {}],
      [`/scoring/${matchId}`, 'GET'],
      [`/scoring/${matchId}/players`, 'POST', { inningsNumber: 1, striker: pIds[0], nonStriker: pIds[1], currentBowler: pIds[2] }],
      [`/scoring/${matchId}/ball`, 'POST', { runsOffBat: 4, extraType: 'None' }],
      [`/scoring/${matchId}/undo`, 'POST', {}],
      ['/users', 'GET'],
      ['/users', 'POST', { fullName: 'Rogue', email: `rogue.${suffix}@test.local`, phoneNumber: '9000000009', password: 'Password123', role: 'Admin' }],
      [`/users/${createdUserRes.data._id}`, 'PUT', { role: 'Admin' }],
      [`/users/${createdUserRes.data._id}`, 'DELETE'],
      ['/profile', 'PUT', { fullName: 'Hacked Self' }],
      ['/profile/notifications/read', 'POST', {}],
      ['/settings', 'PUT', { clubName: 'Hacked Club' }],
      ['/seed', 'POST', {}]
    ];

    for (const [path, method, body] of forbiddenChecks) {
      const res = await regUserClient(path, method, body);
      assert.strictEqual(res.status, 403, `Expected 403 for User ${method} ${path}, got ${res.status}`);
      assert.strictEqual(res.data.code, 'FORBIDDEN');
    }

    // 7. Admin self-protection & role assignment (User <-> Admin) + suspension revocation
    assert.strictEqual((await adminClient(`/users/${adminUser._id}`, 'PUT', { status: 'Suspended' })).status, 400);
    assert.strictEqual((await adminClient(`/users/${adminUser._id}`, 'DELETE')).status, 400);

    // Promote managed user -> Admin
    const promoteRes = await adminClient(`/users/${createdUserRes.data._id}`, 'PUT', { role: 'Admin' });
    assert.strictEqual(promoteRes.status, 200);
    assert.strictEqual(promoteRes.data.role, 'Admin');
    assert.strictEqual((await managedClient('/users')).status, 200);

    // Demote managed user back -> User
    const demoteRes = await adminClient(`/users/${createdUserRes.data._id}`, 'PUT', { role: 'User' });
    assert.strictEqual(demoteRes.status, 200);
    assert.strictEqual(demoteRes.data.role, 'User');
    assert.strictEqual((await managedClient('/users')).status, 403);

    // Suspend user -> session invalidated (401)
    assert.strictEqual((await adminClient(`/users/${createdUserRes.data._id}`, 'PUT', { status: 'Suspended' })).status, 200);
    assert.strictEqual((await managedClient('/profile')).status, 401);

    // Admin deletes test match, teams, players cleanly
    assert.strictEqual((await adminClient(`/matches/${matchId}`, 'DELETE')).status, 200);
    assert.strictEqual((await adminClient(`/teams/${t1.data._id}`, 'DELETE')).status, 200);
    assert.strictEqual((await adminClient(`/teams/${t2.data._id}`, 'DELETE')).status, 200);
    for (const pid of pIds) {
      assert.strictEqual((await adminClient(`/players/${pid}`, 'DELETE')).status, 200);
    }

    console.log('All Admin vs User RBAC security & integration tests passed!');
  } finally {
    if (createdMatchIds.length) {
      await BallDelivery.deleteMany({ match: { $in: createdMatchIds } });
      await Innings.deleteMany({ match: { $in: createdMatchIds } });
      await Match.deleteMany({ _id: { $in: createdMatchIds } });
    }
    if (createdTeamIds.length) {
      await Team.deleteMany({ _id: { $in: createdTeamIds } });
    }
    if (createdPlayerIds.length) {
      await Player.deleteMany({ _id: { $in: createdPlayerIds } });
    }
    if (createdUserIds.length) {
      await Session.deleteMany({ user: { $in: createdUserIds } });
      await ActivityLog.deleteMany({ actor: { $in: createdUserIds } });
      await Notification.deleteMany({ recipient: { $in: createdUserIds } });
      await User.deleteMany({ _id: { $in: createdUserIds } });
    }
    for (const [k, prev] of Object.entries(prevCounters)) {
      if (prev) await Counter.findByIdAndUpdate(k, { $set: { seq: prev.seq } });
      else await Counter.deleteOne({ _id: k });
    }
    server.close();
    await mongoose.disconnect();
  }
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
