import Activity from "../models/Activity.js";
import Application from "../models/Application.js";
import User from "../models/User.js";

export function getPpoStats(applications) {
  const ppoPackages = applications
    .filter((item) => item.type === "internship" && item.ppoLpa != null)
    .map((item) => item.ppoLpa);
  return {
    ppoCount: ppoPackages.length,
    averagePpoLpa: ppoPackages.length
      ? ppoPackages.reduce((total, value) => total + value, 0) /
        ppoPackages.length
      : null,
  };
}

export function getResolvedApplicationCount(applications) {
  return applications.filter(
    (item) => item.status === "filled" || item.status === "not_working",
  ).length;
}

function getISTDateKey(date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function getCurrentStreak(applications, target, now = new Date()) {
  const filledByDate = new Map();
  for (const application of applications) {
    if (application.filledAt) {
      const key = getISTDateKey(application.filledAt);
      filledByDate.set(key, (filledByDate.get(key) || 0) + 1);
    }
  }

  const todayKey = getISTDateKey(now);
  const todayParts = todayKey.split("-").map(Number);
  const yesterday = new Date(
    Date.UTC(todayParts[0], todayParts[1] - 1, todayParts[2] - 1, 12),
  );
  const yesterdayKey = getISTDateKey(yesterday);
  let streak = 0;
  let current =
    (filledByDate.get(todayKey) || 0) >= target ? todayKey : yesterdayKey;

  while ((filledByDate.get(current) || 0) >= target) {
    streak += 1;
    const [year, month, day] = current.split("-").map(Number);
    current = getISTDateKey(new Date(Date.UTC(year, month - 1, day - 1, 12)));
  }
  return streak;
}

export function buildActivitySeries(
  applications,
  days,
  endOffsetDays = 0,
  now = new Date(),
) {
  const todayKey = getISTDateKey(now);
  const [year, month, day] = todayKey.split("-").map(Number);
  const addedByDate = new Map();
  const filledByDate = new Map();
  for (const application of applications) {
    const createdKey = getISTDateKey(application.createdAt);
    addedByDate.set(createdKey, (addedByDate.get(createdKey) || 0) + 1);
    if (application.filledAt) {
      const filledKey = getISTDateKey(application.filledAt);
      filledByDate.set(filledKey, (filledByDate.get(filledKey) || 0) + 1);
    }
  }
  return Array.from({ length: days }, (_, index) => {
    const date = new Date(
      Date.UTC(year, month - 1, day - days - endOffsetDays + index + 1, 12),
    );
    const key = getISTDateKey(date);
    return {
      date: key,
      added: addedByDate.get(key) || 0,
      filled: filledByDate.get(key) || 0,
    };
  });
}

export function getAnalyticsStats(applications) {
  const packages = applications
    .filter((item) => item.type === "full_time" && item.packageLpa != null)
    .map((item) => item.packageLpa);
  const countOptions = (field, options) =>
    options.map(([value, name]) => ({
      name,
      value: applications.filter((item) => item[field] === value).length,
    }));

  return {
    ...getPpoStats(applications),
    averagePackageLpa: packages.length
      ? packages.reduce((total, value) => total + value, 0) / packages.length
      : null,
    highestPackageLpa: packages.length
      ? packages.reduce((highest, value) => Math.max(highest, value))
      : null,
    sourceBreakdown: countOptions("source", [
      ["linkedin", "LinkedIn"],
      ["company_website", "Company website"],
      ["referral", "Referral"],
      ["other", "Other"],
    ]),
    workModeBreakdown: countOptions("workMode", [
      ["remote", "Remote"],
      ["hybrid", "Hybrid"],
      ["on_site", "On-site"],
    ]),
  };
}

export async function getDashboard(request, response) {
  const requestedDays =
    request.query.days === undefined ? 7 : Number(request.query.days);
  if (![7, 30].includes(requestedDays)) {
    return response.status(400).json({ message: "Days must be 7 or 30" });
  }
  const [applications, recentActivity, user] = await Promise.all([
    Application.find({ user: request.userId })
      .select(
        "createdAt filledAt status type packageLpa ppoLpa source workMode",
      )
      .lean(),
    Activity.find({ user: request.userId })
      .sort({ occurredAt: -1 })
      .limit(8)
      .lean(),
    User.findById(request.userId).select("preferences"),
  ]);
  const now = new Date();
  const todayKey = getISTDateKey(now);
  const activity = buildActivitySeries(applications, requestedDays, 0, now);
  const previousActivity = buildActivitySeries(
    applications,
    requestedDays,
    requestedDays,
    now,
  );
  const weekly =
    requestedDays === 7
      ? activity
      : buildActivitySeries(applications, 7, 0, now);
  const filled = applications.filter((item) => item.status === "filled").length;
  return response.json({
    stats: {
      total: applications.length,
      filled,
      pending: applications.filter((item) => item.status === "pending").length,
      notWorking: applications.filter((item) => item.status === "not_working")
        .length,
      resolved: getResolvedApplicationCount(applications),
      addedToday: applications.filter(
        (item) => getISTDateKey(item.createdAt) === todayKey,
      ).length,
      filledToday: applications.filter(
        (item) => item.filledAt && getISTDateKey(item.filledAt) === todayKey,
      ).length,
      internships: applications.filter((item) => item.type === "internship")
        .length,
      jobs: applications.filter((item) => item.type === "full_time").length,
      ...getAnalyticsStats(applications),
      completion: applications.length
        ? Math.round((filled / applications.length) * 100)
        : 0,
      target: user?.preferences?.dailyTarget || 5,
      currentStreak: getCurrentStreak(
        applications,
        user?.preferences?.dailyTarget || 5,
        now,
      ),
    },
    weekly,
    activity,
    previousActivity,
    recentActivity,
  });
}

export async function getCalendar(request, response) {
  const [applications, user] = await Promise.all([
    Application.find({ user: request.userId })
      .sort({ createdAt: -1 })
      .limit(500)
      .lean(),
    User.findById(request.userId).select("preferences.dailyTarget").lean(),
  ]);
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
  return response.json({
    events,
    applications,
    target: user?.preferences?.dailyTarget || 5,
  });
}

export async function getActivity(request, response) {
  const page = Math.max(1, Number.parseInt(request.query.page, 10) || 1);
  const limit = 20;
  const query = { user: request.userId };
  const [activities, total] = await Promise.all([
    Activity.find(query)
      .sort({ occurredAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Activity.countDocuments(query),
  ]);
  return response.json({
    activities,
    total,
    page,
    limit,
    pages: Math.ceil(total / limit),
  });
}
