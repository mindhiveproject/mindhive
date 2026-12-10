import gql from "graphql-tag";

// query the data journals based on the study and project IDs
export const GET_DATA_JOURNALS = gql`
  query GET_DATA_JOURNALS($where: VizJournalWhereInput) {
    vizJournals(where: $where) {
      id
      project {
        id
      }
      study {
        id
      }
      vizParts {
        id
        title
        description
        isPrivate
        author {
          id
          username
        }
        canChangePrivacy
        canShare
        canManageCollaborators
        collaborators {
          id
          username
        }
        datasources(orderBy: [{ updatedAt: desc }]) {
          id
          title
          dataOrigin
          author {
            id
            username
          }
          collaboratorsCanEdit
          canManage
          collaborators {
            id
          }
          createdAt
          updatedAt
        }
        createdAt
        updatedAt
      }
    }
  }
`;
