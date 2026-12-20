const express = require('express');
const router = express.Router();
const playerController = require('../controllers/playerController');
const { requireAuth } = require('../middleware/authMiddleware');
const { requireAdmin } = require('../middleware/rbacMiddleware');

router.use(requireAuth);

router.get('/', playerController.getPlayers);
router.get('/:id', playerController.getPlayerById);
router.post('/', requireAdmin, playerController.createPlayer);
router.put('/:id', requireAdmin, playerController.updatePlayer);
router.delete('/:id', requireAdmin, playerController.deletePlayer);

module.exports = router;
