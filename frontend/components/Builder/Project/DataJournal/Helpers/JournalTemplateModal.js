// Modal to pick a VizPart template and clone it into the Data Journal (VizJournal + new VizPart).

import { useState } from "react";
import { createPortal } from "react-dom";
import { useApolloClient, useMutation, useQuery } from "@apollo/client";
import useTranslation from "next-translate/useTranslation";
import styled from "styled-components";

import { CREATE_VIZJOURNAL } from "../../../../Mutations/VizJournal";
import { ADD_VIZPART } from "../../../../Mutations/VizPart";
import {
  CREATE_DATASOURCE,
  DELETE_DATASOURCE,
  UPDATE_DATASOURCE,
} from "../../../../Mutations/Datasource";
import { GET_DATASOURCE_COLLABORATOR_CANDIDATES } from "../../../../Queries/Datasource";
import { GET_DATA_JOURNALS } from "../../../../Queries/DataArea";
import { VIZPART_TEMPLATES } from "../../../../Queries/VizPart";
import { isLiveDatasource } from "../../../../../lib/dataJournalDatasources";
import {
  componentDatasourceId,
  isDataComponentType,
  legacyDatasourceId,
} from "../../../../../lib/componentDatasource";

import {
  StyledModalOverlay,
  StyledModalContent,
  StyledModalHeader,
  StyledModalBody,
  StyledModalFooter,
  StyledModalClose,
  StyledModalButton,
  StyledDataSourceList,
} from "../styles/StyledDataSourceModal";
import { useUser } from "../../../../Utils/Access/User";
import useStudentPermission from "../../../../../lib/useStudentPermission";
import { STUDENT_PERMISSION_KEYS } from "../../../../../lib/classStudentPermissions";

// Whether a component of the template names a dataset the user cannot read
// (a simulated dataset for a non-tester, or one since deleted). The query only
// returns readable datasets, so such a component would otherwise be copied
// pointing at a dataset nobody gave them, or be moved onto another one.
function usesUnreachableDataset(template) {
  const readable = new Set(
    (template?.datasources || []).map((ds) => ds?.id).filter(Boolean),
  );
  return (template?.vizChapters || []).some((chapter) =>
    (chapter?.vizSections || []).some((section) => {
      if (!isDataComponentType(section?.type)) return false;
      const named = componentDatasourceId(section?.content);
      return !!named && !readable.has(named);
    }),
  );
}

const TemplateRow = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 12px 14px;
  border: 1px solid #e6e6e6;
  border-radius: 8px;
  background: white;
`;

const TemplateBody = styled.div`
  flex: 1;
  min-width: 0;
  h3 {
    margin: 0 0 6px;
    font: var(--MH-Type-Title-Base);
    letter-spacing: 0;
    color: #333;
  }
  p {
    margin: 0;
    font: var(--MH-Type-Body-Base);
    letter-spacing: 0;
    color: #555;
  }
  .meta {
    margin-top: 8px;
    font: var(--MH-Type-Body-Base);
    letter-spacing: 0;
    color: #666;
  }
`;

export default function JournalTemplateModal({
  open,
  onOpenChange,
  projectId,
  studyId,
  journalCollection,
  createNewJournalCollection,
}) {
  const { t } = useTranslation("builder");
  const [copyingId, setCopyingId] = useState(null);
  // Same choice as the dataset copy prompt: copies are private unless the
  // user adds the study and board team as collaborators.
  const [shareWithTeamChoice, setShareWithTeam] = useState(false);
  // A class can keep its students' datasets private: the copies then cannot
  // be given the team (lib/classStudentPermissions.js; enforced by the server).
  const { user } = useUser();
  const { allowed: canShareWithTeam } = useStudentPermission({
    key: STUDENT_PERMISSION_KEYS.datasetSharing,
    studyIds: [studyId],
    projectIds: [projectId],
    user,
  });
  const shareWithTeam = shareWithTeamChoice && canShareWithTeam;
  const client = useApolloClient();

  const { data, loading, error } = useQuery(VIZPART_TEMPLATES, {
    skip: !open,
  });

  // No refetch per step: the journal list is refetched once, when the copy
  // is done (an earlier refetch still in flight would hand back the list
  // without the new journal).
  const [createJournal] = useMutation(CREATE_VIZJOURNAL);
  const [createPart] = useMutation(ADD_VIZPART);
  const [createDatasource] = useMutation(CREATE_DATASOURCE);
  const [updateDatasource] = useMutation(UPDATE_DATASOURCE);
  const [deleteDatasource] = useMutation(DELETE_DATASOURCE);

  const templates = data?.vizParts || [];

  const close = () => onOpenChange(false);

  const selectTemplate = async (template) => {
    if ((template?.datasources || []).some(isLiveDatasource)) return;
    if (usesUnreachableDataset(template)) return;
    setCopyingId(template.id);
    // Datasets copied so far, deleted again if the journal is never made.
    const createdIds = [];
    let partCreated = false;
    try {
      let currentJournal = journalCollection;

      if (!currentJournal?.id && createNewJournalCollection) {
        const newJournal = await createJournal({
          variables: {
            input: {
              title: t(
                "dataJournal.sideNav.templateModal.newCollectionTitle",
                {},
                { default: "Unnamed journal collection" },
              ),
              project: projectId
                ? { connect: { id: projectId } }
                : null,
              study: studyId
                ? { connect: { id: studyId } }
                : null,
            },
          },
        });
        currentJournal = newJournal?.data?.createVizJournal;
      }

      if (!currentJournal?.id) {
        window.alert(
          t(
            "dataJournal.sideNav.templateModal.missingJournal",
            {},
            {
              default:
                "No journal collection is available. Create a journal from scratch first.",
            },
          ),
        );
        return;
      }

      const copyPrefix = t(
        "dataJournal.sideNav.templateModal.copyTitlePrefix",
        {},
        { default: "Copy of " },
      );
      const settled = await Promise.allSettled(
        (template.datasources || []).map(async (ds) => {
          const datasourceInput = {
            // named like the copy prompt's copies, so a template used twice
            // does not leave datasets with identical names
            title: copyPrefix + (ds?.title || ""),
            description: ds?.description,
            dataOrigin: ds?.dataOrigin,
            // a copy of the template's dataset: listed under "Me"
            isCopy: true,
            // Private to its maker: the team rule is off and no collaborators
            // are added (keystone Datasource); the team is added below if asked.
            sharedWithTeam: false,
            settings: ds?.settings,
            // Same files as the template until the first save, which then
            // writes a file of the copy's own (UpdateDatasource.js).
            content: ds?.content
              ? { ...ds.content, filesFromSource: true }
              : ds?.content,
            ...(projectId && { project: { connect: { id: projectId } } }),
            ...(studyId && { study: { connect: { id: studyId } } }),
          };

          const result = await createDatasource({
            variables: {
              data: datasourceInput,
            },
          });

          const id = result?.data?.createDatasource?.id;
          if (id) createdIds.push(id);
          return id;
        }),
      );
      const failedCopy = settled.find((r) => r.status === "rejected");
      if (failedCopy) throw failedCopy.reason;
      const clonedDatasourceIds = settled.map((r) => r.value);

      const datasourceConnect = clonedDatasourceIds
        .filter(Boolean)
        .map((id) => ({ id }));

      // Copied components read the copied datasets: each one keeps the dataset
      // it showed in the template, now under the copy's id.
      const copiedIdByTemplateId = new Map(
        (template.datasources || []).map((ds, i) => [
          ds?.id,
          clonedDatasourceIds[i] || null,
        ]),
      );
      const copyContent = (type, content) => {
        if (!isDataComponentType(type) || !content || typeof content !== "object")
          return content;
        const templateId = legacyDatasourceId(content, template.datasources);
        const copiedId = templateId ? copiedIdByTemplateId.get(templateId) : null;
        if (!copiedId) return content;
        return { ...content, datasourceId: copiedId };
      };

      const vizChapters = (template.vizChapters || []).map((chapter) => ({
        title: chapter?.title,
        description: chapter?.description,
        vizSections: {
          create: (chapter?.vizSections || []).map((section) => ({
            type: section?.type,
            title: section?.title,
            description: section?.description,
            content: copyContent(section?.type, section?.content),
          })),
        },
      }));


      const input = {
        title: copyPrefix + (template?.title || ""),
        description: template?.description,
        dataOrigin:
          template?.dataOrigin === "UPLOADED" ? "UPLOADED" : "TEMPLATE",
        settings: template?.settings,
        content: template?.content,
        vizChapters: { create: vizChapters },
        vizJournal: { connect: { id: currentJournal.id } },
      };

      if (datasourceConnect.length > 0) {
        input.datasources = { connect: datasourceConnect };
      }

      await createPart({ variables: { input } });
      partCreated = true;

      // Sharing with the team, if asked, puts the study's and board's people
      // on each copy's collaborator list, as the dataset copy prompt does.
      if (shareWithTeam) {
        const failed = [];
        for (const id of clonedDatasourceIds.filter(Boolean)) {
          try {
            const { data: candidatesData } = await client.query({
              query: GET_DATASOURCE_COLLABORATOR_CANDIDATES,
              variables: { id },
              fetchPolicy: "network-only",
            });
            const people =
              candidatesData?.datasourceCollaboratorCandidates || [];
            if (people.length) {
              await updateDatasource({
                variables: {
                  id,
                  data: {
                    collaborators: {
                      connect: people.map((p) => ({ id: p.id })),
                    },
                  },
                },
              });
            }
          } catch (err) {
            failed.push(err?.message || String(err));
          }
        }
        if (failed.length) {
          // the journal and copies exist and stay private; say so
          window.alert(
            t(
              "dataJournal.sideNav.templateModal.shareError",
              { message: failed[0] },
              {
                default:
                  "Your journal was made, but your team could not be added to its datasets: {{message}}",
              },
            ),
          );
        }
      }
      close();
    } catch (err) {
      // No journal was made: take back the datasets copied for it, so they do
      // not linger under "Me" with nothing using them.
      if (!partCreated) {
        await Promise.allSettled(
          createdIds.map((id) => deleteDatasource({ variables: { id } })),
        );
      }
      window.alert(
        t(
          "dataJournal.sideNav.templateModal.copyError",
          { message: err?.message || String(err) },
          { default: "Could not create from template: {{message}}" },
        ),
      );
    } finally {
      // the sidebar's journal list, whatever the outcome
      await client
        .refetchQueries({ include: [GET_DATA_JOURNALS] })
        .catch(() => {});
      setCopyingId(null);
    }
  };

  if (!open) return null;
  if (typeof document === "undefined") return null;

  return createPortal(
    <StyledModalOverlay
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <StyledModalContent
        role="dialog"
        aria-modal="true"
        aria-labelledby="journal-template-modal-title"
        onClick={(e) => e.stopPropagation()}
        onFocus={(e) => e.stopPropagation()}
      >
        <StyledModalHeader>
          <h2 id="journal-template-modal-title">
            {t(
              "dataJournal.sideNav.templateModal.title",
              {},
              { default: "Choose a journal template" },
            )}
          </h2>
          <StyledModalClose
            type="button"
            onClick={close}
            aria-label={t(
              "dataJournal.sideNav.collapsePanel",
              {},
              { default: "Close" },
            )}
          >
            &times;
          </StyledModalClose>
        </StyledModalHeader>
        <StyledModalBody>
          {loading && (
            <p>
              {t(
                "dataJournal.sideNav.templateModal.loading",
                {},
                { default: "Loading templates…" },
              )}
            </p>
          )}
          {error && (
            <p role="alert">
              {t(
                "dataJournal.sideNav.templateModal.queryError",
                { message: error.message },
                { default: "Error loading templates: {{message}}" },
              )}
            </p>
          )}
          {!loading && !error && templates.length === 0 && (
            <p>
              {t(
                "dataJournal.sideNav.templateModal.empty",
                {},
                {
                  default:
                    "No templates are available yet. Mark a journal as a template (admin) or ask your team to add one.",
                },
              )}
            </p>
          )}
          {!loading && !error && templates.length > 0 && canShareWithTeam && (
            <label
              className="MH-Type-Label-Base"
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 8,
                cursor: "pointer",
                marginBottom: 12,
              }}
            >
              <input
                type="checkbox"
                checked={shareWithTeam}
                disabled={!!copyingId}
                onChange={(e) => setShareWithTeam(e.target.checked)}
              />
              <span>
                {t(
                  "dataJournal.sideNav.templateModal.shareWithTeamLabel",
                  {},
                  {
                    default:
                      "Add the people working on this study and board as collaborators on the copied datasets",
                  },
                )}
              </span>
            </label>
          )}
          {!loading && !error && templates.length > 0 && (
            <StyledDataSourceList>
              {templates.map((template) => {
                const n = template?.datasources?.length ?? 0;
                const hasLiveData = (template?.datasources || []).some(
                  isLiveDatasource,
                );
                const hasUnreachableData = usesUnreachableDataset(template);
                const datasetsLabel =
                  n === 0
                    ? t(
                        "dataJournal.sideNav.templateModal.datasetsNone",
                        {},
                        { default: "No datasets linked" },
                      )
                    : n === 1
                      ? t(
                          "dataJournal.sideNav.templateModal.datasetsOne",
                          {},
                          { default: "1 dataset linked" },
                        )
                      : t(
                          "dataJournal.sideNav.templateModal.datasetsMany",
                          { count: n },
                          { default: "{{count}} datasets linked" },
                        );

                return (
                  <TemplateRow key={template.id}>
                    <TemplateBody>
                      <h3>{template?.title || "—"}</h3>
                      {template?.description ? (
                        <p>{template.description}</p>
                      ) : null}
                      <div className="meta">{datasetsLabel}</div>
                      {hasLiveData ? (
                        <div className="meta">
                          {t(
                            "dataJournal.sideNav.templateModal.liveDataBlocked",
                            {},
                            {
                              default:
                                "Uses live study data, so it can't be copied yet. Only templates with static datasets can be used.",
                            },
                          )}
                        </div>
                      ) : null}
                      {!hasLiveData && hasUnreachableData ? (
                        <div className="meta">
                          {t(
                            "dataJournal.sideNav.templateModal.unreachableDataBlocked",
                            {},
                            {
                              default:
                                "Uses a dataset you don't have access to, so it can't be copied.",
                            },
                          )}
                        </div>
                      ) : null}
                    </TemplateBody>
                    <StyledModalButton
                      type="button"
                      className="save"
                      disabled={!!copyingId || hasLiveData || hasUnreachableData}
                      onClick={() => selectTemplate(template)}
                    >
                      {copyingId === template.id
                        ? t("header.saving", {}, { default: "Saving" })
                        : t(
                            "dataJournal.sideNav.templateModal.useTemplate",
                            {},
                            { default: "Use template" },
                          )}
                    </StyledModalButton>
                  </TemplateRow>
                );
              })}
            </StyledDataSourceList>
          )}
        </StyledModalBody>
        <StyledModalFooter>
          <StyledModalButton type="button" className="cancel" onClick={close}>
            {t(
              "dataJournal.sideNav.dataSourceModal.cancel",
              {},
              { default: "Cancel" },
            )}
          </StyledModalButton>
        </StyledModalFooter>
      </StyledModalContent>
    </StyledModalOverlay>,
    document.body,
  );
}
