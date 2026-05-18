const express = require('express');
const { authenticate } = require('../middleware/auth');
const {
  listNotifications,
  markRead,
  markAllRead,
  deleteNotification,
} = require('../controllers/notificationController');

const router = express.Router();

router.use(authenticate);

router.get('/', listNotifications);
router.post('/read-all', markAllRead);
router.post('/:id/read', markRead);
router.delete('/:id', deleteNotification);

module.exports = router;
