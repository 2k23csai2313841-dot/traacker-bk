import assert from "node:assert/strict";
import test from "node:test";
import { serializeApplicationsCsv } from "./exportController.js";

test("CSV export includes every application field and serializes history", () => {
  const csv = serializeApplicationsCsv([
    {
      _id: "application-id",
      user: "user-id",
      companyName: "Acme, Inc.",
      role: "Engineer",
      url: "https://example.com/jobs/1",
      type: "full_time",
      packageLpa: 12,
      ppoLpa: null,
      stipendInr: null,
      status: "filled",
      deadline: new Date("2026-12-31T00:00:00.000Z"),
      location: "Remote",
      workMode: "remote",
      source: "company_website",
      notes: 'Said "hello"\nFollow up',
      filledAt: new Date("2026-12-20T00:00:00.000Z"),
      notWorkingAt: null,
      statusHistory: [
        { status: "pending", changedAt: "2026-12-01T00:00:00.000Z" },
        { status: "filled", changedAt: "2026-12-20T00:00:00.000Z" },
      ],
      createdAt: new Date("2026-12-01T00:00:00.000Z"),
      updatedAt: new Date("2026-12-20T00:00:00.000Z"),
    },
  ]);

  assert.ok(
    csv.startsWith(
      "\uFEFF_id,user,companyName,role,url,type,packageLpa,ppoLpa,stipendInr,status,deadline,location,workMode,source,notes,filledAt,notWorkingAt,statusHistory,createdAt,updatedAt\r\n",
    ),
  );
  assert.ok(csv.includes('"Acme, Inc."'));
  assert.ok(csv.includes('"Said ""hello""\nFollow up"'));
  assert.ok(
    csv.includes(
      '"[{""status"":""pending"",""changedAt"":""2026-12-01T00:00:00.000Z""},{""status"":""filled"",""changedAt"":""2026-12-20T00:00:00.000Z""}]"',
    ),
  );
  assert.ok(csv.includes('"2026-12-31T00:00:00.000Z"'));
});

test("CSV export neutralizes spreadsheet formulas in string fields", () => {
  const csv = serializeApplicationsCsv([
    { companyName: "\t=HYPERLINK(\"https://example.com\")" },
  ]);

  assert.ok(csv.includes('"\'\t=HYPERLINK(""https://example.com"")"'));
});
