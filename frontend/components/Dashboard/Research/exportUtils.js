import { graphqlEndpoint } from "../../../config";

// NEXT_PUBLIC_RESEARCH_EXPORT_ENDPOINT remains as an override for pointing
// exports at a different backend; by default use the shared endpoint.
const GRAPHQL_ENDPOINT =
  process.env.NEXT_PUBLIC_RESEARCH_EXPORT_ENDPOINT || graphqlEndpoint;

const EXPORT_QUERY = `
  query ResearchExport($code: String!) {
    class(where: { code: $code }) {
      id
      title
      students {
        id
      }
      studentProposals {
        id
        title
        isMain
        submitProposalStatus
        peerFeedbackStatus
        projectReportStatus
        reviewsCount
        updatedAt
        author {
          id
        }
        collaborators {
          id
        }
        sections {
          title
          cardsCount
          cards {
            id
            title
            internalContent
            revisedContent
            content
            comment
            settings
            resources {
              id
            }
            assignments {
              id
            }
            studies {
              id
            }
            tasks {
              id
            }
            createdAt
          }
        }
        reviews {
          id
          stage
          upvotedBy {
            id
          }
          createdAt
          author {
            id
          }
          content
        }
      }
    }
  }
`;

const BOARD_EXPORT_QUERY = `
  query BoardExport($id: ID!) {
    proposalBoard(where: { id: $id }) {
      id
      title
      isMain
      submitProposalStatus
      peerFeedbackStatus
      projectReportStatus
      reviewsCount
      updatedAt
      author {
        id
      }
      collaborators {
        id
      }
      usedInClass {
        id
        title
      }
      sections {
        title
        cardsCount
        cards {
          id
          title
          internalContent
          revisedContent
          content
          comment
          settings
          resources {
            id
          }
          assignments {
            id
          }
          studies {
            id
          }
          tasks {
            id
          }
          createdAt
        }
      }
      reviews {
        id
        stage
        upvotedBy {
          id
        }
        createdAt
        author {
          id
          username
        }
        content
      }
    }
  }
`;

const STAGE_OPTIONS = [
  {
    value: "submitProposalStatus",
    label: "Proposal Stage",
    helper: "Filter by initial proposal progression.",
  },
  {
    value: "peerFeedbackStatus",
    label: "Peer Feedback Stage",
    helper: "Filter by peer review progression.",
  },
  {
    value: "projectReportStatus",
    label: "Project Report Stage",
    helper: "Filter by report/analysis progression.",
  },
];

const SCOPE_OPTIONS = [
  {
    value: "ALL",
    label: "All Boards",
    helper: "Include every board regardless of submission status.",
  },
  {
    value: "NOT_STARTED",
    label: "Not Started",
    helper: "submitProposalStatus is NOT_STARTED.",
  },
  {
    value: "IN_PROGRESS",
    label: "In Progress",
    helper: "submitProposalStatus is IN_PROGRESS.",
  },
  {
    value: "SUBMITTED",
    label: "Submitted",
    helper: "submitProposalStatus is SUBMITTED.",
  },
  {
    value: "FINISHED",
    label: "Finished",
    helper: "submitProposalStatus is FINISHED.",
  },
];


const scopeFilterMap = {
  ALL: () => true,
  NOT_STARTED: (status) => status === "NOT_STARTED",
  IN_PROGRESS: (status) => status === "IN_PROGRESS",
  SUBMITTED: (status) => status === "SUBMITTED",
  FINISHED: (status) => status === "FINISHED",
};

const hasResearchAccess = (user) => {
  const permissions = user?.permissions?.map((permission) => permission?.name);
  if (!permissions || permissions.length === 0) return false;
  const allowedPermissions = ["ADMIN", "RESEARCHER"];
  console.log("permissions", permissions);
  return permissions.some((permission) =>
    allowedPermissions.includes(permission)
  );
};

const escapeCSV = (value) => {
  if (value === null || value === undefined) return '""';
  if (typeof value === "string") {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return `"${String(value)}"`;
};

const flattenBoards = (proposalBoards, classMeta = {}, shape = "long") => {
  const rows = [];
  proposalBoards.forEach((board) => {
    const linkedStudents = board.linkedClassStudents || [];
    const linkedStudentNames = linkedStudents
      .map((student) => student?.id)
      .filter(Boolean)
      .join(", ");
    const allCollaboratorNames = (board.collaborators || [])
      .map((collab) => collab?.id)
      .filter(Boolean)
      .join(", ");

    board.sections?.forEach((section) => {
      section.cards?.forEach((card) => {
        const settings = card?.settings || {};
        const includeInReport = settings?.includeInReport;
        const includeInReviewSteps = settings?.includeInReviewSteps;
        const reviewStageLabel = includeInReport
          ? includeInReviewSteps || "Included in review stages"
          : "Not included in review stages";
        const resourceIds = Array.isArray(card?.resources)
          ? card.resources
              .map((resource) => resource?.id)
              .filter(Boolean)
              .join(", ")
          : "";
        const assignmentIds = Array.isArray(card?.assignments)
          ? card.assignments
              .map((assignment) => assignment?.id)
              .filter(Boolean)
              .join(", ")
          : "";
        const studyIds = Array.isArray(card?.studies)
          ? card.studies
              .map((study) => study?.id)
              .filter(Boolean)
              .join(", ")
          : "";
        const taskIds = Array.isArray(card?.tasks)
          ? card.tasks
              .map((task) => task?.id)
              .filter(Boolean)
              .join(", ")
          : "";
        const sectionCardsCount =
          section.cardsCount ?? section.cards?.length ?? 0;

        rows.push({
          boardId: board.id,
          boardTitle: board.title,
          submitProposalStatus: board.submitProposalStatus,
          peerFeedbackStatus: board.peerFeedbackStatus,
          projectReportStatus: board.projectReportStatus,
          reviewsCount: board.reviewsCount,
          selectionReason: board.selectionReason || "",
          classTitle: classMeta.title || "",
          sectionTitle: section.title,
          sectionCardsCount,
          cardId: card?.id || "",
          cardTitle: card.title,
          includeInReviewSteps: reviewStageLabel,
          cardInternalContent: card.internalContent,
          cardRevisedContent: card.revisedContent,
          cardComment: card.comment,
          cardContent: card.content,
          cardCreatedAt: card.createdAt,
          resourceIds,
          assignmentIds,
          studyIds,
          taskIds,
          classStudentCollaborators: linkedStudentNames,
          boardCollaborators: allCollaboratorNames,
        });
      });
    });
  });

  if (shape === "wide" && rows.length > 0) {
    const grouped = new Map();
    rows.forEach((row) => {
      const key = row.boardId;
      if (!grouped.has(key)) {
        grouped.set(key, {
          boardId: row.boardId,
          boardTitle: row.boardTitle,
          submitProposalStatus: row.submitProposalStatus,
          peerFeedbackStatus: row.peerFeedbackStatus,
          projectReportStatus: row.projectReportStatus,
          reviewsCount: row.reviewsCount,
          selectionReason: row.selectionReason,
          classTitle: row.classTitle,
          classStudentCollaborators: row.classStudentCollaborators,
          boardCollaborators: row.boardCollaborators,
        });
      }
      const base = grouped.get(key);
      const sectionKey = row.sectionTitle || "Unsectioned";
      const prefix = `${sectionKey}::${row.cardTitle}`;
      base[`cardContent::${prefix}`] = row.cardContent;
      base[`cardInternalContent::${prefix}`] = row.cardInternalContent;
      base[`cardRevisedContent::${prefix}`] = row.cardRevisedContent;
      base[`cardComment::${prefix}`] = row.cardComment;
      base[`cardCreatedAt::${prefix}`] = row.cardCreatedAt;
      base[`resourceIds::${prefix}`] = row.resourceIds;
      base[`assignmentIds::${prefix}`] = row.assignmentIds;
      base[`studyIds::${prefix}`] = row.studyIds;
      base[`taskIds::${prefix}`] = row.taskIds;
      base[`includeInReviewSteps::${prefix}`] = row.includeInReviewSteps;
    });
    return Array.from(grouped.values());
  }

  return rows;
};

// Review answers are strings for text questions, `{ subA, subB }` for dual
// text areas and arrays of ids for the task selector: render them as text.
const formatReviewAnswer = (answer) => {
  if (answer === null || answer === undefined) return "";
  if (Array.isArray(answer)) {
    return answer
      .map((entry) =>
        entry && typeof entry === "object"
          ? entry.id || entry.title || entry.name || JSON.stringify(entry)
          : entry
      )
      .filter((entry) => entry !== null && entry !== undefined && entry !== "")
      .join("; ");
  }
  if (typeof answer === "object") {
    return Object.entries(answer)
      .map(([key, value]) => `${key}: ${formatReviewAnswer(value)}`)
      .join(" | ");
  }
  return answer;
};

// Column label for one review item in the wide export. Falls back to the
// item's name when the question text is empty (e.g. the task selector), and
// disambiguates labels already used in the same review.
const reviewItemColumn = (item, index, usedColumns) => {
  const question = (item?.question || "").trim();
  const itemName = item?.name ?? index + 1;
  let column = `reviewQuestion::${question || `Item ${itemName}`}`;
  if (usedColumns.has(column)) {
    column = `${column} (${itemName})`;
  }
  let suffix = 2;
  const baseColumn = column;
  while (usedColumns.has(column)) {
    column = `${baseColumn} ${suffix}`;
    suffix += 1;
  }
  usedColumns.add(column);
  return column;
};

const flattenReviews = (proposalBoards, classMeta = {}, shape = "long") => {
  const longRows = [];
  const wideRows = [];
  proposalBoards.forEach((board) => {
    board.reviews?.forEach((review) => {
      if (!Array.isArray(review.content)) return;
      const reviewMeta = {
        boardId: board.id,
        reviewsCount: board.reviewsCount,
        reviewId: review.id,
        reviewStage: review.stage,
        reviewUpvotedByCount: review.upvotedBy?.length || 0,
        reviewCreatedAt: review.createdAt,
        reviewAuthorId: review.author?.id || "",
        reviewAuthorUsername: review.author?.username || "",
      };
      const boardMeta = {
        submitProposalStatus: board.submitProposalStatus,
        selectionReason: board.selectionReason || "",
        boardTitle: board.title,
        classTitle: classMeta.title || "",
      };
      const wideRow = { ...reviewMeta, ...boardMeta };
      const usedColumns = new Set();
      review.content.forEach((item, index) => {
        const answer = formatReviewAnswer(item?.answer);
        longRows.push({
          ...reviewMeta,
          reviewQuestion: item?.question || "",
          reviewAnswer: answer,
          ...boardMeta,
        });
        wideRow[reviewItemColumn(item, index, usedColumns)] = answer;
      });
      if (review.content.length > 0) wideRows.push(wideRow);
    });
  });

  return shape === "wide" ? wideRows : longRows;
};

const maybeStripBoardTitle = (rows = [], includeBoardTitle = false) => {
  if (includeBoardTitle || !Array.isArray(rows)) return rows;
  return rows.map((row) => {
    if (!row || typeof row !== "object") return row;
    const { boardTitle, ...rest } = row;
    return rest;
  });
};

const convertToCSV = (data) => {
  if (!data || data.length === 0) return "";
  // Rows can carry different columns (wide exports pivot each review's or
  // board's own questions/cards), so the header is the union of every row's
  // keys in first-seen order and each cell is looked up by column name.
  const columns = [];
  const seen = new Set();
  data.forEach((row) => {
    Object.keys(row || {}).forEach((key) => {
      if (!seen.has(key)) {
        seen.add(key);
        columns.push(key);
      }
    });
  });
  const headers = columns.map(escapeCSV).join(",");
  const rows = data.map((row) =>
    columns.map((column) => escapeCSV(row?.[column])).join(",")
  );
  return [headers, ...rows].join("\n");
};

const selectBoardsForClass = (
  boards = [],
  students = [],
  selectionMode = "perStudent"
) => {
  const studentMap = new Map();
  students
    .filter((student) => student?.id)
    .forEach((student) => studentMap.set(student.id, student));
  const totalStudentCount = studentMap.size;

  const candidateBoards = Array.isArray(boards)
    ? boards.filter((board) => board && board.id)
    : [];

  const boardById = new Map();
  candidateBoards.forEach((board) => {
    if (board?.id && !boardById.has(board.id)) {
      boardById.set(board.id, board);
    }
  });

  const boardsByStudentId = new Map();
  const unownedBoards = [];

  // Class students on each board (author and collaborators).
  const classStudentCountByBoard = new Map();
  candidateBoards.forEach((board) => {
    const collaborators = Array.isArray(board.collaborators)
      ? board.collaborators
      : [];
    // A board also belongs to its author, who is not always a collaborator.
    const collaboratorIds = [
      ...new Set(
        [board.author?.id, ...collaborators.map((collab) => collab?.id)].filter(
          Boolean
        )
      ),
    ];
    const classCollaboratorIds = collaboratorIds.filter((id) =>
      studentMap.has(id)
    );
    classStudentCountByBoard.set(board, classCollaboratorIds.length);

    if (classCollaboratorIds.length === 0) {
      unownedBoards.push(board);
      return;
    }

    classCollaboratorIds.forEach((studentId) => {
      if (!boardsByStudentId.has(studentId)) {
        boardsByStudentId.set(studentId, []);
      }
      boardsByStudentId.get(studentId).push(board);
    });
  });

  const matchedStudentIds = new Set();
  const boardToStudentIds = new Map();

  const choosePreferredBoard = (boardsForStudent = []) => {
    if (!boardsForStudent || boardsForStudent.length === 0) return null;
    // A student can have two main projects (they joined a project that was
    // already someone's main). Prefer the one with the fewest class students
    // on it, then the most recently updated, so the pick does not depend on
    // query order.
    const mains = boardsForStudent.filter((b) => b.isMain);
    if (mains.length) {
      // Author and collaborators, as counted above.
      const classStudentCount = (b) => classStudentCountByBoard.get(b) || 0;
      return [...mains].sort(
        (a, b) =>
          classStudentCount(a) - classStudentCount(b) ||
          String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""))
      )[0];
    }
    const bySubmitted = boardsForStudent.find(
      (b) => b.submitProposalStatus === "SUBMITTED"
    );
    if (bySubmitted) return bySubmitted;
    return boardsForStudent[0];
  };

  boardsByStudentId.forEach((boardsForStudent, studentId) => {
    const preferred = choosePreferredBoard(boardsForStudent);
    if (!preferred || !preferred.id) return;
    matchedStudentIds.add(studentId);
    const boardId = preferred.id;
    if (!boardToStudentIds.has(boardId)) {
      boardToStudentIds.set(boardId, []);
    }
    const existing = boardToStudentIds.get(boardId);
    if (!existing.includes(studentId)) {
      existing.push(studentId);
    }
  });

  const selectedBoards = [];

  boardToStudentIds.forEach((studentIds, boardId) => {
    const baseBoard = boardById.get(boardId);
    if (!baseBoard) return;

    const selectionReason = baseBoard.isMain
      ? "isMain"
      : baseBoard.submitProposalStatus === "SUBMITTED"
      ? "submitted"
      : "candidate";

    selectedBoards.push({
      ...baseBoard,
      selectionReason,
      classStudentCollaboratorsIds: studentIds,
      linkedClassStudents: studentIds,
    });
  });

  if (selectionMode === "perClass") {
    const existingIds = new Set(selectedBoards.map((board) => board.id));
    unownedBoards.forEach((board) => {
      if (!board?.id || existingIds.has(board.id)) return;
      selectedBoards.push({
        ...board,
        selectionReason: "unowned",
        classStudentCollaboratorsIds: [],
        linkedClassStudents: [],
      });
    });
  }

  const unmatchedStudentIds = Array.from(studentMap.keys()).filter(
    (id) => !matchedStudentIds.has(id)
  );

  return {
    boards: selectedBoards,
    matchedStudentCount: matchedStudentIds.size,
    totalStudentCount,
    unmatchedStudentIds,
    nonStudentOwnedBoardCount: unownedBoards.length,
  };
};

export {
  GRAPHQL_ENDPOINT,
  EXPORT_QUERY,
  BOARD_EXPORT_QUERY,
  STAGE_OPTIONS,
  SCOPE_OPTIONS,
  scopeFilterMap,
  hasResearchAccess,
  flattenBoards,
  flattenReviews,
  maybeStripBoardTitle,
  convertToCSV,
  selectBoardsForClass,
};

