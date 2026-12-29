// 15. notifications – Citizen notification history (Module D)
const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    alertId: { type: mongoose.Schema.Types.ObjectId, ref: 'Alert' },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    notificationType: { type: String, default: 'flood_warning', trim: true },
    isRead: { type: Boolean, default: false },
    deliveredAt: { type: Date, default: Date.now },
    readAt: { type: Date }
  },
  { timestamps: true, collection: 'notifications' }
);

notificationSchema.index({ userId: 1, deliveredAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
