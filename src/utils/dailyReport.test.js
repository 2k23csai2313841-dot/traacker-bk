import assert from "node:assert/strict";
import test from "node:test";
import { buildDailyReportHtml, getDailyScore } from "./dailyReport.js";

test("daily score scales with the target and continues above ten when the target is exceeded", () => {
  assert.equal(getDailyScore(0, 5), 0);
  assert.equal(getDailyScore(2, 5), 4);
  assert.equal(getDailyScore(5, 5), 10);
  assert.equal(getDailyScore(8, 5), 16);
  assert.equal(getDailyScore(1, 3), 3.3);
});

test("a seven-day average reflects every filled application, including above-target forms", () => {
  const dailyCounts = [0, 0, 10, 5, 0, 10, 12];
  const averageScore = (
    dailyCounts.reduce((total, filled) => total + getDailyScore(filled, 10), 0) /
    dailyCounts.length
  ).toFixed(1);

  assert.equal(averageScore, "5.3");
});

test("daily report explains its score using the filled-application target", () => {
  const html = buildDailyReportHtml({
    name: "A User",
    date: "Today",
    summary: {
      added: 3,
      filled: 2,
      notWorking: 0,
      pending: 4,
      total: 5,
      target: 5,
      score: getDailyScore(2, 5),
    },
  });

  assert.match(html, /Daily score: 4\/10/);
  assert.match(html, /2 of 5 applications marked filled toward your daily target/);
  assert.match(html, /Applications marked filled in last 24 hours/);
  assert.match(html, /can exceed 10 when you pass your target/);
});
