const test = require("node:test");
const assert = require("node:assert/strict");
const { checkDiscrepancy } = require("./controllers/report.controller");

test("warns when five reports oppose an OPEN prediction", () => {
  const result = checkDiscrepancy("OPEN", { down: 5, open: 0 });
  assert.equal(result.hasDiscrepancy, true);
  assert.equal(result.discrepancyType, "COMMUNITY_REPORTS_CLOSED");
});

test("does not warn below five opposing reports", () => {
  const result = checkDiscrepancy("OPEN", { down: 4, open: 0 });
  assert.equal(result.hasDiscrepancy, false);
});

test("uses opposing OPEN reports for a CLOSED prediction", () => {
  const result = checkDiscrepancy("CLOSED", { down: 0, open: 5 });
  assert.equal(result.hasDiscrepancy, true);
  assert.equal(result.discrepancyType, "COMMUNITY_REPORTS_OPEN");
});
