import assert from "node:assert/strict";
import test from "node:test";
import User from "../models/User.js";
import { updateProfile } from "./profileController.js";

test("profile preferences persist automatic theme selection", async () => {
  const originalFindByIdAndUpdate = User.findByIdAndUpdate;
  let update;
  let result;
  User.findByIdAndUpdate = (...args) => {
    update = args;
    return {
      select: async () => ({
        id: "user-1",
        name: "Test User",
        email: "test@example.com",
        preferences: { theme: "auto", dailyTarget: 5 },
      }),
    };
  };

  try {
    await updateProfile(
      { userId: "user-1", body: { theme: "auto" } },
      { json: (payload) => (result = payload) },
    );

    assert.deepEqual(update[1].$set, { "preferences.theme": "auto" });
    assert.equal(result.user.preferences.theme, "auto");
  } finally {
    User.findByIdAndUpdate = originalFindByIdAndUpdate;
  }
});
