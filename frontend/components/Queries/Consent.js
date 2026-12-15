import gql from "graphql-tag";

// get consents
export const GET_CONSENTS = gql`
  query GET_CONSENTS {
    consents {
      id
      code
      title
      description
    }
  }
`;

// get my consents (authored or shared with me as a collaborator)
export const GET_MY_CONSENTS = gql`
  query GET_MY_CONSENTS($userId: ID!) {
    consents(
      where: {
        OR: [
          { author: { id: { equals: $userId } } }
          { collaborators: { some: { id: { equals: $userId } } } }
        ]
      }
      orderBy: { createdAt: desc }
    ) {
      id
      code
      title
      description
      info
      settings
      createdAt
      updatedAt
      studiesCount
      copyState
      copiedFrom {
        id
        code
        title
      }
      class {
        id
        code
        title
        settings
      }
      author {
        id
        username
      }
    }
  }
`;

// get public consents
export const GET_PUBLIC_CONSENTS = gql`
  query GET_PUBLIC_CONSENTS {
    consents(
      where: { public: { equals: true } }
      orderBy: { createdAt: desc }
    ) {
      id
      code
      title
      organization
      info
      settings
      description
      createdAt
      updatedAt
      studiesCount
      author {
        id
        username
      }
    }
  }
`;

// get consent by code
export const GET_CONSENT = gql`
  query GET_CONSENT($code: String!) {
    consent(where: { code: $code }) {
      id
      code
      title
      description
      info
      settings
      organization
      public
      class {
        id
        title
        code
        settings
        creator {
          id
          username
        }
        teachingTeam {
          id
          username
        }
        networks {
          id
        }
      }
      createdAt
      studiesCount
      copyState
      copiedFrom {
        id
        code
        title
      }
      author {
        id
        username
      }
      collaborators {
        id
        username
      }
    }
  }
`;

// classes a student can link a protocol to (for teacher review)
export const GET_MY_STUDENT_CLASSES = gql`
  query GET_MY_STUDENT_CLASSES {
    authenticatedItem {
      ... on Profile {
        id
        studentIn {
          id
          title
          code
          settings
          networks {
            id
          }
        }
      }
    }
  }
`;

// fields of a protocol listed for attaching or copying
const CONSENT_OPTION_FIELDS = `
  id
  code
  title
  description
  public
  createdAt
  updatedAt
  studiesCount
  info
  settings
  copyState
  copiedFrom {
    id
    title
  }
  class {
    id
    title
  }
  author {
    id
    username
  }
  collaborators {
    id
  }
`;

const CONSENT_CLASS_FIELDS = `
  id
  title
  code
  settings
  creator {
    id
    username
  }
  teachingTeam {
    id
    username
  }
`;

// classes whose protocols show on the Class protocols tab
export const GET_MY_CONSENT_CLASSES = gql`
  query GET_MY_CONSENT_CLASSES {
    authenticatedItem {
      ... on Profile {
        id
        studentIn {
          ${CONSENT_CLASS_FIELDS}
        }
        teachingTeamIn {
          ${CONSENT_CLASS_FIELDS}
        }
        teacherIn {
          ${CONSENT_CLASS_FIELDS}
        }
      }
    }
  }
`;

// protocols linked to any of these classes
export const GET_CLASS_CONSENTS = gql`
  query GET_CLASS_CONSENTS($classIds: [ID!]) {
    consents(
      where: { class: { id: { in: $classIds } } }
      orderBy: { createdAt: desc }
    ) {
      ${CONSENT_OPTION_FIELDS}
    }
  }
`;

// what the participant page can attach or copy: my protocols, those linked
// to the study's classes, public ones, and those classes' settings
export const GET_STUDY_CONSENT_OPTIONS = gql`
  query GET_STUDY_CONSENT_OPTIONS($userId: ID!, $classIds: [ID!]) {
    mine: consents(
      where: {
        OR: [
          { author: { id: { equals: $userId } } }
          { collaborators: { some: { id: { equals: $userId } } } }
        ]
      }
      orderBy: { createdAt: desc }
    ) {
      ${CONSENT_OPTION_FIELDS}
    }
    classConsents: consents(
      where: { class: { id: { in: $classIds } } }
      orderBy: { createdAt: desc }
    ) {
      ${CONSENT_OPTION_FIELDS}
    }
    publicConsents: consents(
      where: { public: { equals: true } }
      orderBy: { createdAt: desc }
    ) {
      ${CONSENT_OPTION_FIELDS}
    }
    classes(where: { id: { in: $classIds } }) {
      ${CONSENT_CLASS_FIELDS}
    }
  }
`;
