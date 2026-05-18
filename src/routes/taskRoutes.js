const express = require('express');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { upload } = require('../middleware/upload');
const {
  createTaskValidator,
  updateTaskValidator,
  taskIdParam,
  listTaskValidator,
  commentValidator,
  assignTaskValidator,
} = require('../validators/taskValidator');
const {
  createTask,
  listTasks,
  getStats,
  getTask,
  updateTask,
  deleteTask,
  assignTask,
  completeTask,
  listComments,
  addComment,
  deleteComment,
  uploadAttachments,
  deleteAttachment,
} = require('../controllers/taskController');

const router = express.Router();

router.use(authenticate);

router.get('/', listTaskValidator, validate, listTasks);
router.post('/', createTaskValidator, validate, createTask);

// Must come before /:id so "stats" is not matched as a task id
router.get('/stats', getStats);

router.get('/:id', taskIdParam, validate, getTask);
router.patch('/:id', updateTaskValidator, validate, updateTask);
router.delete('/:id', taskIdParam, validate, deleteTask);

router.post('/:id/assign', assignTaskValidator, validate, assignTask);
router.post('/:id/complete', taskIdParam, validate, completeTask);

router.get('/:id/comments', taskIdParam, validate, listComments);
router.post('/:id/comments', commentValidator, validate, addComment);
router.delete('/:id/comments/:commentId', taskIdParam, validate, deleteComment);

router.post(
  '/:id/attachments',
  taskIdParam,
  validate,
  upload.array('files', 5),
  uploadAttachments
);
router.delete('/:id/attachments/:attachmentId', taskIdParam, validate, deleteAttachment);

module.exports = router;
