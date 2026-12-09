// The teaching team, or the author when the class allows it
// (studentsManageJournalCollaborators), picks collaborators on a journal
// (VizPart). Collaborators see
// and edit the journal even while it is private. The server offers only people
// from the journal's scope (collaboratorCandidates): the study's team, the
// board's team, and the teams of boards linked to the study.
import { useEffect, useMemo, useState } from "react";
import { gql, useMutation, useQuery } from "@apollo/client";
import useTranslation from "next-translate/useTranslation";

import Modal from "../../../../DesignSystem/Modal";
import Button from "../../../../DesignSystem/Button";
import Checkbox from "../../../../DesignSystem/Checkbox";

const GET_JOURNAL_COLLABORATOR_CANDIDATES = gql`
  query GET_JOURNAL_COLLABORATOR_CANDIDATES($id: ID!) {
    vizPart(where: { id: $id }) {
      id
      collaborators {
        id
        username
      }
      collaboratorCandidates
    }
  }
`;

const SET_JOURNAL_COLLABORATORS = gql`
  mutation SET_JOURNAL_COLLABORATORS($id: ID!, $people: [ProfileWhereUniqueInput!]) {
    updateVizPart(where: { id: $id }, data: { collaborators: { set: $people } }) {
      id
      collaborators {
        id
        username
      }
    }
  }
`;

export default function JournalCollaboratorsModal({ journal, open, onOpenChange }) {
  const { t } = useTranslation("builder");
  const { t: tCommon } = useTranslation("common");
  const [selected, setSelected] = useState(() => new Set());
  const [error, setError] = useState(null);

  const { data, loading } = useQuery(GET_JOURNAL_COLLABORATOR_CANDIDATES, {
    variables: { id: journal?.id },
    skip: !open || !journal?.id,
    fetchPolicy: "network-only",
  });
  const [saveCollaborators, { loading: saving }] = useMutation(SET_JOURNAL_COLLABORATORS);

  const current = data?.vizPart?.collaborators || journal?.collaborators || [];
  const currentKey = current.map((p) => p.id).join("|");
  useEffect(() => {
    if (!open) return;
    setSelected(new Set(current.map((p) => p.id)));
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, currentKey]);

  // Candidates, plus anyone already added who has since left the scope (so
  // they can still be removed).
  const people = useMemo(() => {
    const candidates = Array.isArray(data?.vizPart?.collaboratorCandidates)
      ? data.vizPart.collaboratorCandidates
      : [];
    const byId = new Map(candidates.map((p) => [p.id, p]));
    current.forEach((p) => {
      if (!byId.has(p.id)) byId.set(p.id, p);
    });
    return [...byId.values()].sort((a, b) =>
      (a.username || "").localeCompare(b.username || "")
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, currentKey]);

  if (!open) return null;

  const close = () => {
    if (!saving) onOpenChange(false);
  };

  const toggle = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const save = async () => {
    setError(null);
    try {
      await saveCollaborators({
        variables: {
          id: journal.id,
          people: [...selected].map((id) => ({ id })),
        },
      });
      onOpenChange(false);
    } catch (err) {
      setError(
        err?.message ||
          t("dataJournal.collaborators.saveError", {}, {
            default: "Could not save the collaborators.",
          })
      );
    }
  };

  return (
    <Modal
      open={open}
      onClose={close}
      maxWidth={480}
      title={t("dataJournal.collaborators.title", {}, {
        default: "Journal collaborators",
      })}
      actions={
        <>
          <Button variant="text" tone="neutral" onClick={close} disabled={saving}>
            {tCommon("cancel", {}, { default: "Cancel" })}
          </Button>
          <Button variant="filled" onClick={save} disabled={saving || loading}>
            {t("dataJournal.collaborators.save", {}, { default: "Save" })}
          </Button>
        </>
      }
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <p className="MH-Type-Body-Base" style={{ margin: 0 }}>
          {t("dataJournal.collaborators.description", {}, {
            default:
              "Collaborators can see and edit this journal, even while it is private. You can add people from the study's team and from the project boards linked to it.",
          })}
        </p>
        {loading ? (
          <p className="MH-Type-Body-Base" style={{ margin: 0 }}>
            {t("dataJournal.collaborators.loading", {}, { default: "Loading…" })}
          </p>
        ) : people.length === 0 ? (
          <p className="MH-Type-Body-Base" style={{ margin: 0 }}>
            {t("dataJournal.collaborators.empty", {}, {
              default: "No one else is on this study's or board's team yet.",
            })}
          </p>
        ) : (
          <div role="group" style={{ display: "flex", flexDirection: "column" }}>
            {people.map((person) => {
              const labelId = `journal-collaborator-${person.id}`;
              return (
                <div
                  key={person.id}
                  style={{ display: "flex", alignItems: "center", marginLeft: -15 }}
                >
                  <Checkbox
                    checked={selected.has(person.id)}
                    disabled={saving}
                    onChange={() => toggle(person.id)}
                    ariaLabelledBy={labelId}
                  />
                  <span
                    id={labelId}
                    className="MH-Type-Body-Base"
                    style={{ color: "#1a1a1a", cursor: saving ? "default" : "pointer" }}
                    onClick={() => !saving && toggle(person.id)}
                  >
                    {person.username || person.id}
                  </span>
                </div>
              );
            })}
          </div>
        )}
        {error ? (
          <p
            role="alert"
            className="MH-Type-Body-Base"
            style={{ margin: 0, color: "var(--MH-Theme-Warning-Dark, #8F1F14)" }}
          >
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
