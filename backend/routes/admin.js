const express = require("express");
const router = express.Router();
const User = require("../models/User");
const Meal = require("../models/Meal");
const auth = require("../middleware/auth");

const DAILY_SCAN_LIMIT = Number(process.env.DAILY_SCAN_LIMIT) || 15;

const getTodayIST = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

// Strict Admin RBAC Guard
function adminOnly(req, res, next) {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({ message: "Forbidden: Admin access required" });
  }
  next();
}

router.use(auth, adminOnly);

// GET /admin/overview — Live platform KPIs, engine usage & 7-day meal activity
router.get("/overview", async (req, res) => {
  try {
    const todayIST = getTodayIST();
    const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const sevenDaysAgo = new Date(startOfToday);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);

    const [
      totalUsers,
      googleUsers,
      bannedUsers,
      active24h,
      totalMeals,
      mealsToday,
      scanAgg,
      todayScanAgg,
      engineBreakdown,
      weeklyMeals,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ authProvider: { $in: ["google", "both"] } }),
      User.countDocuments({ isBanned: true }),
      User.countDocuments({ lastActiveAt: { $gte: last24h } }),
      Meal.countDocuments(),
      Meal.countDocuments({ date: { $gte: startOfToday } }),
      User.aggregate([{ $group: { _id: null, total: { $sum: "$totalScans" } } }]),
      User.aggregate([
        { $match: { lastScanDate: todayIST } },
        { $group: { _id: null, total: { $sum: "$dailyScans" } } },
      ]),
      Meal.aggregate([{ $group: { _id: "$engine", count: { $sum: 1 } } }]),
      Meal.aggregate([
        { $match: { date: {$gte: sevenDaysAgo } } },
        {
          $group: {
            _id: {
              $dateToString: { format: "\%Y-\%m-\%d", date: "$date", timezone: "Asia/Kolkata" },
            },
            meals: { $sum: 1 },
            avgCalories: { $avg: "$totals.calories" },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

    res.json({
      kpis: {
        totalUsers,
        googleUsers,
        bannedUsers,
        active24h,
        totalMeals,
        mealsToday,
        totalScans: scanAgg[0]?.total || 0,
        scansToday: todayScanAgg[0]?.total || 0,
        dailyScanLimit: DAILY_SCAN_LIMIT,
      },
      engineBreakdown: engineBreakdown.map((e) => ({
        engine: e._id || "unknown",
        count: e.count,
      })),
      weeklyActivity: weeklyMeals.map((d) => ({
        date: d._id,
        meals: d.meals,
        avgCalories: Math.round(d.avgCalories || 0),
      })),
    });
  } catch (err) {
    console.error("Admin overview error:", err);
    res.status(500).json({ message: "Failed to load admin overview" });
  }
});

// GET /admin/users — Searchable user directory with live meal & scan counts
router.get("/users", async (req, res) => {
  try {
    const search = (req.query.search || "").trim();
    const filter = search
      ? {
          $or: [
            { name: { $regex: search,$options: "i" } },
            { email: { $regex: search,$options: "i" } },
          ],
        }
      : {};

    const users = await User.find(filter)
      .select("-password")
      .sort({ lastActiveAt: -1, createdAt: -1 })
      .lean();

    const mealStats = await Meal.aggregate([
      {
        $group: {
          _id: "$userId",
          mealCount: { $sum: 1 },
          lastMealAt: { $max: "$date" },
          avgCalories: { $avg: "$totals.calories" },
        },
      },
    ]);

    const mealMap = new Map(mealStats.map((m) => [m._id.toString(), m]));
    const todayIST = getTodayIST();

    const formatted = users.map((u) => {
      const stat = mealMap.get(u._id.toString()) || {};
      const usedToday = u.lastScanDate === todayIST ? u.dailyScans || 0 : 0;
      const isAdmin = u.role === "admin";
      return {
        id: u._id,
        name: u.name,
        email: u.email,
        avatar: u.avatar || "",
        role: u.role || "user",
        authProvider: u.authProvider || "local",
        isBanned: Boolean(u.isBanned),
        goalType: u.goalType || "cut",
        dailyGoals: u.dailyGoals || { calories: 2200, protein_g: 150 },
        height: u.height || null,
        weight: u.weight || null,
        mealCount: stat.mealCount || 0,
        lastMealAt: stat.lastMealAt || null,
        avgMealCalories: Math.round(stat.avgCalories || 0),
        scansToday: usedToday,
        scanLimit: isAdmin ? null : DAILY_SCAN_LIMIT,
        totalScans: u.totalScans || 0,
        lastActiveAt: u.lastActiveAt || u.updatedAt,
        createdAt: u.createdAt,
      };
    });

    res.json({ users: formatted });
  } catch (err) {
    console.error("Admin users error:", err);
    res.status(500).json({ message: "Failed to load users" });
  }
});

// GET /admin/users/:id/meals — Inspect a specific user's recent meal logs
router.get("/users/:id/meals", async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select("-password").lean();
    if (!user) return res.status(404).json({ message: "User not found" });

    const meals = await Meal.find({ userId: user._id })
      .sort({ date: -1 })
      .limit(25)
      .lean();

    res.json({
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        goalType: user.goalType,
        dailyGoals: user.dailyGoals,
      },
      meals,
    });
  } catch (err) {
    console.error("Admin user meals error:", err);
    res.status(500).json({ message: "Failed to load user meals" });
  }
});

// POST /admin/users/:id/reset-quota — Reset a friend's daily 15-scan counter to 0
router.post("/users/:id/reset-quota", async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { $set: { dailyScans: 0, lastScanDate: getTodayIST() } },
      { new: true }
    ).select("-password");

    if (!user) return res.status(404).json({ message: "User not found" });
    res.json({ message: `Reset today's scan quota for ${user.name}` });
  } catch (err) {
    res.status(500).json({ message: "Failed to reset quota" });
  }
});

// PATCH /admin/users/:id/ban — Ban or unban a user
router.patch("/users/:id/ban", async (req, res) => {
  try {
    if (req.params.id === req.user.id) {
      return res.status(400).json({ message: "You cannot ban your own admin account" });
    }

    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: "User not found" });
    if (user.role === "admin") {
      return res.status(400).json({ message: "Cannot ban another admin account" });
    }

    user.isBanned = !user.isBanned;
    await user.save();

    res.json({
      message: user.isBanned ? `${user.name} has been suspended` : `${user.name} has been unbanned`,
      isBanned: user.isBanned,
    });
  } catch (err) {
    res.status(500).json({ message: "Failed to update user status" });
  }
});

// DELETE /admin/users/:id — Permanently remove user + their meal logs
router.delete("/users/:id", async (req, res) => {
  try {
    if (req.params.id === req.user.id) {
      return res.status(400).json({ message: "You cannot delete your own admin account" });
    }

    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: "User not found" });
    if (user.role === "admin") {
      return res.status(400).json({ message: "Cannot delete an admin account" });
    }

    await Promise.all([Meal.deleteMany({ userId: user._id }), User.deleteOne({ _id: user._id })]);
    res.json({ message: `Deleted ${user.name} and all their logged meals` });
  } catch (err) {
    res.status(500).json({ message: "Failed to delete user" });
  }
});

module.exports = router;