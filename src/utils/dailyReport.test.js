import assert from "node:assert/strict";
import test from "node:test";
import { buildDailyReportHtml, getIstDayRange } from "./dailyReport.js";

test("daily report range follows IST midnight", () => {
  const { dateKey, start, end } = getIstDayRange(
    new Date("2026-12-09T01:00:00.000Z"),
  );

  assert.equal(dateKey, "2026-12-09");
  assert.equal(start.toISOString(), "2026-12-08T18:30:00.000Z");
  assert.equal(end.toISOString(), "2026-12-09T18:30:00.000Z");
});

test("daily report HTML escapes user-controlled values and limits links to http(s)", () => {
  const html = buildDailyReportHtml({
    name: "<script>alert(1)</script>",
    date: "Tuesday, 9 December 2026",
    clientUrl: "https://applytrack.example",
    summary: {
      added: 1,
      filled: 0,
      notWorking: 0,
      updates: 0,
      activityCount: 1,
      pending: 1,
      total: 1,
    },
    activities: [
      {
        companyName: "<img src=x onerror=alert(1)>",
        role: "Engineer & Intern",
        action: "created",
        occurredAt: "2026-12-09T08:00:00.000Z",
        application: {
          _id: "application-123",
          url: "javascript:alert(1)",
        },
      },
    ],
  });

  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(html, /Engineer &amp; Intern/);
  assert.match(html, /Pending today/);
  assert.match(html, /https:\/\/applytrack\.example\/applications\//);
  assert.match(html, /View in ApplyTrack/);
  assert.match(html, /1 activity update/);
  assert.match(html, /href="https:\/\/applytrack\.example\/activity"/);
  assert.match(html, /Open today&apos;s activity/);
  assert.doesNotMatch(html, /href="javascript:/);
});

test("daily report links deleted-application activity to the client activity page", () => {
  const html = buildDailyReportHtml({
    name: "ApplyTrack user",
    date: "Tuesday, 9 December 2026",
    clientUrl: "https://applytrack.example/",
    summary: {
      added: 0,
      filled: 0,
      notWorking: 0,
      updates: 1,
      activityCount: 1,
      pending: 0,
      total: 0,
    },
    activities: [
      {
        companyName: "Example Co",
        role: "Engineer",
        action: "deleted",
        occurredAt: "2026-12-09T08:00:00.000Z",
        application: null,
      },
    ],
  });

  assert.match(html, /href="https:\/\/applytrack\.example\/activity"/);
});
