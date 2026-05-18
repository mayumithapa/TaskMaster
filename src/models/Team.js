const mongoose = require('mongoose');
const crypto = require('crypto');

const memberSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: ['owner', 'admin', 'member'], default: 'member' },
    joinedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const teamSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Team name is required'],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    description: { type: String, default: '', maxlength: 500 },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    members: { type: [memberSchema], default: [] },
    inviteCode: {
      type: String,
      unique: true,
      index: true,
      default: () => crypto.randomBytes(6).toString('hex'),
    },
  },
  { timestamps: true }
);

teamSchema.methods.isMember = function isMember(userId) {
  return this.members.some((m) => String(m.user) === String(userId));
};

teamSchema.methods.getMemberRole = function getMemberRole(userId) {
  const member = this.members.find((m) => String(m.user) === String(userId));
  return member ? member.role : null;
};

teamSchema.methods.canManage = function canManage(userId) {
  const role = this.getMemberRole(userId);
  return role === 'owner' || role === 'admin';
};

teamSchema.index({ name: 'text', description: 'text' });

module.exports = mongoose.model('Team', teamSchema);
