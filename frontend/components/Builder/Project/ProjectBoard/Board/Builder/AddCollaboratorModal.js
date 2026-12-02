import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@apollo/client";
import Button from "../../../../../DesignSystem/Button";
import Chip from "../../../../../DesignSystem/Chip";
import Input from "../../../../../DesignSystem/Input";
import MessageCard from "../../../../../DesignSystem/MessageCard";
import Modal from "../../../../../DesignSystem/Modal";
import { AddIcon } from "../../../../../DesignSystem/Icons";
import useTranslation from "next-translate/useTranslation";

import { GET_USERNAMES_WHERE } from "../../../../../Queries/User";
import { UPDATE_PROJECT_BOARD } from "../../../../../Mutations/Proposal";
import { OVERVIEW_PROPOSAL_BOARD_QUERY } from "../../../../../Queries/Proposal";
import SecondMainWarning from "./SecondMainWarning";

// Manages the collaborators of a board by default. Other objects (a study,
// from the Links panel) pass `classIds` (whose members can be picked) and
// `saveCollaborators({ connect, disconnect })`; `proposal` then only needs
// `id` and `collaborators`.
export default function AddCollaboratorModal({
  proposal,
  user,
  onClose,
  refetchQueries = [],
  classIds: classIdsProp,
  saveCollaborators,
  title,
  showMainWarning = true,
  // Kept for callers; a DesignSystem Modal opened later already stacks on top.
  aboveModal = false, // eslint-disable-line no-unused-vars
}) {
  const { t } = useTranslation("builder");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState([]);

  const classIds = (
    classIdsProp || [proposal?.usedInClass?.id]
  ).filter(Boolean);
  const classId = classIds[0];
  const currentCollaborators = proposal?.collaborators || [];

  // Check if user is a student, mentor, or teacher
  const isStudent = user?.permissions?.some((p) => p?.name === "STUDENT");
  const isMentor = user?.permissions?.some((p) => p?.name === "MENTOR");
  const isTeacher = user?.permissions?.some((p) => p?.name === "TEACHER");

  useEffect(() => {
    if (currentCollaborators.length > 0) {
      // Always include all collaborators (including student themselves if they're a collaborator)
      // Students won't see themselves in the UI, but they'll remain in the selected list
      setSelected(currentCollaborators.map((c) => c.id));
    }
  }, [proposal]); // eslint-disable-line react-hooks/exhaustive-deps

  // Step 1: Get user's class IDs (from classes where user is a student, mentor, or teacher)
  const userClasses = [
    ...(user?.studentIn || []),
    ...(user?.mentorIn || []),
    ...(user?.teacherIn || []),
    ...(user?.teachingTeamIn || []),
  ].map((cl) => cl?.id);

  // For all roles, proposal class members include students, teachers, and mentors in this class.
  // Students will only see members of this class (no cross‑class intersection),
  // while teachers/mentors still intersect with their own classes below.
  const proposalClassWhere = {
    OR: [
      { studentIn: { some: { id: { in: classIds } } } },
      { teacherIn: { some: { id: { in: classIds } } } },
      { teachingTeamIn: { some: { id: { in: classIds } } } },
      { mentorIn: { some: { id: { in: classIds } } } },
    ],
  };

  // Step 1: Query users from the user's classes (students first, then mentors, then teachers)
  // Skip this query entirely for students – they should only see classmates from the proposal's class.
  const {
    data: usersFromUserClassesData,
    loading: usersFromUserClassesLoading,
  } = useQuery(GET_USERNAMES_WHERE, {
    variables: {
      input: {
        OR: [
          { studentIn: { some: { id: { in: userClasses } } } },
          { mentorIn: { some: { id: { in: userClasses } } } },
          { teacherIn: { some: { id: { in: userClasses } } } },
          { teachingTeamIn: { some: { id: { in: userClasses } } } },
        ],
      },
    },
    skip: isStudent || userClasses.length === 0,
  });

  // Step 2: Query users from the proposal's class
  const {
    data: proposalClassUsersData,
    loading: proposalClassUsersLoading,
  } = useQuery(GET_USERNAMES_WHERE, {
    variables: {
      input: proposalClassWhere,
    },
    skip: !classId,
  });

  const proposalClassUsers = proposalClassUsersData?.profiles || [];

  // For students: available users are exactly classmates (students) in this proposal's class.
  // For mentors/teachers: intersect users from their classes with the proposal's class users.
  let allUsers = [];

  if (isStudent) {
    allUsers = proposalClassUsers;
  } else {
    const usersFromUserClasses = usersFromUserClassesData?.profiles || [];
    const proposalClassUserIds = new Set(proposalClassUsers.map((u) => u.id));
    allUsers = usersFromUserClasses.filter((u) => proposalClassUserIds.has(u.id));
  }

  // Filter users by search term and exclude current user (always) and already selected
  // If user is a student, exclude themselves from the list
  const users =
    allUsers.filter(
      (u) =>
        (!search || u.username.toLowerCase().includes(search.toLowerCase())) &&
        !selected.includes(u.id) &&
        u.id !== proposal?.author?.id && // The owner is not a collaborator
        u.id !== user?.id // Always exclude current user from add options
    ) || [];

  const usersLoading = usersFromUserClassesLoading || proposalClassUsersLoading;

  const [updateProposalBoard, { loading, error }] = useMutation(
    UPDATE_PROJECT_BOARD,
    {
      refetchQueries: [
        { query: OVERVIEW_PROPOSAL_BOARD_QUERY, variables: { id: proposal?.id } },
        ...refetchQueries,
      ],
    }
  );

  const handleAdd = (userId) => {
    if (!selected.includes(userId)) {
      setSelected((prev) => [...prev, userId]);
    }
  };

  const handleRemove = (userId) => {
    setSelected((prev) => prev.filter((s) => s !== userId));
  };

  const handleSave = async () => {
    if (!classId) {
      alert(t("header.noClassAssociated", "This proposal is not associated with a class."));
      return;
    }

    try {
      const initialCollabIds = currentCollaborators.map((c) => c.id);
      
      // If user is a student and they're already a collaborator, preserve them
      // Students can't add/remove themselves, but if they're already added, keep them
      const studentWasCollaborator = isStudent && initialCollabIds.includes(user?.id);
      const finalSelected = studentWasCollaborator
        ? [...selected.filter((id) => id !== user?.id), user.id] // Ensure student remains if they were already a collaborator
        : selected;
      
      // If user is a student, prevent them from adding themselves
      // Teachers and mentors can add themselves
      const connectCollaborators = finalSelected
        .filter((id) => {
          if (!initialCollabIds.includes(id)) {
            // Only allow adding if not a student adding themselves
            return !isStudent || id !== user?.id;
          }
          return false;
        })
        .map((id) => ({ id }));
      
      // If user is a student, prevent them from removing themselves
      // Teachers and mentors can remove themselves
      const disconnectCollaborators = initialCollabIds
        .filter((id) => {
          if (!finalSelected.includes(id)) {
            // Only allow removing if not a student removing themselves
            return !isStudent || id !== user?.id;
          }
          return false;
        })
        .map((id) => ({ id }));

      if (saveCollaborators) {
        await saveCollaborators({
          connect: connectCollaborators,
          disconnect: disconnectCollaborators,
        });
      } else {
        await updateProposalBoard({
          variables: {
            id: proposal?.id,
            input: {
              collaborators: {
                connect: connectCollaborators,
                disconnect: disconnectCollaborators,
              },
            },
          },
        });
      }
      onClose();
    } catch (err) {
      alert(
        t(
          "header.updateCollaboratorsFailed",
          "Failed to update collaborators. Please try again."
        )
      );
      console.error("Error updating collaborators:", err);
    }
  };

  // Check if user has classes and proposal has a class
  const userHasClasses =
    (user?.studentIn?.length > 0) ||
    (user?.mentorIn?.length > 0) ||
    (user?.teacherIn?.length > 0) ||
    (user?.teachingTeamIn?.length > 0);
  const canPick = userHasClasses && !!classId;

  const shownSelected = selected.filter((s) => !isStudent || s !== user?.id); // Students don't see themselves
  const usernameOf = (id) =>
    (allUsers.find((u) => u.id === id) || currentCollaborators.find((c) => c.id === id))
      ?.username || id;

  const emptyResults = usersLoading
    ? t("header.loading", "Loading...")
    : search
      ? t("header.noUsersFound", "No users found.")
      : allUsers.length === 0
        ? t("header.noMatchingClassMembers", "No users from your classes are also in this proposal's class.")
        : null;

  return (
    <Modal
      open
      onClose={onClose}
      maxWidth={560}
      maxHeight="85vh"
      title={
        <span className="MH-Type-Title-Large">
          {title || t("header.addCollaborator", "Add Collaborator")}
        </span>
      }
      actions={
        <>
          <Button variant="text" onClick={onClose}>
            {t("header.cancel", "Cancel")}
          </Button>
          {canPick && (
            <Button onClick={handleSave} disabled={loading}>
              {loading ? t("header.saving", "Saving...") : t("header.save", "Save")}
            </Button>
          )}
        </>
      }
    >
      {!canPick ? (
        <MessageCard
          variant="neutral"
          showIcon={false}
          message={
            !userHasClasses
              ? t("header.userNoClasses", "You are not associated with any classes.")
              : t("header.noClassAssociated", "This proposal is not associated with a class.")
          }
        />
      ) : (
        <div style={SECTIONS_STYLE}>
          <section style={SECTION_STYLE}>
            <h3 className="MH-Type-Label-Base" style={HEADING_STYLE}>
              {t("header.collaborators", "Collaborators")}
            </h3>
            {shownSelected.length > 0 ? (
              <div style={CHIP_ROW_STYLE}>
                {shownSelected.map((id) => (
                  <Chip
                    key={id}
                    label={usernameOf(id)}
                    onClose={() => handleRemove(id)}
                    title={t("header.removeCollaborator", "Remove Collaborator")}
                  />
                ))}
              </div>
            ) : (
              <p className="MH-Type-Body-Small" style={EMPTY_STYLE}>
                {t("header.noCollaboratorsYet", "No collaborators yet.")}
              </p>
            )}
          </section>

          <section style={SECTION_STYLE}>
            <Input
              label={t("header.addPeople", "Add people")}
              placeholder={t("header.searchPlaceholder", "Search by username...")}
              value={search}
              onChange={setSearch}
            />
            {users.length > 0 && !usersLoading ? (
              <div style={{ ...CHIP_ROW_STYLE, maxHeight: 200, overflowY: "auto" }}>
                {users.map((u) => (
                  <Chip
                    key={u.id}
                    label={u.username}
                    leading={<AddIcon aria-hidden="true" style={{ width: 18, height: 18 }} />}
                    onClick={() => handleAdd(u.id)}
                    title={t("header.addCollaborator", "Add Collaborator")}
                  />
                ))}
              </div>
            ) : emptyResults ? (
              <p className="MH-Type-Body-Small" style={EMPTY_STYLE}>
                {emptyResults}
              </p>
            ) : null}
          </section>

          {showMainWarning && (
            <SecondMainWarning
              boardId={proposal?.id}
              classId={classId}
              newIds={selected.filter(
                (id) => !currentCollaborators.some((c) => c.id === id)
              )}
            />
          )}

          {error && (
            <MessageCard
              variant="warning"
              showIcon={false}
              message={`${t("header.error", "Error")}: ${error.message}`}
            />
          )}
        </div>
      )}
    </Modal>
  );
}

const SECTIONS_STYLE = { display: "flex", flexDirection: "column", gap: 24 };
const SECTION_STYLE = { display: "flex", flexDirection: "column", gap: 8 };
const HEADING_STYLE = { margin: 0, color: "var(--MH-Theme-Neutrals-Black, #171717)" };
const CHIP_ROW_STYLE = { display: "flex", flexWrap: "wrap", gap: 8 };
const EMPTY_STYLE = { margin: 0, color: "var(--MH-Theme-Neutrals-Dark, #6a6a6a)" };
