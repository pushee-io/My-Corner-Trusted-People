import test from "node:test";
import assert from "node:assert/strict";
import { pilotReport } from "./east-legon-pilot.mjs";

// Entirely synthetic. This file is never an input to the resident pilot report.
const start = Date.parse("2026-01-01T12:00:00Z");
const at = (days) => new Date(start + days * 86400000).toISOString();
const resident = (id, population, days = 0, consented = true) => ({
  id,
  population,
  consented,
  enrolledAt: at(days),
  activatedAt: at(days),
});
function sample() {
  return {
    asOf: at(28),
    replyWindowHours: 12,
    residents: [
      resident("r001", "pilot"),
      resident("r002", "pilot", 15),
      resident("r003", "demo"),
      resident("r004", "qa"),
      resident("r005", "pilot", 0, false),
    ],
    asks: [
      ["r001", "useful", 800],
      ["r002", "availability_unknown", null],
      ["r003", "useful", 11],
      ["r004", "useful", 12],
    ].map(([r, outcome, usableMs], i) => ({
      id: "a00" + i,
      resident: r,
      at: at(15),
      tradeSlot: 1,
      previous: "messaging_group",
      outcome,
      usableMs,
    })),
    requests: [
      {
        id: "j001",
        resident: "r001",
        at: at(1),
        genuine: true,
        appropriateReplyAt: at(1.5),
        acceptedAt: at(1.5),
        residentConfirmedAt: at(2),
        providerConfirmedAt: at(3),
        eligibleReviewAt: at(4),
      },
      {
        id: "j002",
        resident: "r001",
        at: at(27.8),
        genuine: true,
        appropriateReplyAt: at(27.9),
        providerConfirmedAt: at(27.95),
      },
      {
        id: "j003",
        resident: "r002",
        at: at(16),
        genuine: true,
        appropriateReplyAt: at(17),
      },
      { id: "j004", resident: "r003", at: at(1), genuine: true },
      { id: "j005", resident: "r001", at: at(1), genuine: false },
    ],
    visits: [
      ["r001", 20.99, "unprompted", "reply"],
      ["r001", 21, "notification", "save", true],
      ["r001", 23, "notification", "tap", true],
      ["r001", 24, "notification", "reply", false],
      ["r001", 25, "ambassador", "check_update"],
      ["r001", 28, "unprompted", "request"],
      ["r002", 26, "unprompted", "reply"],
      ["r005", 24, "unprompted", "reply"],
    ].map(([r, d, origin, action, sameTarget], i) => ({
      id: "s00" + i,
      resident: r,
      at: at(d),
      origin,
      action,
      sameTarget,
    })),
  };
}
test("counts genuine outcomes with appropriate clocks, role confirmations, and exact-target actions", () => {
  const r = pilotReport(sample());
  assert.deepEqual(r.activated, { numerator: 2, denominator: 2 });
  assert.deepEqual(r.usefulAnswers, { numerator: 1, denominator: 2 });
  assert.equal(r.askOutcomes.availability_unknown, 1);
  assert.equal(r.timeToUsefulMs.median, 800);
  const even = sample();
  even.asks.push({ ...even.asks[0], id: "a099", usableMs: 1200 });
  assert.deepEqual(pilotReport(even).timeToUsefulMs, {
    timed: 2,
    median: 1000,
    p90: 1200,
  });
  assert.equal(r.genuineRequests, 3);
  assert.deepEqual(r.appropriateRepliesInWindow, {
    numerator: 1,
    denominator: 2,
  });
  assert.equal(r.requestsAwaitingFullWindow, 1);
  assert.equal(r.lateAppropriateReplies, 1);
  assert.deepEqual(r.eligibleReviewsPerCompletedJob, {
    numerator: 1,
    denominator: 1,
  });
  assert.deepEqual(r.bothConfirmedComplete, { numerator: 1, denominator: 3 });
  assert.deepEqual(r.weekFourUsefulReturn, { numerator: 1, denominator: 1 });
  assert.deepEqual(r.weekFourResidentsByOrigin, {
    unprompted: 0,
    notification: 1,
    ambassador: 1,
    unknown: 0,
  });
  assert.deepEqual(r.optedInNotificationSessionsWithTargetAction, {
    numerator: 1,
    denominator: 3,
  });
  assert.equal(r.beforeMyCorner.messaging_group, 2);
});
test("withholds the reply rate without an agreed window, empty observations are undefined rather than success", () => {
  const d = sample();
  d.replyWindowHours = null;
  d.asks = [];
  const r = pilotReport(d);
  assert.equal(r.appropriateRepliesInWindow, null);
  assert.equal(r.timeToUsefulMs.median, null);
  assert.deepEqual(r.usefulAnswers, { numerator: 0, denominator: 0 });
});
test("rejects unknown fields, identifying aliases, invalid timelines and repeated observations", () => {
  let d = sample();
  d.asks[0].question = "sample";
  assert.throws(() => pilotReport(d), /Unexpected field/);
  d = sample();
  d.residents[0].id = "someone@example.test";
  assert.throws(() => pilotReport(d), /opaque/);
  d = sample();
  d.requests.push(d.requests[0]);
  assert.throws(() => pilotReport(d), /Duplicate/);
  d = sample();
  d.requests[0].residentConfirmedAt = at(0);
  assert.throws(() => pilotReport(d), /precedes/);
});
