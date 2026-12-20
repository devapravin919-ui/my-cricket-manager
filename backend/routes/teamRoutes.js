const express = require('express');
const router = express.Router();
const teamController = require('../controllers/teamController');
const { requireAuth } = require('../middleware/authMiddleware');
const { requireAdmin } = require('../middleware/rbacMiddleware');

router.use(requireAuth);

router.get('/', teamController.getTeams);
router.get('/:id', teamController.getTeamById);
router.post('/', requireAdmin, teamController.createTeam);
router.put('/:id', requireAdmin, teamController.updateTeam);
router.post('/:id/players', requireAdmin, teamController.addPlayerToTeam);
router.delete('/:id/players/:playerId', requireAdmin, teamController.removePlayerFromTeam);
router.delete('/:id', requireAdmin, teamController.deleteTeam);

module.exports = router;
