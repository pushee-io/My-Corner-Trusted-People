import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const day = 86400000;
const origins = ["unprompted", "notification", "ambassador", "unknown"];
const alternatives = [
  "friend_family",
  "messaging_group",
  "known_provider",
  "directory",
  "walk_in",
  "other",
  "none",
  "unknown",
];
const outcomes = [
  "useful",
  "no_match",
  "availability_unknown",
  "irrelevant",
  "unavailable",
  "abandoned",
];
const actions = ["open", "tap", "reply", "save", "check_update", "request"];
const meaningful = new Set(actions.slice(2));

function check(ok, reason) {
  if (!ok) throw new Error(reason);
}
function fields(row, allow) {
  check(
    row && typeof row === "object" && !Array.isArray(row),
    "Expected an object",
  );
  check(
    Object.keys(row).every((k) => allow.includes(k)),
    "Unexpected field. Use only the documented anonymous fields.",
  );
}
function time(value) {
  check(
    typeof value === "string" &&
      /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(value) &&
      Number.isFinite(Date.parse(value)),
    "Use UTC ISO timestamps",
  );
  return Date.parse(value);
}
function tally(values, allowed) {
  return Object.fromEntries(
    allowed.map((k) => [k, values.filter((value) => value === k).length]),
  );
}
function ratio(numerator, denominator) {
  return { numerator, denominator };
}
function quantile(sorted, fraction) {
  return sorted.length ? sorted[Math.ceil(sorted.length * fraction) - 1] : null;
}

export function pilotReport(data) {
  fields(data, [
    "asOf",
    "replyWindowHours",
    "residents",
    "asks",
    "requests",
    "visits",
  ]);
  const cutoff = time(data.asOf);
  const hours = data.replyWindowHours;
  check(
    hours === null || (Number.isFinite(hours) && hours > 0),
    "Enter the agreed reply window or null",
  );
  const residents = new Map();
  for (const resident of data.residents) {
    fields(resident, [
      "id",
      "population",
      "consented",
      "enrolledAt",
      "activatedAt",
    ]);
    check(
      /^r[0-9]{3,8}$/.test(resident.id) && !residents.has(resident.id),
      "Use a unique opaque resident alias",
    );
    check(
      ["pilot", "qa", "demo"].includes(resident.population) &&
        typeof resident.consented === "boolean",
      "Classify every participant",
    );
    const enrolled = time(resident.enrolledAt);
    const activation =
      resident.activatedAt == null ? null : time(resident.activatedAt);
    check(
      activation === null || activation >= enrolled,
      "Activation precedes enrollment",
    );
    residents.set(resident.id, {
      eligible: resident.population === "pilot" && resident.consented,
      enrolled,
      activation,
    });
  }
  // Each alias represents one server record, observed Ask attempt, or session. Duplicate inputs fail visibly.
  function observations(rows, prefix, allowed, normalize) {
    check(Array.isArray(rows), "Missing observation list");
    const seen = new Set();
    const observations = [];
    for (const row of rows) {
      fields(row, ["id", "resident", "at", ...allowed]);
      check(
        typeof row.id === "string" &&
          new RegExp("^" + prefix + "[0-9]{3,8}$").test(row.id) &&
          !seen.has(row.id),
        "Duplicate or invalid observation alias",
      );
      seen.add(row.id);
      const owner = residents.get(row.resident);
      check(owner, "Use an enrolled resident alias");
      const at = time(row.at);
      check(at >= owner.enrolled, "Observation precedes enrollment");
      const result = normalize(row, at);
      if (owner.eligible && at <= cutoff)
        observations.push({ ...result, at, resident: row.resident });
    }
    return observations;
  }
  const asks = observations(
    data.asks,
    "a",
    ["tradeSlot", "previous", "outcome", "usableMs"],
    (row) => {
      check(
        [1, 2].includes(row.tradeSlot) &&
          alternatives.includes(row.previous) &&
          outcomes.includes(row.outcome),
        "Invalid Ask category",
      );
      const useful = row.outcome === "useful";
      check(
        useful
          ? Number.isSafeInteger(row.usableMs) && row.usableMs >= 0
          : row.usableMs == null,
        "Time only a confirmed useful answer",
      );
      return {
        trade: row.tradeSlot,
        previous: row.previous,
        outcome: row.outcome,
        ms: row.usableMs,
      };
    },
  );
  const requests = observations(
    data.requests,
    "j",
    [
      "genuine",
      "appropriateReplyAt",
      "acceptedAt",
      "residentConfirmedAt",
      "providerConfirmedAt",
      "eligibleReviewAt",
    ],
    (row, at) => {
      check(
        typeof row.genuine === "boolean",
        "Identify whether each request was genuine",
      );
      const outcomeTime = (key) => {
        if (row[key] == null) return null;
        const t = time(row[key]);
        check(t >= at, "Outcome precedes request submission");
        return t <= cutoff ? t : null;
      };
      const residentDone = outcomeTime("residentConfirmedAt");
      const providerDone = outcomeTime("providerConfirmedAt");
      const reviewed = outcomeTime("eligibleReviewAt");
      check(
        reviewed === null ||
          (residentDone !== null &&
            providerDone !== null &&
            reviewed >= Math.max(residentDone, providerDone)),
        "A linked review requires both completion confirmations",
      );
      return {
        genuine: row.genuine,
        reply: outcomeTime("appropriateReplyAt"),
        accepted: outcomeTime("acceptedAt"),
        residentDone,
        providerDone,
        reviewed,
      };
    },
  ).filter((job) => job.genuine);
  const visits = observations(
    data.visits,
    "s",
    ["origin", "action", "sameTarget"],
    (row) => {
      check(
        origins.includes(row.origin) && actions.includes(row.action),
        "Invalid session category",
      );
      check(
        row.origin === "notification"
          ? typeof row.sameTarget === "boolean"
          : row.sameTarget == null,
        "Specify target match only for opted-in notification sessions",
      );
      return {
        origin: row.origin,
        action: row.action,
        sameTarget: row.sameTarget,
      };
    },
  );
  const cohort = [...residents].filter(
    ([, r]) => r.eligible && r.enrolled <= cutoff,
  );
  const active = cohort.filter(
    ([, r]) => r.activation !== null && r.activation <= cutoff,
  );
  const mature = new Map(
    active.filter(([, r]) => r.activation + 28 * day <= cutoff),
  );
  const week4 = visits.filter((v) => {
    const r = mature.get(v.resident);
    return (
      r &&
      meaningful.has(v.action) &&
      v.at >= r.activation + 21 * day &&
      v.at < r.activation + 28 * day
    );
  });
  const notified = visits.filter((v) => v.origin === "notification");
  const usefulMs = asks
    .filter((a) => a.outcome === "useful")
    .map((a) => a.ms)
    .sort((a, b) => a - b);
  const middle = (usefulMs.length - 1) / 2;
  const median = usefulMs.length
    ? (usefulMs[Math.floor(middle)] + usefulMs[Math.ceil(middle)]) / 2
    : null;
  const matureJobs =
    hours === null
      ? []
      : requests.filter((j) => j.at + hours * 3600000 <= cutoff);
  return {
    activated: ratio(active.length, cohort.length),
    usefulAnswers: ratio(usefulMs.length, asks.length),
    timeToUsefulMs: {
      timed: usefulMs.length,
      median,
      p90: quantile(usefulMs, 0.9),
    },
    askOutcomes: tally(
      asks.map((a) => a.outcome),
      outcomes,
    ),
    attemptsByTrade: {
      slot1: asks.filter((a) => a.trade === 1).length,
      slot2: asks.filter((a) => a.trade === 2).length,
    },
    beforeMyCorner: tally(
      asks.map((a) => a.previous),
      alternatives,
    ),
    genuineRequests: requests.length,
    residentsRequesting: ratio(
      new Set(requests.map((j) => j.resident)).size,
      cohort.length,
    ),
    accepted: ratio(
      requests.filter((j) => j.accepted !== null).length,
      requests.length,
    ),
    appropriateRepliesInWindow:
      hours === null
        ? null
        : ratio(
            matureJobs.filter(
              (j) => j.reply !== null && j.reply <= j.at + hours * 3600000,
            ).length,
            matureJobs.length,
          ),
    lateAppropriateReplies:
      hours === null
        ? null
        : matureJobs.filter(
            (j) => j.reply !== null && j.reply > j.at + hours * 3600000,
          ).length,
    maturedWithoutAppropriateReply:
      hours === null ? null : matureJobs.filter((j) => j.reply === null).length,
    eligibleReviewsPerCompletedJob: ratio(
      requests.filter((j) => j.reviewed !== null).length,
      requests.filter((j) => j.residentDone !== null && j.providerDone !== null)
        .length,
    ),
    requestsAwaitingFullWindow:
      hours === null ? null : requests.length - matureJobs.length,
    bothConfirmedComplete: ratio(
      requests.filter((j) => j.residentDone !== null && j.providerDone !== null)
        .length,
      requests.length,
    ),
    weekFourUsefulReturn: ratio(
      new Set(week4.map((v) => v.resident)).size,
      mature.size,
    ),
    weekFourResidentsByOrigin: Object.fromEntries(
      origins.map((origin) => [
        origin,
        new Set(week4.filter((v) => v.origin === origin).map((v) => v.resident))
          .size,
      ]),
    ),
    optedInNotificationSessionsWithTargetAction: ratio(
      notified.filter((v) => meaningful.has(v.action) && v.sameTarget).length,
      notified.length,
    ),
  };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  if (!process.argv[2])
    throw new Error(
      "Usage: node scripts/east-legon-pilot.mjs <private-anonymous-observations.json>",
    );
  console.log(
    JSON.stringify(
      pilotReport(JSON.parse(readFileSync(process.argv[2], "utf8"))),
      null,
      2,
    ),
  );
}
