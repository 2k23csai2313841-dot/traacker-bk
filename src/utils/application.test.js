import assert from "node:assert/strict";
import test from "node:test";
import { normalizeApplication } from "./application.js";

const internship = {
  companyName: "Acme",
  role: "Engineering Intern",
  url: "https://example.com/careers/intern",
  type: "internship",
  stipendInr: "30000",
};

test("internship PPO package is optional and normalized as LPA", () => {
  const withoutPpo = normalizeApplication(internship);
  assert.equal(withoutPpo.error, undefined);
  assert.equal(withoutPpo.value.ppoLpa, undefined);

  const withPpo = normalizeApplication({ ...internship, ppoLpa: "12.5" });
  assert.equal(withPpo.error, undefined);
  assert.equal(withPpo.value.ppoLpa, 12.5);
});

test("internship PPO package rejects invalid or out-of-range values", () => {
  for (const ppoLpa of ["abc", "-1", "1000.1"]) {
    const result = normalizeApplication({ ...internship, ppoLpa });
    assert.equal(result.error, "Enter a valid PPO package (0-1000 LPA)");
  }
});

test("full-time applications do not retain an internship PPO package", () => {
  const result = normalizeApplication({
    ...internship,
    type: "full_time",
    packageLpa: "15",
    ppoLpa: "12",
  });

  assert.equal(result.error, undefined);
  assert.equal(result.value.packageLpa, 15);
  assert.equal(result.value.ppoLpa, undefined);
});
