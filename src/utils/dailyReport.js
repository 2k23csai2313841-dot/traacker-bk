export function getLast24HourRange(now = new Date()) {
  const end = new Date(now);
  return {
    start: new Date(end.getTime() - 24 * 60 * 60 * 1000),
    end,
  };
}

export function getDailyScore(filled, target) {
  return Math.round((filled / target) * 100) / 10;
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

export function buildDailyReportHtml({ name, date, summary }) {
  const cards = [
    { label: "Added in last 24 hours", value: summary.added, color: "#435fc5" },
    { label: "Applications marked filled in last 24 hours", value: summary.filled, color: "#318365" },
    { label: "Links flagged in last 24 hours", value: summary.notWorking, color: "#b65a55" },
    { label: "Pending applications", value: summary.pending, color: "#a47d36" },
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
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Your ApplyTrack last 24 hours summary</title>
  <style>
    body{margin:0;padding:0;background:#f4f6fa;font-family:Arial,Helvetica,sans-serif}
    table{border-spacing:0}
    @media only screen and (max-width:620px){
      .email-shell{width:100%!important}
      .email-padding{padding-left:18px!important;padding-right:18px!important}
      .summary-cell{width:50%!important;display:inline-block!important;box-sizing:border-box}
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
            <td align="right" style="color:#7a8292;font-size:11px;">LAST 24 HOURS · IST</td>
          </tr></table>
        </td></tr>
        <tr><td class="email-padding" style="padding:30px 34px 20px;">
          <p style="margin:0 0 8px;color:#7a8292;font-size:11px;letter-spacing:1.2px;text-transform:uppercase;">${escapeHtml(date)}</p>
          <h1 class="email-title" style="margin:0;color:#20283a;font-size:28px;line-height:1.25;font-weight:700;">Your day, at a glance.</h1>
          <p style="margin:11px 0 0;color:#687184;font-size:14px;line-height:1.6;">Hi ${escapeHtml(name)}, here&apos;s the progress you made on your job search in the last 24 hours.</p>
        </td></tr>
        <tr><td class="email-padding" style="padding:8px 28px 20px;">
          <table role="presentation" width="100%"><tr>${cards}</tr></table>
        </td></tr>
        <tr><td class="email-padding" style="padding:0 34px 20px;">
          <div style="padding:16px 18px;border:1px solid #dcebe4;border-radius:10px;background:#f4faf7;">
            <strong style="color:#287554;font-size:20px;">Daily score: ${summary.score}/10</strong>
            <p style="margin:7px 0 0;color:#687184;font-size:12px;line-height:1.6;">${summary.filled} of ${summary.target} application${summary.target === 1 ? "" : "s"} marked filled toward your daily target. Score = filled applications ÷ daily target × 10, and can exceed 10 when you pass your target.</p>
          </div>
        </td></tr>
        <tr><td class="email-padding" style="padding:0 34px 20px;">
          <p style="margin:0;color:#7a8292;font-size:12px;line-height:1.6;">Keep showing up for your search, one thoughtful step at a time.</p>
        </td></tr>
        <tr><td class="email-padding" style="padding:18px 34px;border-top:1px solid #edf0f4;background:#fafbfc;">
          <p style="margin:0;color:#9299a8;font-size:10px;line-height:1.6;">Activity in this summary covers ${escapeHtml(date)} in Indian Standard Time (IST). Pending shows all applications still pending when this report was generated.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}
