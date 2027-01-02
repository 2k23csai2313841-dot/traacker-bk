import mongoose from "mongoose";
import Application from "../models/Application.js";
import { normalizeApplication, recordActivity } from "../utils/application.js";
import { emitApplicationChange } from "../utils/realtime.js";

export function createApplicationController(io) {
  return {
    async list(request, response) {
      const page = Math.max(1, Number.parseInt(request.query.page, 10) || 1);
      const limit = Math.min(
        100,
        Math.max(1, Number.parseInt(request.query.limit, 10) || 100),
      );
      const query = { user: request.userId };
      if (["pending", "filled", "not_working"].includes(request.query.status)) {
        query.status = request.query.status;
      }
      if (["internship", "full_time"].includes(request.query.type)) {
        query.type = request.query.type;
      }
      if (request.query.from || request.query.to) {
        query.createdAt = {};
        if (request.query.from) query.createdAt.$gte = new Date(request.query.from);
        if (request.query.to) query.createdAt.$lte = new Date(request.query.to);
      }
      if (request.query.search) {
        const search = String(request.query.search)
          .slice(0, 100)
          .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        query.$or = [
          { companyName: { $regex: search, $options: "i" } },
          { role: { $regex: search, $options: "i" } },
          { url: { $regex: search, $options: "i" } },
        ];
      }
      const sortMap = {
        newest: { createdAt: -1 },
        oldest: { createdAt: 1 },
        company: { companyName: 1 },
        highest_package: { packageLpa: -1 },
        lowest_package: { packageLpa: 1 },
        updated: { updatedAt: -1 },
      };
      const offset = (page - 1) * limit;
      const applicationsQuery =
        request.query.sort === "deadline"
          ? Application.aggregate([
              {
                $match: {
                  ...query,
                  user: new mongoose.Types.ObjectId(request.userId),
                },
              },
              {
                $addFields: {
                  deadlineSortGroup: {
                    $cond: [{ $ifNull: ["$deadline", false] }, 0, 1],
                  },
                },
              },
              {
                $sort: {
                  deadlineSortGroup: 1,
                  deadline: 1,
                  createdAt: -1,
                  _id: -1,
                },
              },
              { $skip: offset },
              { $limit: limit },
              { $project: { deadlineSortGroup: 0 } },
            ])
          : Application.find(query)
              .sort(sortMap[request.query.sort] || sortMap.newest)
              .skip(offset)
              .limit(limit)
              .lean();
      const [applications, total] = await Promise.all([
        applicationsQuery,
        Application.countDocuments(query),
      ]);
      return response.json({
        applications,
        total,
        page,
        pages: Math.ceil(total / limit),
      });
    },

    async create(request, response) {
      const { value, error } = normalizeApplication(request.body);
      if (error) return response.status(400).json({ message: error });
      const duplicate = await Application.findOne({
        user: request.userId,
        url: value.url,
      }).lean();
      if (duplicate && request.body.allowDuplicate !== true) {
        return response.status(409).json({
          message: "You already saved an application with this link",
          duplicate,
        });
      }
      const application = await Application.create({
        ...value,
        user: request.userId,
        statusHistory: [{ status: "pending", changedAt: new Date() }],
      });
      const activity = await recordActivity(request.userId, application, "created");
      emitApplicationChange(
        io,
        request.userId,
        "application:created",
        application,
        activity,
      );
      return response.status(201).json({ application });
    },

    async get(request, response) {
      const application = await Application.findOne({
        _id: request.params.id,
        user: request.userId,
      });
      if (!application) {
        return response.status(404).json({ message: "Application not found" });
      }
      return response.json({ application });
    },

    async update(request, response) {
      const { value, error } = normalizeApplication(request.body);
      if (error) return response.status(400).json({ message: error });
      const application = await Application.findOneAndUpdate(
        { _id: request.params.id, user: request.userId },
        { $set: value },
        { returnDocument: "after", runValidators: true },
      );
      if (!application) {
        return response.status(404).json({ message: "Application not found" });
      }
      const activity = await recordActivity(request.userId, application, "updated");
      emitApplicationChange(
        io,
        request.userId,
        "application:updated",
        application,
        activity,
      );
      return response.json({ application });
    },

    async updateStatus(request, response) {
      const status = request.body.status;
      if (!["pending", "filled", "not_working"].includes(status)) {
        return response.status(400).json({ message: "Invalid application status" });
      }
      const application = await Application.findOne({
        _id: request.params.id,
        user: request.userId,
      });
      if (!application) {
        return response.status(404).json({ message: "Application not found" });
      }
      const previous = application.status;
      const now = new Date();
      application.status = status;
      application.filledAt = status === "filled" ? now : undefined;
      application.notWorkingAt = status === "not_working" ? now : undefined;
      application.statusHistory.push({ status, changedAt: now });
      await application.save();
      const action =
        status === "filled"
          ? "filled"
          : status === "not_working"
            ? "not_working"
            : previous === "not_working" || previous === "filled"
              ? "restored"
              : "updated";
      const activity = await recordActivity(request.userId, application, action);
      emitApplicationChange(
        io,
        request.userId,
        "application:status_changed",
        application,
        activity,
      );
      return response.json({ application });
    },

    async remove(request, response) {
      const application = await Application.findOneAndDelete({
        _id: request.params.id,
        user: request.userId,
      });
      if (!application) {
        return response.status(404).json({ message: "Application not found" });
      }
      const activity = await recordActivity(request.userId, application, "deleted");
      emitApplicationChange(
        io,
        request.userId,
        "application:deleted",
        application,
        activity,
      );
      return response.status(204).end();
    },
  };
}
