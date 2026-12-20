const express = require('express');
const router = express.Router();
const matchController = require('../controllers/matchController');
const { requireAuth } = require('../middleware/authMiddleware');
const { requireAdmin } = require('../middleware/rbacMiddleware');

router.use(requireAuth);

router.get('/', matchController.getMatches);
router.get('/:id', matchController.getMatchById);
router.post('/', requireAdmin, matchController.createMatch);
router.put('/:id', requireAdmin, matchController.updateMatch);
router.post('/:id/start', requireAdmin, matchController.startMatch);
router.delete('/:id', requireAdmin, matchController.deleteMatch);

module.exports = router;
