const { loadDashboardOverview } = require("../lib/dashboardOverview");

// Local Keystone runs on SQLite, which stores JSON fields as text (keystone.ts).
const jsonAsText = process.env.NODE_ENV === "development";

// The dashboard Home overview for the signed-in caller: what needs them, what
// they wait on, where their projects, studies and opportunities are, and
// recent activity. Only the caller's own things; see lib/dashboardOverview.js.
async function dashboardOverview(root: any, args: any, context: any): Promise<any> {
  return loadDashboardOverview(context, { jsonAsText });
}

// The class a student works in now: the overview then covers that class and
// their main project in it. Stored in Profile.dashboardSettings, which only
// this mutation writes.
export async function setDashboardClass(
  root: any,
  { classId }: { classId: string },
  context: any
): Promise<any> {
  const me = context.session?.itemId;
  if (!me) throw new Error("You must be signed in.");
  const profile = await context.prisma.profile.findUnique({
    where: { id: String(me) },
    select: {
      dashboardSettings: true,
      studentIn: { where: { id: String(classId) }, select: { id: true } },
    },
  });
  if (!profile?.studentIn.length) {
    throw new Error("You can only choose a class you are a student in.");
  }
  const current = profile.dashboardSettings;
  const settings =
    (typeof current === "string" ? safeParse(current) : current) || {};
  const next = { ...settings, studentClassId: String(classId) };
  await context.sudo().db.Profile.updateOne({
    where: { id: String(me) },
    data: { dashboardSettings: next },
  });
  return next;
}

function safeParse(text: string) {
  try {
    return JSON.parse(text);
  } catch (error) {
    return null;
  }
}

export default dashboardOverview;
