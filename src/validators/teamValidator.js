const { body, param } = require('express-validator');

const isObjectId = (value) => /^[0-9a-fA-F]{24}$/.test(value);

const createTeamValidator = [
  body('name')
    .trim()
    .notEmpty().withMessage('Team name is required')
    .isLength({ min: 2, max: 100 }),
  body('description').optional().isString().isLength({ max: 500 }),
];

const updateTeamValidator = [
  param('id').custom(isObjectId).withMessage('Invalid team id'),
  body('name').optional().trim().isLength({ min: 2, max: 100 }),
  body('description').optional().isString().isLength({ max: 500 }),
];

const teamIdParam = [param('id').custom(isObjectId).withMessage('Invalid team id')];

const memberIdParam = [
  param('id').custom(isObjectId).withMessage('Invalid team id'),
  param('userId').custom(isObjectId).withMessage('Invalid user id'),
];

const inviteValidator = [
  param('id').custom(isObjectId).withMessage('Invalid team id'),
  body('email').optional().isEmail().normalizeEmail(),
  body('userId').optional().custom(isObjectId),
  body().custom((value) => {
    if (!value.email && !value.userId) {
      throw new Error('Provide either email or userId');
    }
    return true;
  }),
  body('role').optional().isIn(['admin', 'member']),
];

const joinValidator = [
  body('inviteCode').isString().notEmpty().withMessage('Invite code is required'),
];

const updateMemberRoleValidator = [
  param('id').custom(isObjectId).withMessage('Invalid team id'),
  param('userId').custom(isObjectId).withMessage('Invalid user id'),
  body('role').isIn(['admin', 'member']).withMessage('Role must be admin or member'),
];

module.exports = {
  createTeamValidator,
  updateTeamValidator,
  teamIdParam,
  memberIdParam,
  inviteValidator,
  joinValidator,
  updateMemberRoleValidator,
};
