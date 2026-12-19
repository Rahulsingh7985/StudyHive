// Admin access is controlled by the ADMIN_EMAILS env variable
// (comma-separated). Example: ADMIN_EMAILS=you@example.com,friend@example.com
export const adminOnly = (req, res, next) => {
  const admins = (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  if (req.user && admins.includes(req.user.email.toLowerCase())) return next();

  return res.status(403).json({ success: false, message: "Admin access required" });
};
