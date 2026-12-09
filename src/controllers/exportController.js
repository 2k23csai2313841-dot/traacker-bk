import Application from "../models/Application.js";

export async function exportApplications(request, response) {
  const applications = await Application.find({ user: request.userId })
    .sort({ createdAt: -1 })
    .lean();
  const columns = [
    "companyName",
    "role",
    "type",
    "url",
    "status",
    "packageLpa",
    "stipendInr",
    "location",
    "deadline",
    "createdAt",
    "filledAt",
  ];
  const escape = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
  const csv = [
    columns.join(","),
    ...applications.map((item) =>
      columns.map((key) => escape(item[key])).join(","),
    ),
  ].join("\r\n");
  response.setHeader("Content-Type", "text/csv; charset=utf-8");
  response.setHeader(
    "Content-Disposition",
    "attachment; filename=applytrack-applications.csv",
  );
  return response.send(csv);
}
