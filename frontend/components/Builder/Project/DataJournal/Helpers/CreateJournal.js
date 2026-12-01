import { useMutation } from "@apollo/client";
import { useState } from "react";
import useTranslation from "next-translate/useTranslation";

import Button from "../../../../DesignSystem/Button";
import DropdownMenu from "../../../../DesignSystem/DropdownMenu";
import { CREATE_VIZJOURNAL } from "../../../../Mutations/VizJournal";
import { ADD_VIZPART } from "../../../../Mutations/VizPart";
import { GET_DATA_JOURNALS } from "../../../../Queries/DataArea";

import JournalTemplateModal from "./JournalTemplateModal";

// The collection new journals go in: the board's own on a board (a board
// linked to a study also lists the study's collection, which the study's
// whole team reads), the study's own on a study page. None yet: make one.
function ownJournalCollection(journalCollections, projectId, studyId) {
  const list = journalCollections || [];
  if (projectId) return list.find((c) => c?.project?.id === projectId) || null;
  if (studyId) return list.find((c) => c?.study?.id === studyId) || null;
  return null;
}

export default function CreateJournal({
  projectId,
  studyId,
  journalCollections,
}) {
  const { t } = useTranslation("builder");
  const journalCollection = ownJournalCollection(
    journalCollections,
    projectId,
    studyId,
  );
  const createNewJournalCollection = !journalCollection;
  const [createJournal, { loading }] = useMutation(
    CREATE_VIZJOURNAL,
    {
      refetchQueries: [
        {
          query: GET_DATA_JOURNALS,
          variables: {
            where:
              projectId && studyId
                ? {
                    OR: [
                      { project: { id: { equals: projectId } } },
                      { study: { id: { equals: studyId } } },
                    ],
                  }
                : projectId
                ? { project: { id: { equals: projectId } } }
                : studyId
                ? { study: { id: { equals: studyId } } }
                : null,
          },
        },
      ],
    }
  );

  const [
    createPart,
    {
      loading: createPartLoading,
    },
  ] = useMutation(ADD_VIZPART, {
    refetchQueries: [
      {
        query: GET_DATA_JOURNALS,
        variables: {
          where:
            projectId && studyId
              ? {
                  OR: [
                    { project: { id: { equals: projectId } } },
                    { study: { id: { equals: studyId } } },
                  ],
                }
              : projectId
              ? { project: { id: { equals: projectId } } }
              : studyId
              ? { study: { id: { equals: studyId } } }
              : null,
        },
      },
    ],
  });

  const addNewJournalToExistingCollection = () => {
    createPart({
      variables: {
        input: {
          title: "Unnamed journal",
          vizChapters: {
            create: [{ title: "Unnamed workspace", description: "" }],
          },
          vizJournal: {
            connect: {
              id: journalCollection?.id,
            },
          },
        },
      },
    });
  };

  const initializeJournalCollectionWithJournalAndWorkspace = () => {
    createJournal({
      variables: {
        input: {
          title: "Unnamed journal collection",
          project: projectId
            ? {
                connect: {
                  id: projectId,
                },
              }
            : null,
          study: studyId
            ? {
                connect: {
                  id: studyId,
                },
              }
            : null,
          vizParts: {
            create: [
              {
                title: "Unnamed journal",
                vizChapters: {
                  create: [
                    {
                      title: "Unnamed workspace",
                      description: "",
                    },
                  ],
                },
              },
            ],
          },
        },
      },
    });
  };

  const addNewJournal = () => {
    if (createNewJournalCollection) {
      initializeJournalCollectionWithJournalAndWorkspace();
    } else {
      addNewJournalToExistingCollection();
    }
  };

  const [templateModalOpen, setTemplateModalOpen] = useState(false);

  const addNewJournalFromTemplate = () => {
    setTemplateModalOpen(true);
  };

  const blocked = loading || createPartLoading;

  const label = t(
    "dataJournal.sideNav.addJournal",
    {},
    { default: "Journal" },
  );
  const ariaLabel = t(
    "dataJournal.sideNav.addJournalAria",
    {},
    { default: "Add a new journal" },
  );

  const menuItems = [
    {
      key: "scratch",
      label: t("dataJournal.sideNav.addJournalScratch", {}, {
        default: "Create a journal from scratch",
      }),
      onClick: addNewJournal,
    },
    {
      key: "template",
      label: t("dataJournal.sideNav.addJournalTemplate", {}, {
        default: "Add a journal template",
      }),
      onClick: addNewJournalFromTemplate,
    },
  ];

  return (
    <div className="createJournalBtn">
      <DropdownMenu
        portal
        ariaLabel={ariaLabel}
        renderTrigger={({ onClick, open, ariaLabel: triggerAriaLabel }) => (
          <Button
            variant="subtle"
            leadingIcon={<img src="/assets/icons/plus.svg" alt="" />}
            type="button"
            aria-label={triggerAriaLabel}
            aria-expanded={open}
            aria-haspopup="menu"
            onClick={onClick}
            disabled={blocked}
          >
            {label}
          </Button>
        )}
        items={menuItems}
      />
      <JournalTemplateModal
        open={templateModalOpen}
        onOpenChange={setTemplateModalOpen}
        projectId={projectId}
        studyId={studyId}
        journalCollection={journalCollection}
        createNewJournalCollection={createNewJournalCollection}
      />
    </div>
  );
}
