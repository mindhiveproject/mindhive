import { useQuery } from "@apollo/client";
import useTranslation from "next-translate/useTranslation";

import DropdownSelect from "../DesignSystem/DropdownSelect";
import { GET_USERNAMES_WHERE } from "../Queries/User";

export default function FindUser({ userClasses, authorId, setAuthorId, ariaLabel, disabled }) {
  const { t } = useTranslation("common");
  const { data, loading } = useQuery(GET_USERNAMES_WHERE, {
    variables: {
      input: {
        OR: [
          { permissions: { some: { name: { equals: "ADMIN" } } } }, // get all admins
          { studentIn: { some: { id: { in: userClasses } } } },
          { teacherIn: { some: { id: { in: userClasses } } } },
          { teachingTeamIn: { some: { id: { in: userClasses } } } },
          { mentorIn: { some: { id: { in: userClasses } } } },
        ],
      },
    },
  });

  const options = (data?.profiles || []).map((user) => ({
    value: user.id,
    label: user.username,
    labelText: user.username,
  }));

  return (
    <DropdownSelect
      searchableSingle
      portal
      ariaLabel={ariaLabel}
      disabled={disabled || loading}
      placeholder={t("members.typeUsername", {}, { default: "Type username" })}
      searchPlaceholder={t("members.typeUsername", {}, { default: "Type username" })}
      options={options}
      value={authorId ?? null}
      onChange={(next) => setAuthorId(next)}
    />
  );
}
