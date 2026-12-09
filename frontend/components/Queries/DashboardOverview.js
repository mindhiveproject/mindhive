import gql from "graphql-tag";

// The dashboard Home overview of the signed-in person, as codes and counts.
// Shape: keystone/lib/dashboardOverview.js; words: lib/dashboardOverview.js.
export const DASHBOARD_OVERVIEW = gql`
  query DASHBOARD_OVERVIEW {
    dashboardOverview
  }
`;
