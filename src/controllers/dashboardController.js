import Activity from "../models/Activity.js";
import Application from "../models/Application.js";
import User from "../models/User.js";

export async function getDashboard(request, response) {
  const [applications, recentActivity, user] = await Promise.all([
    Application.find({ user: request.userId })
      .select("createdAt filledAt status type packageLpa")
      .lean(),
    Activity.find({ user: request.userId })
      .sort({ occurredAt: -1 })
      .limit(8)
      .lean(),
    User.findById(request.userId).select("preferences"),
  ]);
  const dayKey = (date) =>
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  const todayKey = dayKey(new Date());
  const [year, month, day] = todayKey.split("-").map(Number);
  const weekly = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 1, day - 6 + index, 12));
    const key = dayKey(date);
    return {
      date: key,
      added: applications.filter((item) => dayKey(item.createdAt) === key)
        .length,
      filled: applications.filter(
        (item) => item.filledAt && dayKey(item.filledAt) === key,
      ).length,
    };
  });
  const filled = applications.filter((item) => item.status === "filled").length;
  return response.json({
    stats: {
      total: applications.length,
      filled,
      pending: applications.filter((item) => item.status === "pending").length,
      notWorking: applications.filter((item) => item.status === "not_working")
        .length,
      addedToday: applications.filter(
        (item) => dayKey(item.createdAt) === todayKey,
      ).length,
      filledToday: applications.filter(
        (item) => item.filledAt && dayKey(item.filledAt) === todayKey,
      ).length,
      internships: applications.filter((item) => item.type === "internship")
        .length,
      jobs: applications.filter((item) => item.type === "full_time").length,
      completion: applications.length
        ? Math.round((filled / applications.length) * 100)
        : 0,
      target: user?.preferences?.dailyTarget || 5,
    },
    weekly,
    recentActivity,
  });
}

export async function getCalendar(request, response) {
  const applications = await Application.find({ user: request.userId })
    .sort({ createdAt: -1 })
    .limit(500)
    .lean();
  const events = [];
  for (const application of applications) {
    events.push({
      id: `${application._id}-created`,
      title: `${application.companyName} added`,
      date: application.createdAt,
      kind: "created",
      applicationId: application._id,
    });
    if (application.filledAt) {
      events.push({
        id: `${application._id}-filled`,
        title: `${application.companyName} filled`,
        date: application.filledAt,
        kind: "filled",
        applicationId: application._id,
      });
    }
    if (application.notWorkingAt) {
      events.push({
        id: `${application._id}-broken`,
        title: `${application.companyName} link issue`,
        date: application.notWorkingAt,
        kind: "not_working",
        applicationId: application._id,
      });
    }
    if (application.deadline) {
      events.push({
        id: `${application._id}-deadline`,
        title: `${application.companyName} deadline`,
        date: application.deadline,
        kind: "deadline",
        applicationId: application._id,
      });
    }
  }
  return response.json({ events, applications });
}

export async function getActivity(request, response) {
  const activities = await Activity.find({ user: request.userId })
    .sort({ occurredAt: -1 })
    .limit(200)
    .lean();
  return response.json({ activities });
}
