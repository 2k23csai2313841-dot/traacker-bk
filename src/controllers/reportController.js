import Activity from "../models/Activity.js";
import Application from "../models/Application.js";
import User from "../models/User.js";
import {
  buildDailyReportHtml,
  getDailyScore,
  getLast24HourRange,
} from "../utils/dailyReport.js";
import { sendMailApi } from "../utils/mailApi.js";

export function createReportController() {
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

      if (!process.env.mail_Api) {
        return response.status(503).json({
          message:
            "Daily report email is unavailable because the mail API is not configured",
        });
      }

      const user = await User.findOne({ email: requestedEmail }).select(
        "name email preferences.dailyTarget",
      );
      if (!user) {
        return response.json({
          message: "If the account exists, the daily report will be sent.",
        });
      }

      const { start, end } = getLast24HourRange();
      const activityQuery = {
        user: user._id,
        occurredAt: { $gte: start, $lt: end },
      };
      const [added, filledApplications, notWorking, pending, total] =
        await Promise.all([
          Activity.countDocuments({ ...activityQuery, action: "created" }),
          Activity.distinct("application", {
            ...activityQuery,
            action: "filled",
            application: { $ne: null },
          }),
          Activity.countDocuments({ ...activityQuery, action: "not_working" }),
          Application.countDocuments({ user: user._id, status: "pending" }),
          Application.countDocuments({ user: user._id }),
        ]);

      const summary = {
        added,
        filled: filledApplications.length,
        notWorking,
        pending,
        total,
        target: user.preferences?.dailyTarget || 5,
      };
      summary.score = getDailyScore(summary.filled, summary.target);
      const reportTimeFormatter = new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        dateStyle: "medium",
        timeStyle: "short",
      });
      const reportDate = `${reportTimeFormatter.format(start)} – ${reportTimeFormatter.format(end)} IST`;
      const subjectName = user.name.replace(/[\r\n]/g, " ").trim();
      const payload = {
        to: user.email,
        subject: `${subjectName}'s ApplyTrack report · Last 24 hours`,
        websiteName: "ApplyTrack",
        message: buildDailyReportHtml({
          name: subjectName,
          date: reportDate,
          summary,
        }),
      };

      const mailResult = await sendMailApi(payload);
      if (!mailResult.success) {
        return response.status(502).json({
          message: mailResult.error || "The mail service could not send the report",
        });
      }

      return response.json({
        message: "If the account exists, the daily report will be sent.",
      });
    },
  };
}
