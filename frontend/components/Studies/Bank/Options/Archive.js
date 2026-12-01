import { cloneElement, useEffect, useState } from "react";
import { useMutation } from "@apollo/client";
import { Dropdown, Icon } from "semantic-ui-react";
import useTranslation from "next-translate/useTranslation";

import Modal from "../../../DesignSystem/Modal";
import Button from "../../../DesignSystem/Button";

import { ARCHIVE_STUDY } from "../../../Mutations/Study";
import { GET_USER_STUDIES } from "../../../Queries/User";
import { MY_STUDY } from "../../../Queries/Study";

/**
 * Archive / unarchive confirmation (DesignSystem Modal, portaled to body).
 *
 * Uncontrolled: pass `trigger` (or nothing for the legacy dropdown item).
 * Controlled: pass `open` + `onClose` and render it outside any popover.
 */
export default function Archive({ user, study, studiesInfo, trigger, open: openProp, onClose }) {
  const { t } = useTranslation("common");
  const controlled = openProp !== undefined;
  const [openState, setOpenState] = useState(false);
  const open = controlled ? openProp : openState;
  const [error, setError] = useState(null);
  const isArchived = !!(studiesInfo && studiesInfo[study?.id]?.hideInDevelop);

  const [archiveStudy, { loading }] = useMutation(ARCHIVE_STUDY, {
    variables: {
      study: study?.id,
      isArchived: !isArchived,
    },
    refetchQueries: [
      { query: GET_USER_STUDIES },
      { query: MY_STUDY, variables: { id: study?.id } },
    ],
  });

  useEffect(() => {
    if (open) setError(null);
  }, [open]);

  const close = () => {
    if (loading) return;
    if (controlled) onClose?.();
    else setOpenState(false);
  };

  const handleConfirm = async () => {
    if (loading) return;
    setError(null);
    try {
      await archiveStudy();
      if (controlled) onClose?.();
      else setOpenState(false);
    } catch (err) {
      setError(err.message);
    }
  };

  const actionLabel = isArchived
    ? t("study.unarchive", {}, { default: "Unarchive study" })
    : t("study.archive", {}, { default: "Archive Study" });

  const defaultTrigger = (
    <Dropdown.Item
      className="dropdownItem"
      text={
        <div className="iconTitle">
          <Icon name="archive" />
          <p>{actionLabel}</p>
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
        title={
          isArchived
            ? t("study.unarchiveConfirm", {}, {
                default: "Are you sure you want to unarchive this study?",
              })
            : t("study.archiveConfirm", {}, {
                default: "Are you sure you want to archive this study?",
              })
        }
        actions={
          <>
            <Button variant="text" tone="neutral" onClick={close} disabled={loading}>
              {t("cancel", {}, { default: "Cancel" })}
            </Button>
            <Button variant="filled" onClick={handleConfirm} disabled={loading}>
              {loading ? t("study.saving", {}, { default: "Saving…" }) : actionLabel}
            </Button>
          </>
        }
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <p style={{ margin: 0 }}>
            {isArchived
              ? t("study.unarchiveDescription", {}, {
                  default:
                    "The study will be returned to the 'Active' section within your Develop area. It will not impact how others see the study. You can rearchive a study at any time.",
                })
              : t("study.archiveDescription", {}, {
                  default:
                    "Archiving a study allows you to focus on active studies. The study will be moved to an 'Archived' section within your Develop area. It will not impact how others see the study. You can unarchive a study at any time.",
                })}
          </p>
          {error && (
            <p role="alert" style={{ margin: 0, color: "var(--MH-Theme-Warning-Dark, #8F1F14)" }}>
              {error}
            </p>
          )}
        </div>
      </Modal>
    </>
  );
}
