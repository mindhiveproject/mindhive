// Shape of ProposalCard.previousEntries: every submission attempt of a
// milestone, per milestone key, oldest first.
//
//   { [milestoneKey]: [ { milestoneId, title, content, submittedAt,
//                         submittedBy?, setByTeacher? }, ... ] }
//
// Cards written before this shape hold one attempt per key as a bare object
// (`{ [milestoneKey]: { milestoneId, title, content, submittedAt } }`). They
// are read as a one-attempt list and converted on their next write; there is
// no backfill. Plain CommonJS so node:test can load it.

const bySubmittedAt = (a, b) =>
  String(a?.submittedAt || "").localeCompare(String(b?.submittedAt || ""));

function isAttempt(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

// `{ [milestoneKey]: attempt[] }`, oldest first, whichever shape is stored.
// Anything that is not an attempt object is dropped.
function readPreviousEntries(card) {
  let raw = card?.previousEntries;
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw);
    } catch (error) {
      raw = null;
    }
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};

  const result = {};
  for (const [key, value] of Object.entries(raw)) {
    const attempts = (Array.isArray(value) ? value : [value]).filter(isAttempt);
    if (attempts.length) result[key] = attempts.slice().sort(bySubmittedAt);
  }
  return result;
}

// previousEntries with one more attempt for this milestone. Earlier attempts
// (of this and other milestones) are kept, converted to the list shape.
function appendPreviousEntry(card, milestone, content, extras = {}) {
  const entries = readPreviousEntries(card);
  const key = milestone?.key || milestone?.id;
  if (!key) return entries;

  const attempt = {
    milestoneId: milestone?.id ?? null,
    title: milestone?.title || key,
    content: content || "",
    submittedAt: extras.now || new Date().toISOString(),
  };
  if (extras.actor?.id) {
    attempt.submittedBy = {
      id: extras.actor.id,
      username: extras.actor.username || null,
    };
  }
  if (extras.setByTeacher) attempt.setByTeacher = true;

  return { ...entries, [key]: [...(entries[key] || []), attempt] };
}

// The most recent attempt for a milestone key, or null.
function latestPreviousEntry(card, milestoneKey) {
  const attempts = readPreviousEntries(card)[milestoneKey] || [];
  return attempts.length ? attempts[attempts.length - 1] : null;
}

// Every attempt of every milestone, oldest first, each with its milestone
// `key`, its 1-based `attempt` number within that milestone, the milestone's
// `attemptCount`, and an `entryKey` unique on the card.
function flattenPreviousEntries(card) {
  const rows = [];
  for (const [key, attempts] of Object.entries(readPreviousEntries(card))) {
    attempts.forEach((entry, index) => {
      rows.push({
        ...entry,
        key,
        attempt: index + 1,
        attemptCount: attempts.length,
        entryKey: `${key}#${index + 1}`,
      });
    });
  }
  return rows.sort(bySubmittedAt);
}

module.exports = {
  readPreviousEntries,
  appendPreviousEntry,
  latestPreviousEntry,
  flattenPreviousEntries,
};
