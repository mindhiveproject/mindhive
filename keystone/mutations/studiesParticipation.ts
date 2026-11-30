import { permissions } from "../access";
const { loadStudiesParticipation } = require("../lib/classDashboard");

// Participant totals per study for the Feedback Center. Only studies the
// caller may read are counted, and test numbers go only to class staff and
// admins; see lib/classDashboard.js.
async function studiesParticipation(
  root: any,
  { studyIds }: { studyIds: string[] },
  context: any
): Promise<any> {
  return loadStudiesParticipation(context, studyIds, {
    isAdmin: !!permissions.canManageUsers({ session: context.session }),
  });
}

export default studiesParticipation;
