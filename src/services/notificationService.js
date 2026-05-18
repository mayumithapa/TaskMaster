const Notification = require('../models/Notification');
const { emitToUser } = require('../utils/socket');

const createNotification = async ({ recipient, sender, type, message, data }) => {
  if (!recipient) return null;
  if (sender && String(sender) === String(recipient)) return null;

  const notification = await Notification.create({
    recipient,
    sender,
    type,
    message,
    data: data || {},
  });

  emitToUser(recipient, 'notification:new', notification.toObject());
  return notification;
};

const notifyMany = async (recipients, payload) => {
  const unique = [...new Set((recipients || []).map(String))];
  const notifications = await Promise.all(
    unique.map((recipient) => createNotification({ ...payload, recipient }))
  );
  return notifications.filter(Boolean);
};

module.exports = { createNotification, notifyMany };
