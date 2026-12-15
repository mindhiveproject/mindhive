import gql from "graphql-tag";

// The class a student works in now; their dashboard Home overview follows it.
// See keystone/mutations/dashboardOverview.ts.
export const SET_DASHBOARD_CLASS = gql`
  mutation SET_DASHBOARD_CLASS($classId: ID!) {
    setDashboardClass(classId: $classId)
  }
`;
