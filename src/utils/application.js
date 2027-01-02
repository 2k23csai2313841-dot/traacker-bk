import Activity from "../models/Activity.js";

export function normalizeApplication(body) {
  const fields = ["companyName", "role", "url", "type"];
  const normalized = {};
  for (const field of fields) {
    normalized[field] =
      typeof body[field] === "string" ? body[field].trim() : "";
  }
  if (fields.some((field) => !normalized[field])) {
    return {
      error:
        "Company, role, application link, and opportunity type are required",
    };
  }
  if (!["internship", "full_time"].includes(normalized.type)) {
    return { error: "Choose Internship or Full-Time Job" };
  }
  try {
    const url = new URL(normalized.url);
    if (!["http:", "https:"].includes(url.protocol)) throw new Error();
    url.hash = "";
    normalized.url = url.toString().replace(/\/$/, "");
  } catch {
    return { error: "Enter a valid http or https application link" };
  }
  const optionalText = ["location", "notes"];
  for (const field of optionalText) {
    if (body[field] !== undefined) {
      normalized[field] = String(body[field]).trim();
      if (field === "notes" && normalized[field].length > 2000) {
        return { error: "Notes must be 2000 characters or fewer" };
      }
    }
  }
  const enums = {
    workMode: ["remote", "hybrid", "on_site"],
    source: ["linkedin", "company_website", "referral", "other"],
  };
  for (const [field, values] of Object.entries(enums)) {
    if (body[field] !== undefined && body[field] !== "") {
      if (!values.includes(body[field])) return { error: `Invalid ${field}` };
      normalized[field] = body[field];
    } else {
      normalized[field] = undefined;
    }
  }
  if (normalized.type === "internship") {
    if (
      body.stipendInr === "" ||
      body.stipendInr === undefined ||
      body.stipendInr === null
    ) {
      return { error: "Monthly stipend is required for internships" };
    }
    const stipend = Number(body.stipendInr);
    if (!Number.isFinite(stipend) || stipend < 0) {
      return { error: "Enter a valid monthly stipend" };
    }
    normalized.stipendInr = stipend;
    normalized.packageLpa = undefined;
    if (body.ppoLpa !== "" && body.ppoLpa !== undefined && body.ppoLpa !== null) {
      const ppoLpa = Number(body.ppoLpa);
      if (!Number.isFinite(ppoLpa) || ppoLpa < 0 || ppoLpa > 1000) {
        return { error: "Enter a valid PPO package (0-1000 LPA)" };
      }
      normalized.ppoLpa = ppoLpa;
    } else {
      normalized.ppoLpa = undefined;
    }
  } else {
    normalized.stipendInr = undefined;
    normalized.ppoLpa = undefined;
    if (body.packageLpa !== "" && body.packageLpa !== undefined) {
      const packageLpa = Number(body.packageLpa);
      if (!Number.isFinite(packageLpa) || packageLpa < 0 || packageLpa > 1000) {
        return { error: "Enter a valid package" };
      }
      normalized.packageLpa = packageLpa;
    } else {
      normalized.packageLpa = undefined;
    }
  }
  if (body.deadline) {
    const deadline = new Date(body.deadline);
    if (Number.isNaN(deadline.getTime())) return { error: "Invalid deadline" };
    normalized.deadline = deadline;
  } else {
    normalized.deadline = undefined;
  }
  return { value: normalized };
}

export async function recordActivity(userId, application, action) {
  return Activity.create({
    user: userId,
    application: application?._id,
    companyName: application?.companyName || "Application",
    role: application?.role,
    action,
  });
}
