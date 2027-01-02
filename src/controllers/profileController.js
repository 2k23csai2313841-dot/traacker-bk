import User from "../models/User.js";

export async function updateProfile(request, response) {
  const updates = {};
  if (request.body.name !== undefined) {
    const name = String(request.body.name).trim();
    if (name.length < 2 || name.length > 80) {
      return response
        .status(400)
        .json({ message: "Name must be 2–80 characters" });
    }
    updates.name = name;
  }
  if (request.body.dailyTarget !== undefined) {
    const dailyTarget = Number(request.body.dailyTarget);
    if (
      !Number.isInteger(dailyTarget) ||
      dailyTarget < 1 ||
      dailyTarget > 100
    ) {
      return response
        .status(400)
        .json({ message: "Daily target must be from 1 to 100" });
    }
    updates["preferences.dailyTarget"] = dailyTarget;
  }
  if (request.body.theme !== undefined) {
    if (!["light", "dark", "auto"].includes(request.body.theme)) {
      return response.status(400).json({ message: "Invalid theme preference" });
    }
    updates["preferences.theme"] = request.body.theme;
  }
  const user = await User.findByIdAndUpdate(
    request.userId,
    { $set: updates },
    { returnDocument: "after" },
  ).select("name email preferences");
  return response.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      preferences: user.preferences,
    },
  });
}
