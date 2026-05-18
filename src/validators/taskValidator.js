const { body, param, query } = require('express-validator');
const Task = require('../models/Task');

const isObjectId = (value) => /^[0-9a-fA-F]{24}$/.test(value);

const createTaskValidator = [
  body('title')
    .trim()
    .notEmpty().withMessage('Title is required')
    .isLength({ min: 2, max: 200 }).withMessage('Title must be 2-200 characters'),
  body('description').optional().isString().isLength({ max: 5000 }),
  body('status').optional().isIn(Task.STATUSES)
    .withMessage(`Status must be one of: ${Task.STATUSES.join(', ')}`),
  body('priority').optional().isIn(Task.PRIORITIES)
    .withMessage(`Priority must be one of: ${Task.PRIORITIES.join(', ')}`),
  body('dueDate').optional({ nullable: true }).isISO8601().toDate()
    .withMessage('dueDate must be a valid ISO 8601 date'),
  body('tags').optional().isArray().withMessage('tags must be an array'),
  body('tags.*').optional().isString().isLength({ max: 30 }),
  body('team').optional().custom((v) => !v || isObjectId(v)).withMessage('Invalid team id'),
  body('assignees').optional().isArray().withMessage('assignees must be an array'),
  body('assignees.*').custom(isObjectId).withMessage('Invalid assignee id'),
];

const updateTaskValidator = [
  param('id').custom(isObjectId).withMessage('Invalid task id'),
  body('title').optional().trim().isLength({ min: 2, max: 200 }),
  body('description').optional().isString().isLength({ max: 5000 }),
  body('status').optional().isIn(Task.STATUSES),
  body('priority').optional().isIn(Task.PRIORITIES),
  body('dueDate').optional({ nullable: true }).isISO8601().toDate(),
  body('tags').optional().isArray(),
  body('tags.*').optional().isString().isLength({ max: 30 }),
  body('assignees').optional().isArray(),
  body('assignees.*').custom(isObjectId).withMessage('Invalid assignee id'),
];

const taskIdParam = [param('id').custom(isObjectId).withMessage('Invalid task id')];

const listTaskValidator = [
  query('status').optional().isIn(Task.STATUSES),
  query('priority').optional().isIn(Task.PRIORITIES),
  query('team').optional().custom(isObjectId),
  query('assignee').optional().custom((v) => v === 'me' || isObjectId(v))
    .withMessage('assignee must be a user id or "me"'),
  query('createdBy').optional().custom((v) => v === 'me' || isObjectId(v)),
  query('search').optional().isString().isLength({ max: 200 }),
  query('dueBefore').optional().isISO8601().toDate(),
  query('dueAfter').optional().isISO8601().toDate(),
  query('overdue').optional().isIn(['true', 'false']).withMessage('overdue must be true or false'),
  query('tag').optional().isString().isLength({ max: 30 }),
  query('sort').optional().isString().isLength({ max: 60 }),
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
];

const commentValidator = [
  param('id').custom(isObjectId).withMessage('Invalid task id'),
  body('content')
    .trim()
    .notEmpty().withMessage('Comment content is required')
    .isLength({ min: 1, max: 2000 }),
];

const assignTaskValidator = [
  param('id').custom(isObjectId).withMessage('Invalid task id'),
  body('assignees').isArray({ min: 0 }).withMessage('assignees must be an array'),
  body('assignees.*').custom(isObjectId).withMessage('Invalid assignee id'),
];

module.exports = {
  createTaskValidator,
  updateTaskValidator,
  taskIdParam,
  listTaskValidator,
  commentValidator,
  assignTaskValidator,
};
