import useTranslation from "next-translate/useTranslation";

import Chip from "../../DesignSystem/Chip";
import {
  COPY_STATES,
  REVIEW_STATUSES,
  reviewStatusOf,
} from "./consentProtocolLevel";

const STATUS_TONES = {
  draft: "neutral",
  submitted: "info",
  approved: "success",
  reopened: "warning",
};

const COPY_TONES = {
  same: "neutral",
  edited: "accent",
  "edited-source-changed": "warning",
};

// Review status of a protocol: draft, submitted, approved or reopened
export function ReviewStatusChip({ consent }) {
  const { t } = useTranslation("dashboard");
  const status = reviewStatusOf(consent);
  return (
    <Chip
      variant="static"
      tone={STATUS_TONES[status] || "neutral"}
      label={t(`consentAdmin.status.${status}`, {}, {
        default: REVIEW_STATUSES[status] || status,
      })}
    />
  );
}

// Whether a copy still matches the protocol it was copied from. Nothing for
// a protocol that is not a copy.
export function CopyStateChip({ consent }) {
  const { t } = useTranslation("dashboard");
  const state = consent?.copyState;
  if (!state || !COPY_STATES[state]) return null;
  return (
    <Chip
      variant="static"
      tone={COPY_TONES[state]}
      label={t(`consentAdmin.copyState.${state}`, {}, {
        default: COPY_STATES[state],
      })}
    />
  );
}
