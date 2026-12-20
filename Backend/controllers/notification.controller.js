import mongoose from "mongoose";
import Notification from "../models/notification.model.js";
import { runReminders } from "../utils/reminders.js";

const fail = (res, error, message) => res.status(500).json({ success: false, message, error: error.message });

// GET /api/notifications  – newest 30 plus how many are unread
const listNotifications = async (req, res) => {
  try {
    const [data, unread] = await Promise.all([
      Notification.find({ user: req.user.id }).sort({ createdAt: -1 }).limit(30).lean(),
      Notification.countDocuments({ user: req.user.id, readAt: null }),
    ]);
    res.status(200).json({ success: true, data, unread });
  } catch (error) {
    fail(res, error, "Failed to load notifications");
  }
};

// PATCH /api/notifications/:id/read
const markRead = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid id" });
    }
    // Scoped to the user, so nobody can touch another person's alerts.
    const n = await Notification.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id, readAt: null },
      { readAt: new Date() },
      { new: true }
    );
    res.status(200).json({ success: true, data: n });
  } catch (error) {
    fail(res, error, "Failed to update notification");
  }
};

// POST /api/notifications/read-all
const markAllRead = async (req, res) => {
  try {
    const r = await Notification.updateMany({ user: req.user.id, readAt: null }, { readAt: new Date() });
    res.status(200).json({ success: true, count: r.modifiedCount });
  } catch (error) {
    fail(res, error, "Failed to update notifications");
  }
};

// POST /api/notifications/run  – admin: check reminders now instead of waiting for the hourly run
const runNow = async (req, res) => {
  try {
    const result = await runReminders();
    res.status(200).json({ success: true, ...result });
  } catch (error) {
    fail(res, error, "Failed to run reminders");
  }
};

export { listNotifications, markRead, markAllRead, runNow };
