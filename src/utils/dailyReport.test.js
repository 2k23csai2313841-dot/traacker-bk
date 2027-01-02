import assert from "node:assert/strict";
import test from "node:test";
import { buildDailyReportHtml } from "./dailyReport.js";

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
    },
  });

  assert.match(html, /Daily score: 2\/5/);
  assert.match(html, /2 of 5 applications marked filled toward your daily target/);
  assert.match(html, /Applications marked filled in last 24 hours/);
  assert.match(html, /can exceed it/);
});
