import Activity from "../models/Activity.js";
import Application from "../models/Application.js";
import User from "../models/User.js";
import { buildDailyReportHtml, getIstDayRange } from "../utils/dailyReport.js";
import { sendMailApi } from "../utils/mailApi.js";

export function createReportController(clientUrl) {
  return {
    async sendDailyReport(request, response) {
      const requestedEmail = String(request.params.emailId || "")
        .trim()
        .toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(requestedEmail)) {
        return response
          .status(400)
          .json({ message: "Provide a valid email address" });
      }

      const user = await User.findById(request.userId).select("name email");
      if (!user) {
        return response.status(401).json({ message: "Account not found" });
      }
      if (requestedEmail !== user.email) {
        return response.status(403).json({
          message: "You can only send a report to your own account email",
        });
      }
      if (!process.env.mail_Api) {
        return response.status(503).json({
          message:
            "Daily report email is unavailable because the mail API is not configured",
        });
      }

      const { dateKey, start, end } = getIstDayRange();
      const activityQuery = {
        user: user._id,
        occurredAt: { $gte: start, $lt: end },
      };
      const [added, filled, notWorking, updates, pending, total, activities] =
        await Promise.all([
          Activity.countDocuments({ ...activityQuery, action: "created" }),
          Activity.countDocuments({ ...activityQuery, action: "filled" }),
          Activity.countDocuments({ ...activityQuery, action: "not_working" }),
          Activity.countDocuments({
            ...activityQuery,
            action: { $in: ["updated", "deleted", "restored"] },
          }),
          Application.countDocuments({ user: user._id, status: "pending" }),
          Application.countDocuments({ user: user._id }),
          Activity.find(activityQuery)
            .sort({ occurredAt: -1 })
            .limit(30)
            .populate("application", "url")
            .lean(),
        ]);

      const summary = {
        added,
        filled,
        notWorking,
        updates,
        activityCount: added + filled + notWorking + updates,
        pending,
        total,
      };
      const reportDate = new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        dateStyle: "full",
      }).format(start);
      const subjectName = user.name.replace(/[\r\n]/g, " ").trim();
      const payload = {
        to: user.email,
        subject: `${subjectName}'s ApplyTrack daily report · ${dateKey}`,
        websiteName: "ApplyTrack",
        message: buildDailyReportHtml({
          name: subjectName,
          date: reportDate,
          clientUrl: process.env.APP_URL || clientUrl,
          summary,
          activities,
        }),
      };

      const mailResult = await sendMailApi(payload);
      if (!mailResult.success) {
        return response.status(502).json({
          message: mailResult.error || "The mail service could not send the report",
        });
      }

      return response.json({
        message: "Daily report sent successfully",
        email: user.email,
        date: dateKey,
      });
    },
  };
}
