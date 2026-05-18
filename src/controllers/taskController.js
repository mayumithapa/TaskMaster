const path = require('path');
const fs = require('fs');
const Task = require('../models/Task');
const Team = require('../models/Team');
const Comment = require('../models/Comment');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { notifyMany } = require('../services/notificationService');
const { uploadRoot } = require('../middleware/upload');

const ensureTaskAccess = async (taskId, user) => {
  const task = await Task.findById(taskId);
  if (!task) throw ApiError.notFound('Task not found');

  const isCreator = String(task.createdBy) === String(user._id);
  const isAssignee = task.assignees.some((a) => String(a) === String(user._id));

  if (task.team) {
    const team = await Team.findById(task.team);
    if (!team) throw ApiError.notFound('Associated team no longer exists');
    if (!team.isMember(user._id)) {
      throw ApiError.forbidden('You do not have access to this task');
    }
    return { task, team, isCreator, isAssignee, isTeamMember: true };
  }

  if (!isCreator && !isAssignee) {
    throw ApiError.forbidden('You do not have access to this task');
  }
  return { task, team: null, isCreator, isAssignee, isTeamMember: false };
};

const validateTeamMembership = async (teamId, userId) => {
  if (!teamId) return null;
  const team = await Team.findById(teamId);
  if (!team) throw ApiError.notFound('Team not found');
  if (!team.isMember(userId)) {
    throw ApiError.forbidden('You are not a member of the target team');
  }
  return team;
};

const validateAssignees = (assignees, team) => {
  if (!assignees || !assignees.length) return;
  if (!team) return; // for personal tasks, no membership check needed
  const memberIds = new Set(team.members.map((m) => String(m.user)));
  const invalid = assignees.filter((id) => !memberIds.has(String(id)));
  if (invalid.length) {
    throw ApiError.badRequest('All assignees must be members of the team', { invalid });
  }
};

const createTask = asyncHandler(async (req, res) => {
  const {
    title,
    description,
    status,
    priority,
    dueDate,
    tags,
    team: teamId,
    assignees = [],
  } = req.body;

  const team = await validateTeamMembership(teamId, req.user._id);
  validateAssignees(assignees, team);

  const task = await Task.create({
    title,
    description,
    status,
    priority,
    dueDate,
    tags,
    team: teamId || undefined,
    assignees,
    createdBy: req.user._id,
  });

  if (assignees.length) {
    await notifyMany(assignees, {
      sender: req.user._id,
      type: 'task_assigned',
      message: `${req.user.name} assigned you a task: "${task.title}"`,
      data: { taskId: task._id, teamId: task.team },
    });
  }

  res.status(201).json({ success: true, data: { task } });
});

const buildListQuery = (req) => {
  const {
    status,
    priority,
    team,
    assignee,
    createdBy,
    search,
    dueBefore,
    dueAfter,
    tag,
  } = req.query;

  const filter = {};

  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (team) filter.team = team;
  if (assignee) filter.assignees = assignee === 'me' ? req.user._id : assignee;
  if (createdBy) filter.createdBy = createdBy === 'me' ? req.user._id : createdBy;
  if (tag) filter.tags = String(tag).toLowerCase();

  if (dueBefore || dueAfter) {
    filter.dueDate = {};
    if (dueBefore) filter.dueDate.$lte = dueBefore;
    if (dueAfter) filter.dueDate.$gte = dueAfter;
  }

  if (search) {
    const safe = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(safe, 'i');
    filter.$or = [{ title: regex }, { description: regex }, { tags: regex }];
  }

  return filter;
};

const listTasks = asyncHandler(async (req, res) => {
  const baseFilter = buildListQuery(req);

  // Restrict to tasks the user can see:
  // - tasks they created
  // - tasks assigned to them
  // - tasks in teams they belong to
  const userTeams = await Team.find({ 'members.user': req.user._id }).select('_id');
  const teamIds = userTeams.map((t) => t._id);

  const accessFilter = {
    $or: [
      { createdBy: req.user._id },
      { assignees: req.user._id },
      { team: { $in: teamIds } },
    ],
  };

  const filter = { $and: [baseFilter, accessFilter] };

  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
  const skip = (page - 1) * limit;

  const sortInput = req.query.sort || '-createdAt';
  const sort = {};
  String(sortInput)
    .split(',')
    .forEach((field) => {
      const trimmed = field.trim();
      if (!trimmed) return;
      if (trimmed.startsWith('-')) sort[trimmed.slice(1)] = -1;
      else sort[trimmed] = 1;
    });

  const [tasks, total] = await Promise.all([
    Task.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('createdBy', 'name email avatarUrl')
      .populate('assignees', 'name email avatarUrl')
      .populate('team', 'name'),
    Task.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: {
      tasks,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    },
  });
});

const getTask = asyncHandler(async (req, res) => {
  const { task } = await ensureTaskAccess(req.params.id, req.user);
  await task.populate([
    { path: 'createdBy', select: 'name email avatarUrl' },
    { path: 'assignees', select: 'name email avatarUrl' },
    { path: 'team', select: 'name' },
    { path: 'attachments.uploadedBy', select: 'name email avatarUrl' },
  ]);
  res.json({ success: true, data: { task } });
});

const updateTask = asyncHandler(async (req, res) => {
  const { task, team } = await ensureTaskAccess(req.params.id, req.user);

  const allowed = ['title', 'description', 'status', 'priority', 'dueDate', 'tags'];
  const changes = {};
  allowed.forEach((field) => {
    if (req.body[field] !== undefined) {
      task[field] = req.body[field];
      changes[field] = req.body[field];
    }
  });

  if (req.body.assignees !== undefined) {
    validateAssignees(req.body.assignees, team);
    const previous = new Set(task.assignees.map(String));
    task.assignees = req.body.assignees;
    const newlyAssigned = req.body.assignees.filter((id) => !previous.has(String(id)));
    if (newlyAssigned.length) {
      await notifyMany(newlyAssigned, {
        sender: req.user._id,
        type: 'task_assigned',
        message: `${req.user.name} assigned you a task: "${task.title}"`,
        data: { taskId: task._id, teamId: task.team },
      });
    }
  }

  await task.save();

  // Notify watchers (creator + assignees) when status changes to completed
  if (changes.status === 'completed') {
    const watchers = [
      String(task.createdBy),
      ...task.assignees.map(String),
    ].filter((id) => id !== String(req.user._id));

    await notifyMany(watchers, {
      sender: req.user._id,
      type: 'task_completed',
      message: `${req.user.name} marked "${task.title}" as completed`,
      data: { taskId: task._id },
    });
  } else if (Object.keys(changes).length) {
    const watchers = [
      String(task.createdBy),
      ...task.assignees.map(String),
    ].filter((id) => id !== String(req.user._id));

    await notifyMany(watchers, {
      sender: req.user._id,
      type: 'task_updated',
      message: `${req.user.name} updated the task "${task.title}"`,
      data: { taskId: task._id, changes: Object.keys(changes) },
    });
  }

  res.json({ success: true, data: { task } });
});

const deleteTask = asyncHandler(async (req, res) => {
  const { task, team } = await ensureTaskAccess(req.params.id, req.user);
  const isCreator = String(task.createdBy) === String(req.user._id);
  const isTeamManager = team && team.canManage(req.user._id);
  if (!isCreator && !isTeamManager) {
    throw ApiError.forbidden('Only the task creator or a team manager can delete this task');
  }

  task.attachments.forEach((att) => {
    const filePath = path.join(uploadRoot, att.filename);
    fs.unlink(filePath, () => {});
  });

  await Comment.deleteMany({ task: task._id });
  await task.deleteOne();

  res.json({ success: true, message: 'Task deleted' });
});

const assignTask = asyncHandler(async (req, res) => {
  const { task, team } = await ensureTaskAccess(req.params.id, req.user);
  const { assignees } = req.body;
  validateAssignees(assignees, team);

  const previous = new Set(task.assignees.map(String));
  task.assignees = assignees;
  await task.save();

  const newlyAssigned = assignees.filter((id) => !previous.has(String(id)));
  if (newlyAssigned.length) {
    await notifyMany(newlyAssigned, {
      sender: req.user._id,
      type: 'task_assigned',
      message: `${req.user.name} assigned you a task: "${task.title}"`,
      data: { taskId: task._id },
    });
  }

  res.json({ success: true, data: { task } });
});

const completeTask = asyncHandler(async (req, res) => {
  const { task } = await ensureTaskAccess(req.params.id, req.user);
  task.status = 'completed';
  await task.save();

  const watchers = [
    String(task.createdBy),
    ...task.assignees.map(String),
  ].filter((id) => id !== String(req.user._id));

  await notifyMany(watchers, {
    sender: req.user._id,
    type: 'task_completed',
    message: `${req.user.name} marked "${task.title}" as completed`,
    data: { taskId: task._id },
  });

  res.json({ success: true, data: { task } });
});

// Comments
const listComments = asyncHandler(async (req, res) => {
  await ensureTaskAccess(req.params.id, req.user);
  const comments = await Comment.find({ task: req.params.id })
    .sort({ createdAt: 1 })
    .populate('author', 'name email avatarUrl');
  res.json({ success: true, data: { comments } });
});

const addComment = asyncHandler(async (req, res) => {
  const { task } = await ensureTaskAccess(req.params.id, req.user);
  const comment = await Comment.create({
    task: task._id,
    author: req.user._id,
    content: req.body.content,
  });

  task.commentCount = (task.commentCount || 0) + 1;
  await task.save();

  await comment.populate('author', 'name email avatarUrl');

  const watchers = [
    String(task.createdBy),
    ...task.assignees.map(String),
  ].filter((id) => id !== String(req.user._id));

  await notifyMany(watchers, {
    sender: req.user._id,
    type: 'task_commented',
    message: `${req.user.name} commented on "${task.title}"`,
    data: { taskId: task._id, commentId: comment._id },
  });

  res.status(201).json({ success: true, data: { comment } });
});

const deleteComment = asyncHandler(async (req, res) => {
  const { task, team } = await ensureTaskAccess(req.params.id, req.user);
  const comment = await Comment.findOne({ _id: req.params.commentId, task: task._id });
  if (!comment) throw ApiError.notFound('Comment not found');

  const isAuthor = String(comment.author) === String(req.user._id);
  const isManager = team && team.canManage(req.user._id);
  if (!isAuthor && !isManager) {
    throw ApiError.forbidden('You cannot delete this comment');
  }

  await comment.deleteOne();
  task.commentCount = Math.max((task.commentCount || 1) - 1, 0);
  await task.save();

  res.json({ success: true, message: 'Comment deleted' });
});

// Attachments
const uploadAttachments = asyncHandler(async (req, res) => {
  const { task } = await ensureTaskAccess(req.params.id, req.user);
  if (!req.files || req.files.length === 0) {
    throw ApiError.badRequest('No files were uploaded');
  }

  const added = req.files.map((file) => ({
    filename: file.filename,
    originalName: file.originalname,
    mimeType: file.mimetype,
    size: file.size,
    url: `/uploads/${file.filename}`,
    uploadedBy: req.user._id,
  }));

  task.attachments.push(...added);
  await task.save();

  const watchers = [
    String(task.createdBy),
    ...task.assignees.map(String),
  ].filter((id) => id !== String(req.user._id));

  await notifyMany(watchers, {
    sender: req.user._id,
    type: 'task_updated',
    message: `${req.user.name} attached ${added.length} file(s) to "${task.title}"`,
    data: { taskId: task._id, attachmentCount: added.length },
  });

  res.status(201).json({
    success: true,
    data: { attachments: task.attachments.slice(-added.length) },
  });
});

const deleteAttachment = asyncHandler(async (req, res) => {
  const { task, team } = await ensureTaskAccess(req.params.id, req.user);
  const attachment = task.attachments.id(req.params.attachmentId);
  if (!attachment) throw ApiError.notFound('Attachment not found');

  const isUploader = String(attachment.uploadedBy) === String(req.user._id);
  const isCreator = String(task.createdBy) === String(req.user._id);
  const isManager = team && team.canManage(req.user._id);
  if (!isUploader && !isCreator && !isManager) {
    throw ApiError.forbidden('You cannot delete this attachment');
  }

  const filePath = path.join(uploadRoot, attachment.filename);
  fs.unlink(filePath, () => {});

  attachment.deleteOne();
  await task.save();

  res.json({ success: true, message: 'Attachment removed' });
});

module.exports = {
  createTask,
  listTasks,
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
};
