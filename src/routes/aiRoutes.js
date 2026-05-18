const express = require('express');
const rateLimit = require('express-rate-limit');
const { authenticate } = require('../middleware/auth');
const { generateDescription, summarizeTask } = require('../controllers/aiController');

const router = express.Router();

router.use(authenticate);

const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: { message: 'AI rate limit exceeded, slow down.' } },
});

router.post('/tasks/description', aiLimiter, generateDescription);
router.post('/tasks/:id/summary', aiLimiter, summarizeTask);

module.exports = router;
