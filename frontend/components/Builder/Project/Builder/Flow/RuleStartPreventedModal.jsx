import useTranslation from "next-translate/useTranslation";

import Button from "../../../../DesignSystem/Button";
import Modal from "../../../../DesignSystem/Modal";

/**
 * Shown when the starting point is linked straight to a conditional
 * branching block: its rules test earlier answers, and there are none yet.
 */
export default function RuleStartPreventedModal({ open, onClose }) {
  const { t } = useTranslation("builder");
  const { t: tCommon } = useTranslation("common");

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t("ruleBlock.startPreventedTitle", {}, {
        default: "Add a block before the branching",
      })}
      actions={
        <Button variant="filled" type="button" onClick={onClose}>
          {tCommon("close", {}, { default: "Close" })}
        </Button>
      }
    >
      {t("ruleBlock.startPrevented", {}, {
        default:
          "A conditional branching block chooses a branch from an earlier answer, so it cannot come right after the starting point. Link a task or survey before it.",
      })}
    </Modal>
  );
}
