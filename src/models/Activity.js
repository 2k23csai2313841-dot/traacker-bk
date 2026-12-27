import mongoose from "mongoose";

const activitySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    application: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Application"
    },
    companyName: { type: String, required: true, maxlength: 120 },
    role: { type: String, maxlength: 120 },
    action: {
      type: String,
      enum: [
        "created",
        "updated",
        "deleted",
        "filled",
        "not_working",
        "restored"
      ],
      required: true
    },
    occurredAt: { type: Date, default: Date.now, index: true }
  },
  { timestamps: false }
);

activitySchema.index({ user: 1, occurredAt: -1 });

export default mongoose.model("Activity", activitySchema);
