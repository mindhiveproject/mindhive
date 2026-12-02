import { cloneElement, useEffect, useState } from "react";
import { useMutation } from "@apollo/client";
import { useRouter } from "next/router";
import { Dropdown, Icon } from "semantic-ui-react";
import useTranslation from "next-translate/useTranslation";

import Modal from "../../../DesignSystem/Modal";
import Button from "../../../DesignSystem/Button";
import Input from "../../../DesignSystem/Input";

import { HIDE_STUDY } from "../../../Mutations/Study";
import { MY_STUDIES } from "../../../Queries/Study";

const CONFIRM_WORD = "DELETE";

/**
 * Delete-study confirmation (DesignSystem Modal, portaled to body).
 *
 * Uncontrolled: pass `trigger` (or nothing for the legacy dropdown item) and
 * clicking it opens the modal. Controlled: pass `open` + `onClose` and render
 * it outside any popover, so closing the popover does not unmount the modal.
 */
export default function Delete({ study, user, trigger, open: openProp, onClose }) {
  const { t } = useTranslation("common");
  const router = useRouter();
  const controlled = openProp !== undefined;
  const [openState, setOpenState] = useState(false);
  const open = controlled ? openProp : openState;
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState(null);

  const [hideStudy, { loading }] = useMutation(HIDE_STUDY, {
    variables: { id: study?.id },
    refetchQueries: [{ query: MY_STUDIES, variables: { id: user?.id } }],
  });

  // Start fresh each time it opens.
  useEffect(() => {
    if (open) {
      setConfirmation("");
      setError(null);
    }
  }, [open]);

  const close = () => {
    if (loading) return;
    if (controlled) onClose?.();
    else setOpenState(false);
  };

  const confirmed = confirmation.trim() === CONFIRM_WORD;

  const handleDelete = async () => {
    if (!confirmed || loading) return;
    setError(null);
    try {
      await hideStudy();
      close();
      router.push({ pathname: "/dashboard/develop/studies" });
    } catch (err) {
      setError(err.message);
    }
  };

  const defaultTrigger = (
    <Dropdown.Item
      className="dropdownItem"
      text={
        <div className="iconTitle">
          <Icon name="trash" className="red" />
          <p className="red">{t("study.delete", {}, { default: "Delete Study" })}</p>
        </div>
      }
    />
  );

  const triggerEl = controlled ? null : trigger ?? defaultTrigger;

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
        title={t("study.deleteConfirm", {}, {
          default: "Are you sure you want to delete this study?",
        })}
        actions={
          <>
            <Button variant="text" tone="neutral" onClick={close} disabled={loading}>
              {t("cancel", {}, { default: "Cancel" })}
            </Button>
            <Button
              variant="filled"
              tone="warning"
              onClick={handleDelete}
              disabled={!confirmed || loading}
            >
              {loading
                ? t("study.deleting", {}, { default: "Deleting…" })
                : t("study.delete", {}, { default: "Delete Study" })}
            </Button>
          </>
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleDelete();
          }}
          style={{ display: "flex", flexDirection: "column", gap: 16 }}
        >
          <p style={{ margin: 0 }}>
            {t("study.deleteDescription", {}, {
              default:
                "Deleting a study will permanently delete the study and all its data for you and all study collaborators. If you would like to keep your data you can archive the study. Archiving will move the study to an 'Archived' section within your Develop area and keep the study active for all study collaborators. This action cannot be undone.",
            })}
          </p>
          <Input
            label={t("study.typeDeleteToConfirm", {}, {
              default: 'Type "DELETE" to confirm',
            })}
            value={confirmation}
            onChange={setConfirmation}
            placeholder={CONFIRM_WORD}
            autoFocus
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
