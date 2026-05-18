const Team = require('../models/Team');
const User = require('../models/User');
const Task = require('../models/Task');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { createNotification } = require('../services/notificationService');

const loadTeam = async (teamId) => {
  const team = await Team.findById(teamId);
  if (!team) throw ApiError.notFound('Team not found');
  return team;
};

const requireMembership = (team, userId) => {
  if (!team.isMember(userId)) throw ApiError.forbidden('You are not a member of this team');
};

const requireManager = (team, userId) => {
  if (!team.canManage(userId)) {
    throw ApiError.forbidden('Only team owners or admins can perform this action');
  }
};

const createTeam = asyncHandler(async (req, res) => {
  const { name, description } = req.body;
  const team = await Team.create({
    name,
    description,
    owner: req.user._id,
    members: [{ user: req.user._id, role: 'owner' }],
  });
  res.status(201).json({ success: true, data: { team } });
});

const listMyTeams = asyncHandler(async (req, res) => {
  const teams = await Team.find({ 'members.user': req.user._id })
    .populate('owner', 'name email avatarUrl')
    .populate('members.user', 'name email avatarUrl')
    .sort({ updatedAt: -1 });
  res.json({ success: true, data: { teams } });
});

const getTeam = asyncHandler(async (req, res) => {
  const team = await Team.findById(req.params.id)
    .populate('owner', 'name email avatarUrl')
    .populate('members.user', 'name email avatarUrl');
  if (!team) throw ApiError.notFound('Team not found');
  requireMembership(team, req.user._id);
  res.json({ success: true, data: { team } });
});

const updateTeam = asyncHandler(async (req, res) => {
  const team = await loadTeam(req.params.id);
  requireManager(team, req.user._id);

  const { name, description } = req.body;
  if (name !== undefined) team.name = name;
  if (description !== undefined) team.description = description;
  await team.save();

  res.json({ success: true, data: { team } });
});

const deleteTeam = asyncHandler(async (req, res) => {
  const team = await loadTeam(req.params.id);
  if (String(team.owner) !== String(req.user._id)) {
    throw ApiError.forbidden('Only the team owner can delete the team');
  }
  await Task.updateMany({ team: team._id }, { $unset: { team: '' } });
  await team.deleteOne();
  res.json({ success: true, message: 'Team deleted' });
});

const inviteMember = asyncHandler(async (req, res) => {
  const team = await loadTeam(req.params.id);
  requireManager(team, req.user._id);

  const { email, userId, role = 'member' } = req.body;
  const target = userId
    ? await User.findById(userId)
    : await User.findOne({ email });
  if (!target) throw ApiError.notFound('User not found');

  if (team.isMember(target._id)) {
    throw ApiError.conflict('User is already a member of this team');
  }

  team.members.push({ user: target._id, role });
  await team.save();

  await createNotification({
    recipient: target._id,
    sender: req.user._id,
    type: 'team_invited',
    message: `${req.user.name} added you to the team "${team.name}"`,
    data: { teamId: team._id, teamName: team.name },
  });

  res.status(201).json({ success: true, data: { team } });
});

const joinByInviteCode = asyncHandler(async (req, res) => {
  const { inviteCode } = req.body;
  const team = await Team.findOne({ inviteCode });
  if (!team) throw ApiError.notFound('Invalid invite code');

  if (team.isMember(req.user._id)) {
    return res.json({ success: true, data: { team }, message: 'Already a member' });
  }

  team.members.push({ user: req.user._id, role: 'member' });
  await team.save();

  await createNotification({
    recipient: team.owner,
    sender: req.user._id,
    type: 'team_member_joined',
    message: `${req.user.name} joined the team "${team.name}"`,
    data: { teamId: team._id, teamName: team.name },
  });

  res.json({ success: true, data: { team } });
});

const removeMember = asyncHandler(async (req, res) => {
  const team = await loadTeam(req.params.id);
  const targetId = req.params.userId;
  const isSelf = String(req.user._id) === String(targetId);

  if (!isSelf) {
    requireManager(team, req.user._id);
  }

  if (String(team.owner) === String(targetId)) {
    throw ApiError.badRequest('The team owner cannot be removed');
  }

  const before = team.members.length;
  team.members = team.members.filter((m) => String(m.user) !== String(targetId));
  if (team.members.length === before) throw ApiError.notFound('Member not found');

  await team.save();
  res.json({ success: true, data: { team } });
});

const updateMemberRole = asyncHandler(async (req, res) => {
  const team = await loadTeam(req.params.id);
  if (String(team.owner) !== String(req.user._id)) {
    throw ApiError.forbidden('Only the team owner can change member roles');
  }

  const { role } = req.body;
  const member = team.members.find((m) => String(m.user) === String(req.params.userId));
  if (!member) throw ApiError.notFound('Member not found');
  if (String(member.user) === String(team.owner)) {
    throw ApiError.badRequest("Cannot change the owner's role");
  }

  member.role = role;
  await team.save();

  res.json({ success: true, data: { team } });
});

const regenerateInviteCode = asyncHandler(async (req, res) => {
  const team = await loadTeam(req.params.id);
  requireManager(team, req.user._id);

  const crypto = require('crypto');
  team.inviteCode = crypto.randomBytes(6).toString('hex');
  await team.save();

  res.json({ success: true, data: { inviteCode: team.inviteCode } });
});

module.exports = {
  createTeam,
  listMyTeams,
  getTeam,
  updateTeam,
  deleteTeam,
  inviteMember,
  joinByInviteCode,
  removeMember,
  updateMemberRole,
  regenerateInviteCode,
};
