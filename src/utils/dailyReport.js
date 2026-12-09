const istDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const actionLabels = {
  created: "Application added",
  filled: "Form submitted",
  not_working: "Link reported unavailable",
  updated: "Application updated",
  deleted: "Application removed",
  restored: "Application restored to pending",
};

export function getIstDayRange(now = new Date()) {
  const dateKey = istDateFormatter.format(now);
  const start = new Date(`${dateKey}T00:00:00+05:30`);
  return {
    dateKey,
    start,
    end: new Date(start.getTime() + 24 * 60 * 60 * 1000),
  };
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

function formatIstTime(value) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function safeApplicationUrl(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.toString() : null;
  } catch {
    return null;
  }
}

function safeClientActivityUrl(value, applicationId) {
  const baseUrl = safeApplicationUrl(value);
  if (!baseUrl) return null;

  const url = new URL(baseUrl);
  url.pathname = applicationId
    ? `/applications/${encodeURIComponent(String(applicationId))}`
    : "/activity";
  url.search = "";
  url.hash = "";
  return url.toString();
}

export function buildDailyReportHtml({
  name,
  date,
  clientUrl,
  summary,
  activities,
}) {
  const rows = activities.length
    ? activities
        .map((activity) => {
          const label = actionLabels[activity.action] || "Application update";
          const url = safeApplicationUrl(activity.application?.url);
          const activityUrl = safeClientActivityUrl(
            clientUrl,
            activity.application?._id,
          );
          const company = escapeHtml(activity.companyName);
          const role = escapeHtml(activity.role);
          const companyContent = url
            ? `<a href="${escapeHtml(url)}" style="color:#334fc4;text-decoration:none;">${company}</a>`
            : company;
          const activityLink = activityUrl
            ? `<a href="${escapeHtml(activityUrl)}" style="display:inline-block;margin-top:7px;color:#566be0;font-size:11px;text-decoration:none;">View in ApplyTrack</a>`
            : "";

          return `<tr>
            <td style="padding:14px 16px;border-bottom:1px solid #edf0f4;">
              <strong style="display:block;color:#20283a;font-size:14px;font-weight:600;">${companyContent}</strong>
              <span style="display:block;margin-top:4px;color:#7a8292;font-size:12px;">${role}</span>
              ${activityLink}
            </td>
            <td style="padding:14px 12px;border-bottom:1px solid #edf0f4;color:#596174;font-size:12px;white-space:nowrap;">${escapeHtml(label)}</td>
            <td style="padding:14px 16px;border-bottom:1px solid #edf0f4;color:#7a8292;font-size:12px;text-align:right;white-space:nowrap;">${escapeHtml(formatIstTime(activity.occurredAt))} IST</td>
          </tr>`;
        })
        .join("")
    : `<tr><td colspan="3" style="padding:28px 16px;color:#7a8292;font-size:13px;text-align:center;">No application activity today. A little breathing room is progress too.</td></tr>`;

  const cards = [
    { label: "Added today", value: summary.added, color: "#435fc5" },
    { label: "Forms submitted", value: summary.filled, color: "#318365" },
    { label: "Links flagged", value: summary.notWorking, color: "#b65a55" },
    { label: "Pending today", value: summary.pending, color: "#a47d36" },
    { label: "Total tracked", value: summary.total, color: "#20283a" },
  ]
    .map(
      ({ label, value, color }) => `      <td class="summary-cell" style="width:20%;padding:0 6px 10px;">
        <div style="min-height:84px;padding:15px 14px;border:1px solid #e9edf3;border-radius:10px;background:#ffffff;">
          <strong style="display:block;color:${color};font-size:23px;line-height:1.2;">${value}</strong>
          <span style="display:block;margin-top:7px;color:#7a8292;font-size:11px;">${label}</span>
        </div>
      </td>`,
    )
    .join("");
  const activityPageUrl = safeClientActivityUrl(clientUrl);
  const activityButton = activityPageUrl
    ? `<a href="${escapeHtml(activityPageUrl)}" style="display:inline-block;padding:11px 16px;border:1px solid #566be0;border-radius:7px;background:#566be0;color:#ffffff;font-size:12px;font-weight:600;line-height:1.2;text-decoration:none;">Open today&apos;s activity</a>`
    : "";
  const activityCountLabel =
    summary.activityCount === 1 ? "activity update" : "activity updates";

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Your ApplyTrack daily summary</title>
  <style>
    body{margin:0;padding:0;background:#f4f6fa;font-family:Arial,Helvetica,sans-serif}
    table{border-spacing:0}
    @media only screen and (max-width:620px){
      .email-shell{width:100%!important}
      .email-padding{padding-left:18px!important;padding-right:18px!important}
      .summary-cell{width:50%!important;display:inline-block!important;box-sizing:border-box}
      .activity-time{display:none!important}
      .email-title{font-size:24px!important}
    }
  </style>
</head>
<body style="margin:0;padding:0;background:#f4f6fa;">
  <table role="presentation" width="100%" style="background:#f4f6fa;">
    <tr><td align="center" style="padding:32px 12px;">
      <table role="presentation" class="email-shell" width="640" style="width:100%;max-width:640px;border:1px solid #e8ebf1;border-radius:16px;overflow:hidden;background:#ffffff;">
        <tr><td class="email-padding" style="padding:26px 34px;border-bottom:1px solid #edf0f4;">
          <table role="presentation" width="100%"><tr>
            <td><span style="display:inline-block;width:28px;height:28px;border-radius:8px;background:#566be0;color:#ffffff;font-size:18px;font-weight:bold;line-height:28px;text-align:center;vertical-align:middle;">a</span>
              <span style="margin-left:8px;color:#20283a;font-size:16px;font-weight:700;vertical-align:middle;">ApplyTrack</span></td>
            <td align="right" style="color:#7a8292;font-size:11px;">DAILY REPORT · IST</td>
          </tr></table>
        </td></tr>
        <tr><td class="email-padding" style="padding:30px 34px 20px;">
          <p style="margin:0 0 8px;color:#7a8292;font-size:11px;letter-spacing:1.2px;text-transform:uppercase;">${escapeHtml(date)}</p>
          <h1 class="email-title" style="margin:0;color:#20283a;font-size:28px;line-height:1.25;font-weight:700;">Your day, at a glance.</h1>
          <p style="margin:11px 0 0;color:#687184;font-size:14px;line-height:1.6;">Hi ${escapeHtml(name)}, here&apos;s the progress you made on your job search today.</p>
          <p style="margin:14px 0 16px;color:#596174;font-size:13px;line-height:1.6;"><strong>${summary.activityCount} ${activityCountLabel}</strong> recorded today: ${summary.added} added, ${summary.filled} submitted, and ${summary.notWorking} links flagged.</p>
          ${activityButton}
        </td></tr>
        <tr><td class="email-padding" style="padding:8px 28px 20px;">
          <table role="presentation" width="100%"><tr>${cards}</tr></table>
        </td></tr>
        <tr><td class="email-padding" style="padding:4px 34px 22px;">
          <h2 style="margin:0 0 10px;color:#20283a;font-size:16px;line-height:1.4;">Today&apos;s activity</h2>
          <table role="presentation" width="100%" style="border:1px solid #edf0f4;border-radius:10px;">
            <thead><tr>
              <th align="left" style="padding:11px 16px;color:#9299a8;font-size:10px;font-weight:600;text-transform:uppercase;">Application</th>
              <th align="left" style="padding:11px 12px;color:#9299a8;font-size:10px;font-weight:600;text-transform:uppercase;">Update</th>
              <th align="right" class="activity-time" style="padding:11px 16px;color:#9299a8;font-size:10px;font-weight:600;text-transform:uppercase;">Time</th>
            </tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </td></tr>
        <tr><td class="email-padding" style="padding:0 34px 20px;">
          <p style="margin:0;color:#7a8292;font-size:12px;line-height:1.6;">Keep showing up for your search, one thoughtful step at a time.</p>
        </td></tr>
        </td></tr>
        <tr><td class="email-padding" style="padding:18px 34px;border-top:1px solid #edf0f4;background:#fafbfc;">
          <p style="margin:0;color:#9299a8;font-size:10px;line-height:1.6;">This summary uses your ApplyTrack activity for ${escapeHtml(date)} in Indian Standard Time (IST). Pending shows all applications still pending when this report was generated.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}
