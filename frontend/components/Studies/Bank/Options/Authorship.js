import { cloneElement, useEffect, useState } from "react";
import { useMutation } from "@apollo/client";
import { Dropdown, Icon } from "semantic-ui-react";
import useTranslation from "next-translate/useTranslation";

import Modal from "../../../DesignSystem/Modal";
import Button from "../../../DesignSystem/Button";
import Input from "../../../DesignSystem/Input";
import FindUser from "../../../Find/User";

import { CHANGE_STUDY_AUTHOR } from "../../../Mutations/Study";
import { MY_STUDIES } from "../../../Queries/Study";

const CONFIRM_WORD = "CHANGE";

const LABEL_STYLE = {
  fontFamily: "Inter, sans-serif",
  fontSize: 16,
  lineHeight: "24px",
  color: "var(--MH-Theme-Neutrals-Black, #171717)",
};

/**
 * Transfer-authorship confirmation (DesignSystem Modal, portaled to body).
 *
 * Uncontrolled: pass `trigger` (or nothing for the legacy dropdown item).
 * Controlled: pass `open` + `onClose` and render it outside any popover.
 */
export default function Authorship({ user, study, trigger, open: openProp, onClose }) {
  const { t } = useTranslation("common");
  const controlled = openProp !== undefined;
  const [openState, setOpenState] = useState(false);
  const open = controlled ? openProp : openState;
  const currentAuthorId = study?.author?.id;
  const [authorId, setAuthorId] = useState(currentAuthorId);
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState(null);

  const [changeAuthor, { loading }] = useMutation(CHANGE_STUDY_AUTHOR, {
    variables: { studyId: study?.id },
    refetchQueries: [{ query: MY_STUDIES, variables: { id: user?.id } }],
  });

  // Start fresh each time it opens.
  useEffect(() => {
    if (open) {
      setAuthorId(currentAuthorId);
      setConfirmation("");
      setError(null);
    }
  }, [open, currentAuthorId]);

  const userClasses = [
    ...(user?.teacherIn || []).map((cl) => cl?.id),
    ...(user?.teachingTeamIn || []).map((cl) => cl?.id),
    ...(user?.mentorIn || []).map((cl) => cl?.id),
    ...(user?.studentIn || []).map((cl) => cl?.id),
  ];

  const close = () => {
    if (loading) return;
    if (controlled) onClose?.();
    else setOpenState(false);
  };

  const confirmed = confirmation.trim() === CONFIRM_WORD;
  const newAuthorPicked = !!authorId && authorId !== currentAuthorId;
  const canSubmit = confirmed && newAuthorPicked && !loading;

  const handleChange = async () => {
    if (!canSubmit) return;
    setError(null);
    try {
      await changeAuthor({ variables: { authorId } });
      if (controlled) onClose?.();
      else setOpenState(false);
    } catch (err) {
      setError(err.message);
    }
  };

  const defaultTrigger = (
    <Dropdown.Item
      className="dropdownItem"
      text={
        <div className="iconTitle">
          <Icon name="signup" />
          <p>{t("study.transferAuthorship", {}, { default: "Transfer the authorship" })}</p>
        </div>
      }
    />
  );

  const triggerEl = controlled ? null : trigger ?? defaultTrigger;
  const selectLabel = t("study.selectUser", {}, { default: "Select the user" });

  return (
    <>
      {triggerEl &&
        cloneElement(triggerEl, {
          onClick: (...args) => {
            triggerEl.props.onClick?.(...args);
            setOpenState(true);
          },
        })}
      <Modal
        open={open}
        onClose={close}
        maxWidth={480}
        title={t("study.authorshipConfirm", {}, {
          default: "Are you sure you want to transfer the authorship of this study?",
        })}
        actions={
          <>
            <Button variant="text" tone="neutral" onClick={close} disabled={loading}>
              {t("cancel", {}, { default: "Cancel" })}
            </Button>
            <Button variant="filled" tone="warning" onClick={handleChange} disabled={!canSubmit}>
              {loading
                ? t("study.saving", {}, { default: "Saving…" })
                : t("study.change", {}, { default: "Change" })}
            </Button>
          </>
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleChange();
          }}
          style={{ display: "flex", flexDirection: "column", gap: 16 }}
        >
          <p style={{ margin: 0 }}>
            {t("study.authorshipDescription", {}, {
              default:
                "Transferring your authorship will permanently delete the connection between your account and the study. This action cannot be undone.",
            })}
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span style={LABEL_STYLE}>{selectLabel}</span>
            {open && (
              <FindUser
                userClasses={userClasses}
                authorId={authorId}
                setAuthorId={setAuthorId}
                ariaLabel={selectLabel}
                disabled={loading}
              />
            )}
          </div>
          <Input
            label={t("study.typeChangeToConfirm", {}, {
              default: 'Type "CHANGE" to confirm',
            })}
            value={confirmation}
            onChange={setConfirmation}
            placeholder={CONFIRM_WORD}
            autoComplete="off"
            disabled={loading}
          />
          {error && (
            <p role="alert" style={{ margin: 0, color: "var(--MH-Theme-Warning-Dark, #8F1F14)" }}>
              {error}
            </p>
          )}
        </form>
      </Modal>
    </>
  );
}
