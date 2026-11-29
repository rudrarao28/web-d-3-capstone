const Notification = require('../models/Notification');
// Saves a notification and pushes it live to that user's socket room
module.exports = async (io, userId, message, bookingId) => {
  const n = await Notification.create({ user: userId, message, booking: bookingId });
  io.to(`user:${userId}`).emit('notification', n);
  return n;
};
