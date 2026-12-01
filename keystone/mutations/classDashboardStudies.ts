import { permissions } from "../access";
const { loadClassDashboardStudies } = require("../lib/classDashboard");

// The studies of a class for its teacher dashboard. Allowed for whoever may
// read the class; test and inclusion numbers go only to the class's staff
// and admins. See lib/classDashboard.js.
async function classDashboardStudies(
  root: any,
  { classId }: { classId: string },
  context: any
): Promise<any> {
  return loadClassDashboardStudies(context, classId, {
    isAdmin: !!permissions.canManageUsers({ session: context.session }),
  });
}

export default classDashboardStudies;
