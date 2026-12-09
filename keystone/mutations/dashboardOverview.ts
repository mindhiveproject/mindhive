const { loadDashboardOverview } = require("../lib/dashboardOverview");

// Local Keystone runs on SQLite, which stores JSON fields as text (keystone.ts).
const jsonAsText = process.env.NODE_ENV === "development";

// The dashboard Home overview for the signed-in caller: what needs them, what
// they wait on, where their projects, studies and opportunities are, and
// recent activity. Only the caller's own things; see lib/dashboardOverview.js.
async function dashboardOverview(root: any, args: any, context: any): Promise<any> {
  return loadDashboardOverview(context, { jsonAsText });
}

export default dashboardOverview;
