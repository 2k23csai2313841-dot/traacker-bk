import assert from "node:assert/strict";
import test from "node:test";
import Application from "../models/Application.js";
import { createApplicationController } from "./applicationController.js";

test("deadline sorting puts dated applications first and paginates after sorting", async () => {
  const originalAggregate = Application.aggregate;
  const originalCountDocuments = Application.countDocuments;
  let pipeline;
  let result;
  Application.aggregate = async (value) => {
    pipeline = value;
    return [];
  };
  Application.countDocuments = async () => 12;

  try {
    await createApplicationController().list(
      {
        userId: "65a000000000000000000001",
        query: {
          page: "2",
          limit: "5",
          sort: "deadline",
          status: "pending",
        },
      },
      { json: (payload) => (result = payload) },
    );

    assert.equal(
      pipeline[0].$match.user.toString(),
      "65a000000000000000000001",
    );
    assert.equal(pipeline[0].$match.status, "pending");
    assert.deepEqual(pipeline[1], {
      $addFields: {
        deadlineSortGroup: {
          $cond: [{ $ifNull: ["$deadline", false] }, 0, 1],
        },
      },
    });
    assert.deepEqual(pipeline[2], {
      $sort: {
        deadlineSortGroup: 1,
        deadline: 1,
        createdAt: -1,
        _id: -1,
      },
    });
    assert.deepEqual(pipeline.slice(3), [
      { $skip: 5 },
      { $limit: 5 },
      { $project: { deadlineSortGroup: 0 } },
    ]);
    assert.deepEqual(result, {
      applications: [],
      total: 12,
      page: 2,
      pages: 3,
    });
  } finally {
    Application.aggregate = originalAggregate;
    Application.countDocuments = originalCountDocuments;
  }
});
