import gql from "graphql-tag";

// create dataset record
export const CREATE_DATASET = gql`
  mutation CREATE_DATASET($input: DatasetCreateInput!) {
    createDataset(data: $input) {
      id
    }
  }
`;

// update dataset record
export const UPDATE_DATASET = gql`
  mutation UPDATE_DATASET(
    $token: String!
    $isCompleted: Boolean
    $dataPolicy: String
    $completedAt: DateTime
  ) {
    updateDataset(
      where: { token: $token }
      data: {
        isCompleted: $isCompleted
        dataPolicy: $dataPolicy
        completedAt: $completedAt
      }
    ) {
      id
    }
  }
`;

// delete dataset record
export const DELETE_DATASET = gql`
  mutation DELETE_DATASET($id: ID!) {
    deleteDataset(where: { id: $id }) {
      id
    }
  }
`;

// change the status of the dataset for data analysis
// Sets isIncluded on many runs in one request. `data` is a list of
// { where: { id }, data: { isIncluded } }; runs the viewer may not manage come
// back as null (with an error) and are left unchanged.
export const BULK_CHANGE_DATASET_STATUS = gql`
  mutation BULK_CHANGE_DATASET_STATUS($data: [DatasetUpdateArgs!]!) {
    updateDatasets(data: $data) {
      id
      isIncluded
    }
  }
`;

export const CHANGE_DATASET_STATUS = gql`
  mutation CHANGE_DATASET_STATUS($token: String!, $isIncluded: Boolean) {
    updateDataset(where: { token: $token }, data: { isIncluded: $isIncluded }) {
      id
    }
  }
`;
