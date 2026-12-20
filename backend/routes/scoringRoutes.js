const express = require('express');
const router = express.Router();
const scoringController = require('../controllers/scoringController');
const { requireAuth } = require('../middleware/authMiddleware');
const { requireAdmin } = require('../middleware/rbacMiddleware');

router.use(requireAuth);
router.use(requireAdmin);

router.post('/:matchId/players', scoringController.setPlayers);
router.post('/:matchId/swap-strike', scoringController.swapStrike);
router.post('/:matchId/ball', scoringController.recordBall);
router.post('/:matchId/undo', scoringController.undoLastBall);
router.put('/:matchId/ball/:ballId', scoringController.editBall);
router.post('/:matchId/pause-resume', scoringController.pauseOrResumeMatch);
router.post('/:matchId/end-innings', scoringController.endInningsManually);
router.post('/:matchId/complete', scoringController.completeMatch);

module.exports = router;
