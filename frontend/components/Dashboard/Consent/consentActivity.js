import moment from "moment";

const ACTION_LABELS = {
  created: "Created",
  copied: "Copied",
  edited: "Edited",
  submitted: "Submitted",
  approved: "Approved",
  reopened: "Changes requested",
};

// The latest thing that happened to a protocol, and when
export function lastActionOf(consent) {
  const review = consent?.settings?.review || {};
  const copy = consent?.settings?.copy || {};
  const reviewed =
    review.status === "approved" || review.status === "reopened"
      ? review.status
      : null;
  const events = [
    [copy.copiedAt ? "copied" : "created", copy.copiedAt || consent?.createdAt],
    ["edited", copy.editedAt || consent?.updatedAt],
    ["submitted", review.submittedAt],
    [reviewed, reviewed ? review.reviewedAt : null],
  ].filter(([kind, at]) => kind && at && !Number.isNaN(new Date(at).getTime()));
  // an approval made at copy time shares the copy's time: report the approval
  return events.reduce(
    (latest, event) =>
      !latest || new Date(event[1]) >= new Date(latest[1]) ? event : latest,
    null
  );
}

// "Approved Dec 8, 2026", or null when nothing is dated
export function lastActionLabel(consent, t) {
  const last = lastActionOf(consent);
  if (!last) return null;
  const [kind, at] = last;
  return t(
    "consentAdmin.lastAction",
    {
      action: t(`consentAdmin.lastActions.${kind}`, {}, {
        default: ACTION_LABELS[kind],
      }),
      date: moment(at).format("MMM D, YYYY"),
    },
    { default: "{{action}} {{date}}" }
  );
}
