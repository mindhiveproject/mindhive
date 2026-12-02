import { useQuery } from "@apollo/client";
import { useState } from "react";
import useTranslation from "next-translate/useTranslation";

import IconButton from "../../../DesignSystem/IconButton";
import { GroupIcon } from "../../../DesignSystem/Icons";
import ConnectFacepile, {
  CONNECT_FACEPILE_CHEVRON_BUTTON_STYLE,
} from "../../Project/Navigation/ConnectFacepile";
import { facepilePeople } from "../../../../lib/studyBoardLinks";
import StudyBoardLinksModal from "./Modal";
import { BOARD_FOR_LINKS, STUDY_BOARD_LINKS } from "./queries";

// The number of people, on the button when no avatars fit.
const COUNT_BADGE_STYLE = {
  position: "absolute",
  top: -4,
  right: -4,
  minWidth: 18,
  height: 18,
  padding: "0 5px",
  boxSizing: "border-box",
  borderRadius: 9,
  background: "var(--MH-Theme-Primary-Dark, #336f8a)",
  color: "var(--MH-Theme-Neutrals-White, #ffffff)",
  font: "var(--MH-Type-Label-Small, 500 12px/16px Inter, sans-serif)",
  lineHeight: "18px",
  textAlign: "center",
  pointerEvents: "none",
};

/**
 * The builder header's people: a facepile that depends on where the viewer
 * is, opening the Links panel for that place.
 * - `boardId` (board tab): the board's author and collaborators.
 * - `studyId` (study tabs): everyone who edits the study, directly or
 *   through a linked board.
 */
export default function PeopleButton({
  user,
  boardId,
  studyId,
  // On a board's study tabs: that board (see StudyBoardLinksPanel).
  currentBoardId,
  presence,
  hasUnsavedChanges,
  // Avatars before the "+N" chip; the builder header lowers it as the bar
  // narrows. At 0 only the button shows, with the number of people on it.
  maxAvatars = 5,
}) {
  const { t } = useTranslation("builder");
  const [open, setOpen] = useState(false);

  const { data: boardData } = useQuery(BOARD_FOR_LINKS, {
    variables: { boardId },
    skip: !boardId,
  });
  const { data: studyData } = useQuery(STUDY_BOARD_LINKS, {
    variables: { studyId },
    skip: !!boardId || !studyId,
  });

  const board = boardId ? boardData?.proposalBoard : null;
  const study = boardId ? null : studyData?.study;
  if (!board && !study) return null;

  const label = t("studyBoardLinks.peopleButton", {}, { default: "People and links" });
  const people = facepilePeople({ board, study });
  const showCount = maxAvatars === 0 && people.length > 0;

  return (
    <div className="connectArea">
      <ConnectFacepile
        collaborators={people}
        presence={presence}
        max={maxAvatars}
      >
        <IconButton
          variant="subtle"
          elevated={false}
          ariaLabel={showCount ? `${label} (${people.length})` : label}
          title={label}
          icon={<GroupIcon viewBox="1 4 22 16" style={{ width: 18, height: 18, flexShrink: 0 }} />}
          style={CONNECT_FACEPILE_CHEVRON_BUTTON_STYLE}
          onClick={() => setOpen(true)}
        />
        {showCount && (
          <span aria-hidden="true" style={COUNT_BADGE_STYLE}>
            {people.length}
          </span>
        )}
      </ConnectFacepile>
      <StudyBoardLinksModal
        open={open}
        onClose={() => setOpen(false)}
        user={user}
        boardId={boardId}
        studyId={boardId ? undefined : studyId}
        currentBoardId={currentBoardId}
        hasUnsavedChanges={hasUnsavedChanges}
        // The builder shows the board's study: reload on the new one.
        onContextBoardChanged={() => window.location.reload()}
      />
    </div>
  );
}
