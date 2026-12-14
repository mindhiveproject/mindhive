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

// The same states in a student's words
const STUDENT_STATUSES = {
  draft: "Draft",
  submitted: "Waiting for your teacher",
  approved: "Ready to use",
  reopened: "Changes requested",
};

const STUDENT_COPY_STATES = {
  edited: "Edited",
  "edited-source-changed": "The original was updated",
};

// Review status of a protocol: draft, submitted, approved or reopened.
// `forStudent` words it for the student who owns the copy.
// `pointToStudy` (outside the study builder) also says where a ready copy
// is used.
export function ReviewStatusChip({
  consent,
  forStudent = false,
  pointToStudy = false,
}) {
  const { t } = useTranslation("dashboard");
  const status = reviewStatusOf(consent);
  if (forStudent && pointToStudy && status === "approved") {
    return (
      <Chip
        variant="static"
        tone={STATUS_TONES.approved}
        label={t("consentAdmin.studentStatus.approvedUseInStudy", {}, {
          default: "Ready to use in your study’s participant page",
        })}
      />
    );
  }
  const key = forStudent ? "studentStatus" : "status";
  const labels = forStudent ? STUDENT_STATUSES : REVIEW_STATUSES;
  return (
    <Chip
      variant="static"
      tone={STATUS_TONES[status] || "neutral"}
      label={t(`consentAdmin.${key}.${status}`, {}, {
        default: labels[status] || status,
      })}
    />
  );
}

// Whether a copy still matches the protocol it was copied from. Nothing for
// a protocol that is not a copy, nor, for students, for an unedited copy.
export function CopyStateChip({ consent, forStudent = false }) {
  const { t } = useTranslation("dashboard");
  const state = consent?.copyState;
  const labels = forStudent ? STUDENT_COPY_STATES : COPY_STATES;
  if (!state || !labels[state]) return null;
  const key = forStudent ? "studentCopyState" : "copyState";
  return (
    <Chip
      variant="static"
      tone={COPY_TONES[state]}
      label={t(`consentAdmin.${key}.${state}`, {}, {
        default: labels[state],
      })}
    />
  );
}
