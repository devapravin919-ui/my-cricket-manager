const express = require('express');
const router = express.Router();
const statsController = require('../controllers/statsController');
const { seedSampleData } = require('../seed');
const { requireAuth } = require('../middleware/authMiddleware');
const { requireAdmin } = require('../middleware/rbacMiddleware');

router.use(requireAuth);

router.get('/dashboard', statsController.getDashboard);
router.get('/statistics', statsController.getLeaderboardsAndStats);
router.get('/settings', statsController.getSettings);
router.put('/settings', requireAdmin, statsController.updateSettings);
router.post('/seed', requireAdmin, async (req, res, next) => {
  try {
    const result = await seedSampleData({ force: Boolean(req.body?.force) });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
