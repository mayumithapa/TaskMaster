const express = require('express');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  updateProfileValidator,
  changePasswordValidator,
} = require('../validators/authValidator');
const {
  getProfile,
  updateProfile,
  changePassword,
  searchUsers,
  getUserById,
} = require('../controllers/userController');

const router = express.Router();

router.use(authenticate);

router.get('/me', getProfile);
router.patch('/me', updateProfileValidator, validate, updateProfile);
router.post('/me/change-password', changePasswordValidator, validate, changePassword);
router.get('/search', searchUsers);
router.get('/:id', getUserById);

module.exports = router;
