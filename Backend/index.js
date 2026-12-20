import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import connectDB from "./config/db.js";
import authRoutes from "./routes/auth.route.js";
import userRoutes from "./routes/user.route.js";
import roomRoutes from "./routes/room.route.js";
import diaryRoutes from "./routes/diary.route.js";
import examRoutes from "./routes/exam.route.js";
import ingestRoutes from "./routes/ingest.route.js";
import notificationRoutes from "./routes/notification.route.js";
import { startReminderScheduler } from "./utils/reminders.js";
import { startScheduler } from "./ingest/runner.js";

dotenv.config();

// DB connect
connectDB();

const app = express();

// Middleware
app.use(express.json());
app.use(cors());

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/user", userRoutes);
app.use("/api/rooms", roomRoutes);
app.use("/api/diary", diaryRoutes);
app.use("/api/exams", examRoutes);
app.use("/api/ingest", ingestRoutes);
app.use("/api/notifications", notificationRoutes);

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  startScheduler(); // only active when INGEST_ENABLED=true
  startReminderScheduler(); // hourly deadline reminders; off with REMINDERS_ENABLED=false
});