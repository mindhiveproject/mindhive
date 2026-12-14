import useTranslation from "next-translate/useTranslation";

import MessageCard from "../../DesignSystem/MessageCard";

// Why a protocol can't be changed (consentEditBlock): approved by the
// teaching team, or a copy in a class whose setting allows no edits
export default function ConsentLockNote({ reason }) {
  const { t } = useTranslation("dashboard");
  if (!reason) return null;
  const message =
    reason === "noEdits"
      ? t("consentAdmin.lock.noEdits", {}, {
          default:
            "Your class uses protocols as they were shared, so this copy can’t be changed. It follows your teacher’s version.",
        })
      : t("consentAdmin.review.locked", {}, {
          default:
            "This protocol was approved and is locked. Ask your teacher to reopen it to make changes.",
        });
  return <MessageCard variant="information" message={message} />;
}
