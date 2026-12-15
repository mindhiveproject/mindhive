import { useQuery } from "@apollo/client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/router";
import Link from "next/link";
import styled from "styled-components";
import "ag-grid-community/styles/ag-grid.css";
import "ag-grid-community/styles/ag-theme-quartz.css";
import { AgGridReact } from "ag-grid-react";
import useTranslation from "next-translate/useTranslation";

import { StudentPageLink } from "./Renderers/StudentPageLink";
import { ManageProjectCell } from "./Renderers/ManageProjectCell";
import { MainStudyCell } from "./Renderers/MainStudyCell";
import { MainProjectCell } from "./Renderers/MainProjectCell";
import { MilestoneStatusCell } from "./Renderers/MilestoneStatusCell";
import { MilestoneColumnHeader } from "./Renderers/MilestoneColumnHeader";
import { CLASS_TEMPLATE_PROJECTS_QUERY } from "../../../../Queries/Proposal";
import {
  getClassTemplateBoards,
  getPrimaryTemplateBoardId,
} from "../../../../../lib/classTemplateBoards";
import { isOpenForComments } from "../../../../../lib/milestoneStatus";
import { classFollowsDataCollection } from "../../../../../lib/classDataCollection";
import BoardMilestonesSync from "../../../BoardMilestonesSync";

import Button from "../../../../DesignSystem/Button";
import Card from "../../../../DesignSystem/Card";
import Chip from "../../../../DesignSystem/Chip";
import Input from "../../../../DesignSystem/Input";
import JustOneSecondNotice from "../../../../DesignSystem/JustOneSecondNotice";
import { AddIcon } from "../../../../DesignSystem/Icons";
import {
  canReopenMilestone,
  countReviewsForMilestone,
  deriveMilestoneStatus,
  firstQueryValue,
  isCompleteStatus,
  milestoneShowsReviews,
  parseStepKeys,
} from "./dashboardUtils";
import { SelectedStudentsModal } from "./Modals/SelectedStudents";
import ProjectManager from "./Modals/ProjectManager";
import SubmissionStatusManager from "./Modals/SubmissionStatusManager";
import StudySubmissionStatusManager from "./Modals/StudySubmissionStatusManager";
import useClassDashboardData from "./useClassDashboardData";
import {
  readClassPrefs,
  writeClassDashboardPrefs,
} from "../classPagePrefs";
import { useClassTablePrefs } from "../useClassTablePrefs";

const CELL_ALIGN = {
  display: "flex",
  alignItems: "center",
};

// One saved column layout for the whole dashboard, restored once when the grid
// loads. A key per milestone combination made the hook re-apply a layout while
// AG Grid was still adding/removing columns, which left the header offset from
// the body.
const DASHBOARD_TABLE_ID = "dashboard";

const rowKey = (row) => row?.id || row?.publicId || row?.username;

function buildDashboardQuery({ template, steps, persistTemplate }) {
  const query = { page: "dashboard" };
  if (persistTemplate && template) query.template = template;
  if (steps?.length) query.steps = steps.join(",");
  return query;
}

export default function Dashboard({ myclass }) {
  const { t } = useTranslation("classes");
  const router = useRouter();
  // `?step=` is the pre-multi-select param; read it, then rewrite to `?steps=`.
  const hasLegacyStepParam = router.query?.step != null;
  const stepsKeyFromQuery = parseStepKeys(
    router.query?.steps ?? router.query?.step
  ).join(",");
  const stepsFromQuery = useMemo(
    () => (stepsKeyFromQuery ? stepsKeyFromQuery.split(",") : []),
    [stepsKeyFromQuery]
  );
  const templateFromQuery = firstQueryValue(router.query?.template);

  const { data, loading: studentsLoading } = useClassDashboardData(myclass?.id);

  const {
    data: templateProjectsData,
    loading: templateProjectsLoading,
  } = useQuery(CLASS_TEMPLATE_PROJECTS_QUERY, {
    variables: { classId: myclass?.id },
    skip: !myclass?.id,
  });
  const templateBoards = useMemo(() => {
    const boardsFromQuery = templateProjectsData?.proposalBoards || [];
    const listed = getClassTemplateBoards(myclass).filter((board) => board?.id);
    if (!listed.length) return boardsFromQuery.filter((board) => board?.id);
    return listed.map((board) => {
      const withCards = boardsFromQuery.find((item) => item.id === board.id);
      return withCards ? { ...board, ...withCards } : board;
    });
  }, [myclass, templateProjectsData?.proposalBoards]);
  const persistTemplate = templateBoards.length > 1;
  const primaryBoardId = getPrimaryTemplateBoardId(myclass);

  const validTemplateId = useMemo(() => {
    if (!templateFromQuery) return undefined;
    return templateBoards.some((board) => board.id === templateFromQuery)
      ? templateFromQuery
      : undefined;
  }, [templateBoards, templateFromQuery]);

  const [milestonesByBoard, setMilestonesByBoard] = useState({});
  const [loadingByBoard, setLoadingByBoard] = useState({});

  const onBoardMilestones = useCallback((boardId, milestones, loading) => {
    setMilestonesByBoard((prev) => {
      if (prev[boardId] === milestones) return prev;
      return { ...prev, [boardId]: milestones };
    });
    setLoadingByBoard((prev) => {
      if (prev[boardId] === loading) return prev;
      return { ...prev, [boardId]: loading };
    });
  }, []);

  const boardsLoading = templateBoards.some(
    (board) => loadingByBoard[board.id] !== false
  );

  const inferredTemplateId = useMemo(() => {
    if (
      validTemplateId ||
      templateBoards.length < 2 ||
      !stepsFromQuery.length
    ) {
      return undefined;
    }
    if (boardsLoading) return undefined;
    const owner = templateBoards.find((board) =>
      (milestonesByBoard[board.id] || []).some((milestone) =>
        stepsFromQuery.includes(milestone.key)
      )
    );
    return owner?.id;
  }, [
    validTemplateId,
    templateBoards,
    stepsFromQuery,
    boardsLoading,
    milestonesByBoard,
  ]);

  const selectedBoardId = useMemo(() => {
    if (templateBoards.length === 1) return templateBoards[0].id;
    return validTemplateId || inferredTemplateId || undefined;
  }, [templateBoards, validTemplateId, inferredTemplateId]);

  const milestones = useMemo(
    () => (selectedBoardId ? milestonesByBoard[selectedBoardId] || [] : []),
    [selectedBoardId, milestonesByBoard]
  );
  const milestonesReady =
    !templateBoards.length || (selectedBoardId && loadingByBoard[selectedBoardId] === false);

  // Board order, not click order, so columns line up with the chip row.
  const selectedMilestones = useMemo(
    () =>
      milestones.filter((milestone) => stepsFromQuery.includes(milestone.key)),
    [milestones, stepsFromQuery]
  );
  const selectedStepsKey = selectedMilestones
    .map((milestone) => milestone.key)
    .join(",");

  const replaceDashboardQuery = useCallback(
    (next) => {
      if (!myclass?.code) return;
      const query = buildDashboardQuery({
        ...next,
        persistTemplate,
      });
      if (myclass?.id) {
        writeClassDashboardPrefs(myclass.id, {
          template: query.template,
          steps: next.steps,
        });
      }
      router.replace(
        {
          pathname: `/dashboard/myclasses/${myclass.code}`,
          query,
        },
        undefined,
        { shallow: true }
      );
    },
    [myclass?.code, myclass?.id, persistTemplate, router]
  );

  const hasRestoredDashboardPrefs = useRef(false);

  useEffect(() => {
    if (!router.isReady || !myclass?.id || boardsLoading) {
      return;
    }
    if (hasRestoredDashboardPrefs.current) return;

    const hasExplicitQuery = Boolean(
      templateFromQuery || stepsFromQuery.length
    );
    if (hasExplicitQuery) {
      hasRestoredDashboardPrefs.current = true;
      writeClassDashboardPrefs(myclass.id, {
        template: templateFromQuery,
        steps: stepsFromQuery,
      });
      return;
    }

    const stored = readClassPrefs(myclass.id)?.dashboard;
    if (!stored) {
      hasRestoredDashboardPrefs.current = true;
      return;
    }

    const storedTemplate =
      stored.template &&
      templateBoards.some((board) => board.id === stored.template)
        ? stored.template
        : undefined;
    const boardIdForStep =
      storedTemplate ||
      (templateBoards.length === 1 ? templateBoards[0].id : undefined);

    if (boardIdForStep && loadingByBoard[boardIdForStep] !== false) {
      return;
    }

    hasRestoredDashboardPrefs.current = true;

    const boardMilestones = boardIdForStep
      ? milestonesByBoard[boardIdForStep] || []
      : [];
    const storedSteps = parseStepKeys(stored.steps ?? stored.step).filter(
      (key) => boardMilestones.some((m) => m.key === key)
    );

    if (!storedTemplate && !storedSteps.length) return;

    replaceDashboardQuery({
      template: persistTemplate ? storedTemplate : undefined,
      steps: storedSteps,
    });
  }, [
    router.isReady,
    myclass?.id,
    boardsLoading,
    loadingByBoard,
    templateFromQuery,
    stepsFromQuery,
    templateBoards,
    milestonesByBoard,
    persistTemplate,
    replaceDashboardQuery,
  ]);

  useEffect(() => {
    if (!router.isReady || !myclass?.code || boardsLoading) return;

    const desiredTemplate = persistTemplate ? selectedBoardId : undefined;

    if (
      (templateFromQuery || undefined) === (desiredTemplate || undefined) &&
      stepsKeyFromQuery === selectedStepsKey &&
      !hasLegacyStepParam
    ) {
      return;
    }

    if (
      !desiredTemplate &&
      persistTemplate &&
      stepsFromQuery.length &&
      !selectedStepsKey
    ) {
      if (templateFromQuery && !validTemplateId) {
        replaceDashboardQuery({
          template: undefined,
          steps: stepsFromQuery,
        });
      }
      return;
    }

    replaceDashboardQuery({
      template: desiredTemplate,
      steps: selectedStepsKey ? selectedStepsKey.split(",") : [],
    });
  }, [
    router.isReady,
    myclass?.code,
    boardsLoading,
    persistTemplate,
    selectedBoardId,
    selectedStepsKey,
    templateFromQuery,
    stepsKeyFromQuery,
    stepsFromQuery,
    hasLegacyStepParam,
    validTemplateId,
    replaceDashboardQuery,
  ]);

  const toggleStep = useCallback(
    (key) => {
      if (!key) return;
      const isSelected = stepsFromQuery.includes(key);
      const steps = milestones
        .map((milestone) => milestone.key)
        .filter((k) =>
          k === key ? !isSelected : stepsFromQuery.includes(k)
        );
      replaceDashboardQuery({
        template: selectedBoardId,
        steps,
      });
    },
    [milestones, replaceDashboardQuery, selectedBoardId, stepsFromQuery]
  );

  // Selection and the status modal hold row keys, not rows, so they always read
  // the latest data after a refetch.
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const [bulkMilestoneKey, setBulkMilestoneKey] = useState(null);
  const [projectRow, setProjectRow] = useState(null);
  const [statusTarget, setStatusTarget] = useState(null);
  const [search, setSearch] = useState("");

  const openStatusManager = useCallback(
    (row, milestone) => setStatusTarget({ rowKey: rowKey(row), milestone }),
    []
  );

  // The study chip opens the Studies tab, searched to the main project's study.
  const openStudyInStudiesTab = useCallback(
    (row) => {
      if (!myclass?.code || !row?.id) return;
      // Opens the Studies tab filtered to this row's student.
      router.push({
        pathname: `/dashboard/myclasses/${myclass.code}`,
        query: { page: "studies", students: row.id },
      });
    },
    [myclass?.code, router]
  );

  const students = data?.profiles || [];
  const studentIds = useMemo(
    () => new Set(students.map((student) => student?.id)),
    [students]
  );
  const templateBoardIds = useMemo(
    () => new Set(templateBoards.map((board) => board.id)),
    [templateBoards]
  );

  const studentsProcessed = useMemo(
    () =>
      students.flatMap((student) => {
        const classProjects = student?.collaboratorInProposal?.filter(
          (project) => project?.usedInClass?.id === myclass?.id
        );
        // With a template board selected, only boards cloned from it count, and
        // students without one are left out of the table.
        const boardProjects = selectedBoardId
          ? (classProjects || []).filter(
              (project) => project?.clonedFrom?.id === selectedBoardId
            )
          : classProjects;
        // Projects in this class that were not made from any of its project
        // boards (moved in from another class, or older than the boards).
        // They are counted under none of the boards, so they are flagged
        // instead of being left out.
        const offBoardProjects = templateBoards.length
          ? (classProjects || []).filter(
              (project) => !templateBoardIds.has(project?.clonedFrom?.id)
            )
          : [];
        if (selectedBoardId && !boardProjects.length && !offBoardProjects.length) {
          return [];
        }

        let project;
        let projects;
        let projectId;
        let projectTitle;
        let studyId;
        let studyTitle;
        let otherMainTitles = [];
        let mainSharedWith = [];

        if (boardProjects && boardProjects.length) {
          const mainProjects = boardProjects.filter((p) => p?.isMain);
          project = (mainProjects.length && mainProjects[0]) || boardProjects[0];
          // More than one main project: the first is shown, the rest are named.
          otherMainTitles = mainProjects.slice(1).map((p) => p?.title || "");
          // The other students of the class whose main project this is too.
          if (project?.isMain) {
            mainSharedWith = [
              ...new Map(
                [project.author, ...(project.collaborators || [])]
                  .filter(
                    (person) =>
                      person?.id &&
                      person.id !== student?.id &&
                      studentIds.has(person.id)
                  )
                  .map((person) => [person.id, person.username])
              ).values(),
            ];
          }
          projects = classProjects;
          projectId = project?.id;
          projectTitle = project?.title;
          studyId = project?.study?.id;
          studyTitle = project?.study?.title;
        }

        const studies = student?.collaboratorInStudy?.filter((study) =>
          study?.classes?.map((cl) => cl?.id).includes(myclass?.id)
        );

        const milestoneEntries = {};
        for (const milestone of selectedMilestones) {
          milestoneEntries[milestone.key] = {
            status: deriveMilestoneStatus(project, milestone, milestones),
            isOpen: isOpenForComments(project, milestone, milestones),
            reviewCount: milestoneShowsReviews(milestone)
              ? countReviewsForMilestone(project, milestone)
              : 0,
          };
        }

        return [{
          id: student?.id,
          publicId: student?.publicId,
          username: student?.username,
          email: student?.email,
          project,
          projects,
          projectId,
          projectTitle,
          studies,
          studyId,
          studyTitle,
          otherMainTitles,
          mainSharedWith,
          offBoardTitles: offBoardProjects.map((p) => p?.title || ""),
          milestones: milestoneEntries,
        }];
      }),
    [
      students,
      studentIds,
      myclass?.id,
      selectedBoardId,
      selectedMilestones,
      milestones,
      templateBoards,
      templateBoardIds,
    ]
  );

  const completionByKey = useMemo(() => {
    const totals = {};
    for (const milestone of selectedMilestones) {
      totals[milestone.key] = studentsProcessed.filter((student) =>
        isCompleteStatus(student.milestones[milestone.key]?.status)
      ).length;
    }
    return totals;
  }, [selectedMilestones, studentsProcessed]);

  const selectedStudents = useMemo(() => {
    const keys = new Set(selectedRowKeys);
    return studentsProcessed.filter((row) => keys.has(rowKey(row)));
  }, [selectedRowKeys, studentsProcessed]);

  // One bulk action per milestone column, each counting only the selected
  // students who have submitted that milestone.
  const bulkActions = useMemo(
    () =>
      selectedMilestones.map((milestone) => {
        const isStudy = milestone.statusTarget === "study";
        const eligible = selectedStudents.filter(
          (row) =>
            row.projectId &&
            canReopenMilestone(row.milestones[milestone.key]?.status, isStudy)
        ).length;
        return { milestone, isStudy, eligible };
      }),
    [selectedMilestones, selectedStudents]
  );
  const bulkMilestone = selectedMilestones.find(
    (milestone) => milestone.key === bulkMilestoneKey
  );

  const columnDefs = useMemo(() => {
    const cols = [
      {
        field: "selection",
        headerName: "",
        checkboxSelection: true,
        headerCheckboxSelection: true,
        initialWidth: 52,
        minWidth: 52,
        maxWidth: 56,
        pinned: "left",
        sortable: false,
        filter: false,
        resizable: false,
        suppressHeaderMenuButton: true,
      },
      {
        field: "username",
        pinned: "left",
        headerName: t("dashboard.username", {}, { default: "Username" }),
        cellRenderer: StudentPageLink,
        cellRendererParams: {
          baseUrl: "/students",
        },
        initialWidth: 180,
        minWidth: 140,
      },
    ];

    cols.push({
      field: "projectTitle",
      headerName: t("dashboard.mainProject", {}, {
        default: "Main Project",
      }),
      cellRenderer: MainProjectCell,
      // The cell's alert opens the same panel as Manage Projects.
      cellRendererParams: {
        onManageProject: setProjectRow,
      },
      minWidth: 200,
      initialWidth: 260,
    });

    for (const milestone of selectedMilestones) {
      cols.push({
        colId: `milestone:${milestone.key}`,
        headerName: milestone.title || milestone.key,
        headerComponent: MilestoneColumnHeader,
        headerComponentParams: {
          completed: completionByKey[milestone.key] || 0,
          total: studentsProcessed.length,
        },
        valueGetter: (params) =>
          params.data?.milestones?.[milestone.key]?.status || "NOT_STARTED",
        cellRenderer: MilestoneStatusCell,
        cellRendererParams: {
          milestone,
          onManageStatus: openStatusManager,
        },
        minWidth: 200,
        initialWidth: 260,
      });
    }

    cols.push(
      {
        colId: "manageProject",
        field: "projectTitle",
        headerName: t("dashboard.manageProject", {}, {
          default: "Manage project",
        }),
        cellRenderer: ManageProjectCell,
        cellRendererParams: {
          onManageProject: setProjectRow,
        },
        sortable: false,
        filter: false,
        minWidth: 200,
        initialWidth: 220,
      },
      {
        colId: "mainStudy",
        field: "studyTitle",
        headerName: t("dashboard.mainStudyChip.header", {}, {
          default: "Main project study",
        }),
        cellRenderer: MainStudyCell,
        cellRendererParams: {
          onOpenStudy: openStudyInStudiesTab,
        },
        filter: false,
        minWidth: 200,
        initialWidth: 220,
      }
    );

    return cols;
  }, [
    t,
    selectedMilestones,
    completionByKey,
    studentsProcessed.length,
    openStatusManager,
    openStudyInStudiesTab,
  ]);

  const defaultColDef = useMemo(
    () => ({
      resizable: true,
      sortable: true,
      filter: true,
      wrapHeaderText: true,
      autoHeaderHeight: true,
      minWidth: 120,
      cellStyle: CELL_ALIGN,
    }),
    []
  );

  const tablePrefs = useClassTablePrefs(
    myclass?.id,
    DASHBOARD_TABLE_ID,
    { fitToWidth: false }
  );

  const statusRow = statusTarget
    ? studentsProcessed.find((row) => rowKey(row) === statusTarget.rowKey)
    : null;
  const statusMilestone = statusTarget?.milestone;
  const statusEntry = statusRow?.milestones?.[statusMilestone?.key];
  const isStudyStatus = statusMilestone?.statusTarget === "study";
  const showCards = Boolean(selectedBoardId) && milestonesReady;
  const showChooserPrompt =
    persistTemplate && !selectedBoardId && !boardsLoading;
  const isDashboardQueryPending =
    (studentsLoading && !data) ||
    (templateProjectsLoading && !templateProjectsData);

  if (isDashboardQueryPending) {
    return (
      <StyledDashboard className="dashboard">
        <JustOneSecondNotice
          message={{
            h1: t("dashboard.loadingTitle", {}, {
              default: "Loading dashboard",
            }),
            p: t("dashboard.loadingBody", {}, {
              default:
                "Fetching students and project templates for this dashboard.",
            }),
          }}
        />
      </StyledDashboard>
    );
  }

  return (
    <StyledDashboard className="dashboard">
      {templateBoards.map((board) => (
        <BoardMilestonesSync
          key={board.id}
          board={board}
          onMilestones={onBoardMilestones}
        />
      ))}

      {templateBoards.length > 0 && boardsLoading ? (
        <JustOneSecondNotice
          message={{
            h1: t("dashboard.loadingMilestonesTitle", {}, {
              default: "Loading class milestones",
            }),
            p: t("dashboard.loadingMilestonesBody", {}, {
              default: "Fetching milestones from the class project templates.",
            }),
          }}
        />
      ) : null}

      <Card variant="outline" as="section" className="dashboardTools">
        {templateBoards.length === 0 ? (
          <div className="dashboardZeroState">
            <h3>
              {t("dashboard.zeroStateTitle", {}, {
                default: "Add your class project board to get started",
              })}
            </h3>
            <p className="dashboardEmpty">
              {t("dashboard.zeroStateBody", {}, {
                default:
                  "Project boards help you guide your students through their projects in a step-by-step way, following milestones like \u201cexpert feedback\u201d and \u201cpeer feedback.\u201d You can also add resources and assignments to project cards.",
              })}
            </p>
            {classFollowsDataCollection(myclass) ? (
              <p className="dashboardEmpty">
                {t("dashboard.studiesFollowDataCollection", {}, {
                  default:
                    "This class follows data collection without a board: see where each study stands in the Studies tab.",
                })}{" "}
                <Link
                  href={{
                    pathname: `/dashboard/myclasses/${myclass?.code}`,
                    query: { page: "studies" },
                  }}
                >
                  {t("dashboard.openStudiesTab", {}, {
                    default: "Open the Studies tab",
                  })}
                </Link>
              </p>
            ) : null}
            <Button
              variant="filled"
              leadingIcon={<AddIcon />}
              onClick={() =>
                router.push({
                  pathname: `/dashboard/myclasses/${myclass?.code}`,
                  query: { page: "settings", createBoard: "1" },
                })
              }
            >
              {t("dashboard.addClassProjectBoard", {}, {
                default: "Add a class project board",
              })}
            </Button>
          </div>
        ) : null}

        {showChooserPrompt ? (
          <p className="dashboardEmpty">
            {t("dashboard.chooseProjectBoardAbove", {}, {
              default:
                "Choose a project board above to see its milestones.",
            })}
          </p>
        ) : null}

        {showCards && milestones.length === 0 ? (
          <p className="dashboardEmpty">
            {t("dashboard.noTemplateMilestones", {}, {
              default: "This template board has no class milestones yet.",
            })}
          </p>
        ) : null}

        <div className="dashboardHintRow">
          {showCards && milestones.length > 0 ? (
            <p className="dashboardHint">
              {t("dashboard.milestoneReopenHint", {}, {
                default:
                  "Select milestones to add them as columns. ",
              })}
            </p>
          ) : null}
          <div className="dashboardSearch">
            <Input
              value={search}
              onChange={setSearch}
              placeholder={t("dashboard.searchStudents", {}, {
                default: "Search students or projects",
              })}
              aria-label={t("dashboard.searchStudents", {}, {
                default: "Search students or projects",
              })}
            />
          </div>
        </div>

        <div className="dashboardFilterBar">
          {showCards && milestones.length > 0 ? (
            <div
              className="dashboardFilterChips"
              role="group"
              aria-label={t("dashboard.milestoneCardsNav", {}, {
                default: "Class milestones",
              })}
            >
              <span className="dashboardFilterLabel">
                {t("dashboard.milestoneFilter", {}, {
                  default: "Milestone filter",
                })}
              </span>
              {milestones.map((milestone) => {
                const selected = stepsFromQuery.includes(milestone.key);
                return (
                  <Chip
                    key={milestone.id || milestone.key}
                    label={milestone.title || milestone.key}
                    pressed={selected}
                    onClick={() => toggleStep(milestone.key)}
                    onClose={
                      selected ? () => toggleStep(milestone.key) : undefined
                    }
                  />
                );
              })}
            </div>
          ) : null}
        </div>
      </Card>

      {selectedStudents.length > 0 ? (
        <div className="dashboardToolbar">
          <span className="dashboardToolbarLabel">
            {t("dashboard.selectedCount", {
              count: selectedStudents.length,
            }, {
              default: "{{count}} selected",
            })}
          </span>
          {bulkActions.length === 0 ? (
            <span className="dashboardToolbarHint">
              {t("dashboard.bulkNeedsMilestone", {}, {
                default: "Add a milestone column to reopen it for these students.",
              })}
            </span>
          ) : (
            bulkActions.map(({ milestone, isStudy, eligible }) => {
              const stage = milestone.title || milestone.key;
              const vars = {
                stage,
                eligible,
                count: selectedStudents.length,
              };
              return (
                <Button
                  key={milestone.key}
                  variant="outline"
                  disabled={eligible === 0}
                  title={
                    eligible === 0
                      ? t("dashboard.bulkNoneSubmitted", { stage }, {
                          default:
                            "None of the selected students has submitted {{stage}}.",
                        })
                      : undefined
                  }
                  onClick={() => setBulkMilestoneKey(milestone.key)}
                >
                  {isStudy
                    ? t("dashboard.bulkUnlockButton", vars, {
                        default: "Unlock {{stage}} ({{eligible}} of {{count}})",
                      })
                    : t("dashboard.bulkReopenButton", vars, {
                        default: "Reopen {{stage}} ({{eligible}} of {{count}})",
                      })}
                </Button>
              );
            })
          )}
        </div>
      ) : null}

      {bulkMilestone ? (
        <SelectedStudentsModal
          key={bulkMilestone.key}
          isOpen
          onClose={() => setBulkMilestoneKey(null)}
          selectedStudents={selectedStudents}
          classId={myclass?.id}
          milestone={bulkMilestone}
        />
      ) : null}

      {projectRow ? (
        <ProjectManager
          key={projectRow.id}
          open
          onClose={() => setProjectRow(null)}
          data={projectRow}
          classId={myclass?.id}
          classProposalBoardId={selectedBoardId || primaryBoardId}
        />
      ) : null}

      {statusEntry && isStudyStatus ? (
        <StudySubmissionStatusManager
          key={`${statusRow.id}:${statusMilestone.key}`}
          open
          onClose={() => setStatusTarget(null)}
          data={statusRow}
          value={statusEntry.status}
          openForParticipation={statusEntry.isOpen}
          classId={myclass?.id}
          milestone={statusMilestone}
          stage={statusMilestone.title || statusMilestone.key}
        />
      ) : null}

      {statusEntry && !isStudyStatus ? (
        <SubmissionStatusManager
          key={`${statusRow.id}:${statusMilestone.key}`}
          open
          onClose={() => setStatusTarget(null)}
          data={statusRow}
          value={statusEntry.status}
          openForComments={statusEntry.isOpen}
          classId={myclass?.id}
          milestone={statusMilestone}
          stage={statusMilestone.title || statusMilestone.key}
        />
      ) : null}

      <div className="ag-theme-quartz dashboardGrid">
        <AgGridReact
          rowData={studentsProcessed}
          columnDefs={columnDefs}
          defaultColDef={defaultColDef}
          rowSelection="multiple"
          suppressRowClickSelection
          rowHeight={56}
          quickFilterText={search}
          overlayNoRowsTemplate={
            students.length
              ? t("dashboard.noStudentsOnTemplateBoard", {}, {
                  default:
                    "No students have a project from this template board yet.",
                })
              : t("dashboard.noStudentsYet", {}, {
                  default: "No students have joined this class yet.",
                })
          }
          getRowId={(params) => rowKey(params.data)}
          onSelectionChanged={(event) => {
            setSelectedRowKeys(event.api.getSelectedRows().map(rowKey));
          }}
          {...tablePrefs}
        />
      </div>
    </StyledDashboard>
  );
}

const StyledDashboard = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  overflow-x: hidden;
  box-sizing: border-box;
  min-height: min(70vh, calc(100vh - 280px));

  /* Board picker, hint, milestone filter and search share one outline card. */
  .dashboardTools {
    height: auto;
  }

  .dashboardTools > .DesignSystem-Card-content {
    gap: 12px;
  }

  .dashboardZeroState {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
    max-width: 720px;
    padding: 16px 0;

    h3 {
      margin: 0;
      font: var(--MH-Type-Title-Large);
      letter-spacing: 0;
      color: var(--MH-Theme-Neutrals-Black, #171717);
    }
  }

  .dashboardEmpty {
    margin: 0;
    font: var(--MH-Type-Label-Base);
    letter-spacing: 0;
    color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
  }

  .dashboardHint {
    margin: 0;
    font: var(--MH-Type-Body-Base);
    letter-spacing: 0;
    color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
  }

  /* Hint and search share a row (search takes a third), stacking on narrow
     screens. */
  .dashboardHintRow {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px 24px;
    min-width: 0;
  }

  .dashboardHintRow .dashboardHint {
    flex: 2 1 420px;
    min-width: 0;
  }

  .dashboardHintRow .dashboardSearch {
    flex: 1 1 260px;
    min-width: 0;
  }

  /* Milestone chips. */
  .dashboardFilterBar {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
    min-width: 0;
  }

  .dashboardFilterChips {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    width: 100%;
    min-width: 0;
  }

  .dashboardFilterLabel {
    font: var(--MH-Type-Label-Base);
    letter-spacing: 0;
    color: var(--MH-Theme-Neutrals-Black, #171717);
  }

  .dashboardToolbar {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }

  .dashboardToolbarLabel {
    font: var(--MH-Type-Label-Base);
    letter-spacing: 0;
    color: var(--MH-Theme-Neutrals-Black, #171717);
  }

  .dashboardToolbarHint {
    font: var(--MH-Type-Body-Base);
    letter-spacing: 0;
    color: var(--MH-Theme-Neutrals-Dark, #6a6a6a);
  }

  .dashboardGrid {
    position: relative;
    width: 100%;
    max-width: 100%;
    min-width: 0;
    flex: 1;
    min-height: 360px;
    height: min(70vh, calc(100vh - 360px));

    /* AG Grid's root uses height: 100%; that collapses to ~0 in a flex
       column unless the theme container establishes a definite box and
       the generated child is stretched to fill it. */
    > div {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
    }
  }

  .ag-cell {
    overflow: visible;
  }
`;
