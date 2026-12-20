const express = require('express');
const router = express.Router();
const profileController = require('../controllers/profileController');
const { requireAuth } = require('../middleware/authMiddleware');
const { requireAdmin } = require('../middleware/rbacMiddleware');

router.use(requireAuth);

router.get('/', profileController.getMyProfile);
router.put('/', requireAdmin, profileController.updateMyProfile);
router.post('/notifications/read', requireAdmin, profileController.markNotificationsRead);

module.exports = router;
