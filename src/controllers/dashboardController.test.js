import assert from "node:assert/strict";
import test from "node:test";
import Activity from "../models/Activity.js";
import {
  buildActivitySeries,
  getCurrentStreak,
  getAnalyticsStats,
  getActivity,
  getPpoStats,
  getResolvedApplicationCount,
} from "./dashboardController.js";

test("PPO stats count only internship packages, including zero-valued packages", () => {
  assert.deepEqual(
    getPpoStats([
      { type: "internship", ppoLpa: 0 },
      { type: "internship", ppoLpa: 12 },
      { type: "internship" },
      { type: "full_time", ppoLpa: 30 },
    ]),
    { ppoCount: 2, averagePpoLpa: 6 },
  );
});

test("PPO stats return no average when no internship package is recorded", () => {
  assert.deepEqual(
    getPpoStats([{ type: "internship" }, { type: "full_time", ppoLpa: 20 }]),
    { ppoCount: 0, averagePpoLpa: null },
  );
});

test("resolved applications count filled and unavailable links, but not pending items", () => {
  assert.equal(
    getResolvedApplicationCount([
      { status: "filled" },
      { status: "not_working" },
      { status: "pending" },
      { status: "pending" },
    ]),
    2,
  );
});

test("current streak counts consecutive target days in IST and resets after a missed day", () => {
  const now = new Date("2027-01-03T08:00:00+05:30");
  const filled = (date, count) =>
    Array.from({ length: count }, (_, index) => ({
      filledAt: new Date(
        `${date}T${String(index + 8).padStart(2, "0")}:00:00+05:30`,
      ),
    }));

  assert.equal(
    getCurrentStreak(
      [
        ...filled("2027-01-03", 2),
        ...filled("2027-01-02", 2),
        ...filled("2027-01-01", 2),
      ],
      2,
      now,
    ),
    3,
  );
  assert.equal(
    getCurrentStreak(
      [...filled("2027-01-03", 1), ...filled("2027-01-01", 2)],
      2,
      now,
    ),
    0,
  );
  assert.equal(getCurrentStreak(filled("2027-01-02", 2), 2, now), 1);
});

test("activity series returns adjacent current and previous periods without overlap", () => {
  const applications = [
    {
      createdAt: new Date("2027-01-01T08:00:00Z"),
      filledAt: new Date("2027-01-01T09:00:00Z"),
    },
    {
      createdAt: new Date("2026-12-31T08:00:00Z"),
      filledAt: new Date("2026-12-31T09:00:00Z"),
    },
  ];
  const now = new Date("2027-01-01T12:00:00+05:30");

  assert.deepEqual(
    buildActivitySeries(applications, 1, 0, now),
    [{ date: "2027-01-01", added: 1, filled: 1 }],
  );
  assert.deepEqual(
    buildActivitySeries(applications, 1, 1, now),
    [{ date: "2026-12-31", added: 1, filled: 1 }],
  );
});

test("analytics summary uses full-time packages and recorded source and work modes", () => {
  const stats = getAnalyticsStats([
    {
      type: "full_time",
      packageLpa: 0,
      source: "referral",
      workMode: "remote",
    },
    {
      type: "full_time",
      packageLpa: 24,
      source: "referral",
      workMode: "hybrid",
    },
    { type: "internship", ppoLpa: 12, source: "linkedin" },
    { type: "full_time", source: "linkedin" },
  ]);

  assert.equal(stats.averagePackageLpa, 12);
  assert.equal(stats.highestPackageLpa, 24);
  assert.equal(stats.sourceBreakdown.find((item) => item.name === "Referral").value, 2);
  assert.equal(stats.workModeBreakdown.find((item) => item.name === "Remote").value, 1);
  assert.equal(stats.ppoCount, 1);
});

test("analytics summary handles empty package and breakdown data", () => {
  const stats = getAnalyticsStats([]);

  assert.equal(stats.averagePackageLpa, null);
  assert.equal(stats.highestPackageLpa, null);
  assert.equal(stats.ppoCount, 0);
  assert.ok(stats.sourceBreakdown.every((item) => item.value === 0));
  assert.ok(stats.workModeBreakdown.every((item) => item.value === 0));
});

test("activity endpoint returns a page with total and pagination metadata", async () => {
  const originalFind = Activity.find;
  const originalCountDocuments = Activity.countDocuments;
  const calls = {};
  const activities = [{ _id: "activity-21" }];
  Activity.find = (query) => {
    calls.query = query;
    const cursor = {
      sort(value) {
        calls.sort = value;
        return cursor;
      },
      skip(value) {
        calls.skip = value;
        return cursor;
      },
      limit(value) {
        calls.limit = value;
        return cursor;
      },
      lean() {
        return Promise.resolve(activities);
      },
    };
    return cursor;
  };
  Activity.countDocuments = async (query) => {
    calls.countQuery = query;
    return 41;
  };
  try {
    let result;
    await getActivity(
      { userId: "user-1", query: { page: "2" } },
      { json: (payload) => (result = payload) },
    );

    assert.deepEqual(calls.query, { user: "user-1" });
    assert.deepEqual(calls.countQuery, calls.query);
    assert.equal(calls.skip, 20);
    assert.equal(calls.limit, 20);
    assert.deepEqual(result, {
      activities,
      total: 41,
      page: 2,
      limit: 20,
      pages: 3,
    });
  } finally {
    Activity.find = originalFind;
    Activity.countDocuments = originalCountDocuments;
  }
});
