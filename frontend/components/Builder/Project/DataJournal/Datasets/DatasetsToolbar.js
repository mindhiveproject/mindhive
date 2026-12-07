// components/DataJournal/Datasets/DatasetsToolbar.js
import { useMemo } from "react";
import { useQuery } from "@apollo/client";
import useTranslation from "next-translate/useTranslation";

import { GET_CLASSES_STUDENTS } from "../../../../Queries/Classes";
import Input from "../../../../DesignSystem/Input";
import DropdownSelect from "../../../../DesignSystem/DropdownSelect";

import { StyledDatasetsToolbar } from "../styles/StyledDataJournal";

/**
 * Search field for the dataset list, plus Class and Students multi-selects
 * for the teaching team. The row keeps its height and the search field its
 * width whether or not the filters show, so the panel doesn't jump between
 * tabs or while results load.
 *
 * @param {{
 *   search: string,
 *   onSearchChange: (next: string) => void,
 *   showPeopleFilters: boolean,
 *   staffClasses: Array<{ id: string, title?: string | null, code?: string | null }>,
 *   classIds: string[],
 *   onClassIdsChange: (next: string[]) => void,
 *   studentIds: string[],
 *   onStudentIdsChange: (next: string[]) => void,
 * }} props
 */
export default function DatasetsToolbar({
  search,
  onSearchChange,
  showPeopleFilters,
  staffClasses,
  classIds,
  onClassIdsChange,
  studentIds,
  onStudentIdsChange,
}) {
  const { t } = useTranslation("builder");

  const staffClassIds = useMemo(
    () => staffClasses.map((cl) => cl.id),
    [staffClasses],
  );
  const { data: studentsData, loading: studentsLoading } = useQuery(
    GET_CLASSES_STUDENTS,
    {
      variables: { ids: staffClassIds },
      skip: !showPeopleFilters || staffClassIds.length === 0,
    },
  );

  const classOptions = useMemo(
    () =>
      staffClasses.map((cl) => ({
        value: cl.id,
        label: cl.title || cl.code || cl.id,
        searchText: cl.code || "",
      })),
    [staffClasses],
  );

  // Students of the picked classes (all staffed classes when none is
  // picked), grouped by class. A student in two classes is listed once,
  // under the first.
  const studentOptions = useMemo(() => {
    const titleById = new Map(staffClasses.map((cl) => [cl.id, cl.title]));
    const classes = (studentsData?.classes || [])
      .filter((cl) => !classIds.length || classIds.includes(cl.id))
      .sort((a, b) =>
        String(titleById.get(a.id) || a.title || "").localeCompare(
          String(titleById.get(b.id) || b.title || ""),
        ),
      );
    const seen = new Set();
    const options = [];
    classes.forEach((cl) => {
      [...(cl.students || [])]
        .sort((a, b) =>
          String(a.username || "").localeCompare(String(b.username || "")),
        )
        .forEach((st) => {
          if (!st?.id || seen.has(st.id)) return;
          seen.add(st.id);
          options.push({
            value: st.id,
            label: st.username || st.id,
            group: cl.title || "",
          });
        });
    });
    // Keep picks that a class change hid from the list, so they can be removed.
    studentIds.forEach((id) => {
      if (seen.has(id)) return;
      const known = (studentsData?.classes || [])
        .flatMap((cl) => cl.students || [])
        .find((st) => st.id === id);
      options.push({ value: id, label: known?.username || id });
    });
    return options;
  }, [studentsData, staffClasses, classIds, studentIds]);

  return (
    <StyledDatasetsToolbar>
      <div className="datasets-toolbar-search">
        <Input
          type="search"
          value={search}
          onChange={onSearchChange}
          placeholder={t("dataJournal.datasets.toolbar.searchPlaceholder", {}, {
            default: "Search by title or author",
          })}
          aria-label={t("dataJournal.datasets.toolbar.searchLabel", {}, {
            default: "Search datasets",
          })}
        />
      </div>
      {showPeopleFilters ? (
        <>
          <div className="datasets-toolbar-filter">
            <DropdownSelect
              multiple
              portal
              value={classIds}
              onChange={onClassIdsChange}
              options={classOptions}
              placeholder={t("dataJournal.datasets.toolbar.classPlaceholder", {}, {
                default: "All classes",
              })}
              searchPlaceholder={t(
                "dataJournal.datasets.toolbar.classSearch",
                {},
                { default: "Search classes" },
              )}
              ariaLabel={t("dataJournal.datasets.toolbar.classLabel", {}, {
                default: "Filter by class",
              })}
            />
          </div>
          <div className="datasets-toolbar-filter">
            <DropdownSelect
              multiple
              portal
              value={studentIds}
              onChange={onStudentIdsChange}
              options={studentOptions}
              disabled={studentsLoading && !studentsData}
              placeholder={t(
                "dataJournal.datasets.toolbar.studentPlaceholder",
                {},
                { default: "All students" },
              )}
              searchPlaceholder={t(
                "dataJournal.datasets.toolbar.studentSearch",
                {},
                { default: "Search students" },
              )}
              ariaLabel={t("dataJournal.datasets.toolbar.studentLabel", {}, {
                default: "Filter by student",
              })}
            />
          </div>
        </>
      ) : null}
    </StyledDatasetsToolbar>
  );
}
