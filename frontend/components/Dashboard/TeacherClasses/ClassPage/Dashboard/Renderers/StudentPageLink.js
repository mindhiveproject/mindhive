import { useEffect, useRef, useState } from "react";
import useTranslation from "next-translate/useTranslation";

import Button from "../../../../../DesignSystem/Button";
import Chip from "../../../../../DesignSystem/Chip";
import Tooltip from "../../../../../DesignSystem/Tooltip";

const COPY_BUTTON_STYLE = {
  display: "inline-flex",
  padding: 0,
  border: "none",
  background: "transparent",
  cursor: "pointer",
  borderRadius: 6,
  flexShrink: 0,
};

const AT_CHIP_STYLE = {
  height: 24,
  padding: "0 6px",
  borderRadius: 6,
};

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const temp = document.createElement("input");
  document.body.append(temp);
  temp.value = text;
  temp.select();
  document.execCommand("copy");
  temp.remove();
}

// Small "@" chip that copies the student's email to the clipboard. Hidden when
// the email isn't readable (no email, or the viewer may not see it).
function CopyEmailChip({ email }) {
  const { t } = useTranslation("classes");
  const [copied, setCopied] = useState(false);
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async (e) => {
    e.stopPropagation();
    try {
      await copyText(email);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch (_) {
      // Clipboard refused (e.g. insecure context): nothing to show.
    }
  };

  const label = copied
    ? t("dashboard.studentEmailCopied", {}, { default: "Email copied" })
    : t("dashboard.copyStudentEmail", { email }, { default: `Copy email: ${email}` });

  return (
    <Tooltip content={label} side="top">
      <button
        type="button"
        onClick={copy}
        aria-label={label}
        style={COPY_BUTTON_STYLE}
      >
        <Chip
          label={copied ? "✓" : "@"}
          variant="static"
          tone={copied ? "success" : "neutral"}
          style={AT_CHIP_STYLE}
          truncate={false}
        />
      </button>
    </Tooltip>
  );
}

export const StudentPageLink = (props) => {
  const openInNewTab = () => {
    window.open(
      `/dashboard/${props.baseUrl}/${props.data?.publicId}`,
      "_blank"
    );
  };

  const email = props.data?.email;

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 4, height: "100%" }}>
      {email && <CopyEmailChip email={email} />}
      <Button
        variant="text"
        onClick={openInNewTab}
        style={{
          height: 32,
          paddingTop: 0,
          paddingBottom: 0,
          paddingLeft: 8,
          paddingRight: 8,
          color: "var(--color-text-primary)",
        }}
      >
        {props.value}
      </Button>
    </div>
  );
};
