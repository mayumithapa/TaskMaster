const Task = require('../models/Task');
const Comment = require('../models/Comment');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const aiService = require('../services/aiService');

const generateDescription = asyncHandler(async (req, res) => {
  const { title, notes } = req.body;
  if (!title || typeof title !== 'string' || title.trim().length < 2) {
    throw ApiError.badRequest('A task title (min 2 characters) is required');
  }

  const description = await aiService.generateTaskDescription({
    title: title.trim(),
    notes: typeof notes === 'string' ? notes.trim() : '',
  });

  res.json({ success: true, data: { description } });
});

const summarizeTask = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) throw ApiError.notFound('Task not found');

  const comments = await Comment.find({ task: task._id })
    .sort({ createdAt: 1 })
    .populate('author', 'name')
    .limit(50);

  const summary = await aiService.summarizeTask({
    title: task.title,
    description: task.description,
    comments: comments.map((c) => ({
      author: c.author?.name || 'User',
      content: c.content,
    })),
  });

  res.json({ success: true, data: { summary } });
});

module.exports = { generateDescription, summarizeTask };
