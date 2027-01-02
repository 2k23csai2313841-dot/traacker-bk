import mongoose from "mongoose";

const statusEventSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ["pending", "filled", "not_working"],
      required: true,
    },
    changedAt: { type: Date, required: true },
    note: { type: String, trim: true, maxlength: 240 },
  },
  { _id: false },
);

const applicationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    companyName: { type: String, required: true, trim: true, maxlength: 120 },
    role: { type: String, required: true, trim: true, maxlength: 120 },
    url: { type: String, required: true, trim: true, maxlength: 2048 },
    type: { type: String, enum: ["internship", "full_time"], required: true },
    packageLpa: { type: Number, min: 0, max: 1000 },
    ppoLpa: { type: Number, min: 0, max: 1000 },
    stipendInr: { type: Number, min: 0, max: 10000000 },
    status: {
      type: String,
      enum: ["pending", "filled", "not_working"],
      default: "pending",
      index: true,
    },
    deadline: { type: Date },
    location: { type: String, trim: true, maxlength: 120 },
    workMode: {
      type: String,
      enum: ["remote", "hybrid", "on_site"],
    },
    source: {
      type: String,
      enum: ["linkedin", "company_website", "referral", "other"],
    },
    notes: { type: String, trim: true, maxlength: 2000 },
    filledAt: { type: Date },
    notWorkingAt: { type: Date },
    statusHistory: { type: [statusEventSchema], default: [] },
  },
  { timestamps: true },
);

applicationSchema.index({ user: 1, createdAt: -1 });
applicationSchema.index({ user: 1, status: 1, createdAt: -1 });

export default mongoose.model("Application", applicationSchema);
