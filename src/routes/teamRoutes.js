const express = require('express');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  createTeamValidator,
  updateTeamValidator,
  teamIdParam,
  memberIdParam,
  inviteValidator,
  joinValidator,
  updateMemberRoleValidator,
} = require('../validators/teamValidator');
const {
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
} = require('../controllers/teamController');

const router = express.Router();

router.use(authenticate);

router.post('/', createTeamValidator, validate, createTeam);
router.get('/', listMyTeams);
router.post('/join', joinValidator, validate, joinByInviteCode);

router.get('/:id', teamIdParam, validate, getTeam);
router.patch('/:id', updateTeamValidator, validate, updateTeam);
router.delete('/:id', teamIdParam, validate, deleteTeam);

router.post('/:id/invite', inviteValidator, validate, inviteMember);
router.post('/:id/invite-code', teamIdParam, validate, regenerateInviteCode);

router.patch('/:id/members/:userId', updateMemberRoleValidator, validate, updateMemberRole);
router.delete('/:id/members/:userId', memberIdParam, validate, removeMember);

module.exports = router;
