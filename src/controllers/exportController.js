import Application from "../models/Application.js";

const columns = [
  "_id",
  "user",
  "companyName",
  "role",
  "url",
  "type",
  "packageLpa",
  "ppoLpa",
  "stipendInr",
  "status",
  "deadline",
  "location",
  "workMode",
  "source",
  "notes",
  "filledAt",
  "notWorkingAt",
  "statusHistory",
  "createdAt",
  "updatedAt",
];

function formatCsvValue(value) {
  if (value == null) return "";
  const serialized =
    value instanceof Date
      ? value.toISOString()
      : typeof value === "object"
        ? JSON.stringify(value)
        : String(value);
  const safeValue = /^[\u0000-\u0020]*[=+\-@]/.test(serialized)
    ? `'${serialized}`
    : serialized;
  return `"${safeValue.replaceAll('"', '""')}"`;
}

export function serializeApplicationsCsv(applications) {
  return (
    "\uFEFF" +
    [
      columns.join(","),
      ...applications.map((application) =>
        columns.map((column) => formatCsvValue(application[column])).join(","),
      ),
    ].join("\r\n")
  );
}

export async function exportApplications(request, response) {
  const applications = await Application.find({ user: request.userId })
    .sort({ createdAt: -1 })
    .lean();
  response.setHeader("Content-Type", "text/csv; charset=utf-8");
  response.setHeader("Cache-Control", "private, no-store");
  response.setHeader(
    "Content-Disposition",
    'attachment; filename="applytrack-applications.csv"',
  );
  return response.send(serializeApplicationsCsv(applications));
}
