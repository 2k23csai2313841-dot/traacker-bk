import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254
    },
    passwordHash: { type: String, required: true, select: false },
    resetTokenHash: { type: String, select: false },
    resetTokenExpiresAt: { type: Date, select: false },
    preferences: {
      theme: { type: String, enum: ["light", "dark", "auto"], default: "light" },
      dailyTarget: { type: Number, min: 1, max: 100, default: 5 }
    }
  },
  { timestamps: true }
);

export default mongoose.model("User", userSchema);
