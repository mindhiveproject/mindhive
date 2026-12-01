import { useMutation, useQuery } from "@apollo/client";
import { useLayoutEffect, useRef, useState } from "react";
import useTranslation from "next-translate/useTranslation";
import clsx from "clsx";

import Button from "../../../DesignSystem/Button";
import Chip from "../../../DesignSystem/Chip";
import IconButton from "../../../DesignSystem/IconButton";
import { AddIcon } from "../../../DesignSystem/Icons";
import { UPDATE_STUDY } from "../../../Mutations/Study";
import AddCollaboratorModal from "../ProjectBoard/Board/Builder/AddCollaboratorModal";
import {
  STUDY_BOARD_LINKS,
  STUDY_BOARD_LINKS_REFETCH,
} from "../../shared/StudyBoardLinks/queries";
import {
  canManagePeople,
  facepilePeople,
  peopleClassIds,
} from "../../../../lib/studyBoardLinks";

const NEUTRAL_LABEL_COLOR = "var(--MH-Theme-Neutrals-Black, #171717)";
const ADD_ICON_STYLE = { color: NEUTRAL_LABEL_COLOR, width: 18, height: 18 };
const VIEW_MORE_STYLE = { color: NEUTRAL_LABEL_COLOR };

/**
 * Whether the chips need more than one line: on one line, they run past the
 * edge; wrapped, the last one sits lower than the first.
 */
function chipsNeedMoreThanOneLine(el, wrapped) {
  if (!el) return false;
  if (!wrapped) return el.scrollWidth > el.clientWidth + 1;
  const first = el.firstElementChild;
  const last = el.lastElementChild;
  return !!first && !!last && last.offsetTop > first.offsetTop;
}

/**
 * The Study Builder header's second row: everyone with access to the study
 * (its author and collaborators, and the people of its linked boards) as
 * static chips on one line, faded out at the right edge when they run past
 * it. "+" (adds study collaborators) stays on the right, with "View more"
 * (wraps the chips onto more lines) when they do not fit.
 */
export default function StudyPeopleRow({ user, studyId }) {
  const { t } = useTranslation("builder");
  const [isAddOpen, setAddOpen] = useState(false);
  const [isWrapped, setWrapped] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const chipsRef = useRef(null);

  const { data } = useQuery(STUDY_BOARD_LINKS, {
    variables: { studyId },
    skip: !studyId,
  });
  const study = data?.study;
  const people = facepilePeople({ study });
  const canManage =
    !!study && canManagePeople({ kind: "study", object: study, user });

  // Measured again when the row resizes and when the people change.
  const peopleKey = people.map((person) => person.id).join(",");
  useLayoutEffect(() => {
    const el = chipsRef.current;
    if (!el) return undefined;
    const measure = () => {
      const needsMore = chipsNeedMoreThanOneLine(el, isWrapped);
      setOverflows(needsMore);
      // everyone fits on one line again: back to the single line
      if (isWrapped && !needsMore) setWrapped(false);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [isWrapped, peopleKey]);

  const [updateStudy] = useMutation(UPDATE_STUDY);
  const saveCollaborators = ({ connect, disconnect }) =>
    updateStudy({
      variables: {
        id: study.id,
        input: { collaborators: { connect, disconnect } },
      },
      refetchQueries: STUDY_BOARD_LINKS_REFETCH,
      awaitRefetchQueries: true,
    });

  const addLabel = t("header.addCollaborator", {}, {
    default: "Add collaborator",
  });

  return (
    <div className="boardTopBarPeople">
      <div
        ref={chipsRef}
        className={clsx(
          "boardTopBarPeopleChips",
          isWrapped && "boardTopBarPeopleChips--wrapped",
          !isWrapped && overflows && "boardTopBarPeopleChips--faded"
        )}
      >
        {people.map((person) => (
          <Chip
            key={person.id}
            variant="static"
            tone="neutral"
            label={person.username || ""}
            title={person.username || ""}
          />
        ))}
      </div>
      <div className="boardTopBarPeopleActions">
        <IconButton
          variant="text"
          icon={<AddIcon style={ADD_ICON_STYLE} />}
          ariaLabel={addLabel}
          title={
            canManage
              ? addLabel
              : t("builder.peopleManagedByTeacher", {}, {
                  default: "Only the teaching team can add people to this study",
                })
          }
          disabled={!canManage}
          onClick={() => setAddOpen(true)}
        />
        {overflows && (
          <Button
            type="button"
            variant="text"
            style={VIEW_MORE_STYLE}
            aria-expanded={isWrapped}
            onClick={() => setWrapped((wrapped) => !wrapped)}
          >
            {isWrapped
              ? t("builder.viewLessPeople", {}, { default: "View less" })
              : t("builder.viewMorePeople", {}, { default: "View more" })}
          </Button>
        )}
      </div>

      {isAddOpen && study && (
        <AddCollaboratorModal
          proposal={study}
          user={user}
          onClose={() => setAddOpen(false)}
          classIds={peopleClassIds({ kind: "study", object: study, user })}
          showMainWarning={false}
          title={t(
            "studyBoardLinks.studyPeopleTitle",
            { title: study.title || "" },
            { default: "Collaborators of “{{title}}”" }
          )}
          saveCollaborators={saveCollaborators}
        />
      )}
    </div>
  );
}
