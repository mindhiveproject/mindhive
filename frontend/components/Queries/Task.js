import gql from 'graphql-tag';

// get all public tasks
export const ALL_PUBLIC_TASKS = gql`
  query ALL_PUBLIC_TASKS {
    tasks(where: { public: { equals: true } }, orderBy: { title: asc }) {
      id
      title
      i18nContent
      slug
    }
  }
`;

// every public task, light: for a class's task visibility (block list) picker
export const PUBLIC_TASKS_FOR_CLASS_VISIBILITY = gql`
  query PUBLIC_TASKS_FOR_CLASS_VISIBILITY {
    tasks(where: { public: { equals: true } }, orderBy: { title: asc }) {
      id
      title
      i18nContent
      taskType
    }
  }
`;

// public tasks and surveys a student may pick on a project card, plus the
// board's class block list (filtered out client side)
export const STUDENT_SELECTABLE_TASKS = gql`
  query STUDENT_SELECTABLE_TASKS($classId: ID!, $skipClass: Boolean!) {
    tasks(
      where: { public: { equals: true }, taskType: { in: [TASK, SURVEY] } }
      orderBy: { title: asc }
    ) {
      id
      title
      i18nContent
      taskType
      slug
    }
    class(where: { id: $classId }) @skip(if: $skipClass) {
      id
      hiddenTasks {
        id
      }
    }
  }
`;

// get public tasks
export const PUBLIC_TASKS = gql`
  query PUBLIC_TASKS($where: TaskWhereInput!) {
    tasks(where: $where, orderBy: { title: asc }) {
      id
      title
      i18nContent
      taskType
      slug
      image
      public
      featured
      description
      descriptionForParticipants
      copiedFrom {
        id
      }
      author {
        id
      }
      collaborators {
        id
        username
      }
      parameters
      settings
    }
  }
`;

// get my tasks
export const MY_TASKS = gql`
  query MY_TASKS($where: TaskWhereInput!) {
    tasks(where: $where, orderBy: [{ createdAt: desc }]) {
      id
      title
      i18nContent
      slug
      image
      public
      description
      taskType
      runtimeType
      copiedFrom {
        id
        title
      }
      author {
        id
      }
      collaborators {
        id
        username
      }
      parameters
      settings
      sharedByName
    }
  }
`;

// get favorite tasks
export const FAVORITE_TASKS = gql`
  query FAVORITE_TASKS($where: TaskWhereInput!) {
    tasks(where: $where, orderBy: { title: asc }) {
      id
      title
      i18nContent
      taskType
      slug
      image
      public
      description
      descriptionForParticipants
      copiedFrom {
        id
      }
      author {
        id
      }
      collaborators {
        id
        username
      }
      parameters
      settings
      sharedByName
    }
  }
`;

/** Build TaskWhereInput for favorite blocks list / refetch. */
export function buildFavoriteTasksWhere({
  userId,
  componentType,
  search = '',
}) {
  const titleDescriptionOr =
    process.env.NODE_ENV === 'development'
      ? [{ title: { contains: search } }, { description: { contains: search } }]
      : [
          { title: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
        ];

  return {
    favoriteBy: { some: { id: { equals: userId } } },
    taskType: { equals: componentType },
    OR: titleDescriptionOr,
  };
}

// get task to participate
export const GET_TASK = gql`
  query GET_TASK($slug: String!) {
    task(where: { slug: $slug }) {
      id
      title
      i18nContent
      slug
      taskType
      image
      description
      descriptionForParticipants
      parameters
      settings
    }
  }
`;

// get my task to edit
export const MY_TASK = gql`
  query MY_TASK($id: ID!) {
    task(where: { id: $id }) {
      id
      copiedFrom {
        id
      }
      author {
        id
      }
      title
      i18nContent
      slug
      image
      description
      descriptionForParticipants
      parameters
      settings
      isExternal
      taskType
      link
      runtimeType
      jsPsychExperiment {
        id
        title
        version
        family
        parameters
        author {
          id
        }
        collaborators {
          id
        }
      }
      template {
        id
        title
        i18nContent
        slug
        description
        style
        parameters
        author {
          id
        }
        collaborators {
          id
        }
        fileAddress
        scriptAddress
      }
      collaborators {
        id
      }
    }
  }
`;

// get task to clone
export const TASK_TO_CLONE = gql`
  query TASK_TO_CLONE($slug: String!) {
    task(where: { slug: $slug }) {
      id
      title
      i18nContent
      slug
      image
      description
      descriptionForParticipants
      taskType
      parameters
      settings
      runtimeType
      visual {
        id
        title
      }
      jsPsychExperiment {
        id
        title
        version
        family
        parameters
      }
      template {
        id
        slug
        title
        i18nContent
        description
        style
        scriptAddress
        parameters
        author {
          id
        }
        collaborators {
          id
        }
      }
    }
  }
`;

// get task to participate
export const TASK_TO_PARTICIPATE = gql`
  query TASK_TO_PARTICIPATE($id: ID!) {
    task(where: { id: $id }) {
      id
      title
      i18nContent
      slug
      image
      description
      descriptionForParticipants
      isExternal
      link
      parameters
      aggregateVariables
      runtimeType
      author {
        id
      }
      template {
        id
        slug
        style
        scriptAddress
        version
        author {
          id
        }
      }
      visual {
        id
        version
        privacy
        published
        author {
          id
        }
      }
      jsPsychExperiment {
        id
        version
        privacy
        published
        entryPoint
        manifest
        parameters
        archive {
          filename
          url
        }
        author {
          id
        }
      }
      taskType
      settings
    }
  }
`;

// What a conditional branching rule can test in a task block's answers
// (lib/studyRuleSources.js): its survey pages and declared summary variables
export const RULE_SOURCE_TASK = gql`
  query RULE_SOURCE_TASK($id: ID!) {
    task(where: { id: $id }) {
      id
      title
      isExternal
      runtimeType
      parameters
      settings
      i18nContent
      aggregateVariables
      template {
        id
        parameters
      }
      jsPsychExperiment {
        id
        parameters
      }
    }
  }
`;

// get task to edit in the builder
export const TASK_TO_EDIT = gql`
  query TASK_TO_EDIT($id: ID!) {
    task(where: { id: $id }) {
      id
      copiedFrom {
        id
      }
      title
      i18nContent
      slug
      description
      descriptionForParticipants
      parameters
      settings
      updatedAt
      link
      author {
        id
      }
      runtimeType
      visual {
        id
        title
        dataSources(orderBy: [{ order: asc }]) {
          id
          label
          inputBindings
          block {
            id
            title
            requirementLabel
          }
        }
      }
      jsPsychExperiment {
        id
        title
        version
        family
        parameters
        author {
          id
        }
        collaborators {
          id
        }
      }
      template {
        id
        title
        i18nContent
        description
        parameters
        style
        fileAddress
        scriptAddress
        author {
          id
        }
        createdAt
        updatedAt
      }
      collaborators {
        id
      }
      consent {
        id
        title
      }
      taskType
      public
      submitForPublishing
      isOriginal
      isExternal
      link
      image
      largeImage
    }
  }
`;

// query all users that a user follows
export const MY_FAVORITE_TASKS = gql`
  query MY_FAVORITE_TASKS {
    authenticatedItem {
      ... on Profile {
        id
        favoriteTasks {
          id
          slug
          title
          i18nContent
        }
      }
    }
  }
`;

// who owns a task, and whether it is a study's copy of another task
export const TASK_OWNERSHIP = gql`
  query TASK_OWNERSHIP($id: ID!) {
    task(where: { id: $id }) {
      id
      title
      public
      author {
        id
      }
      collaborators {
        id
      }
      copiedFrom {
        id
      }
    }
  }
`;

// For the Study Builder's "My versions" view: which of the user's studies
// still reference each of their task copies (the diagram holds every block,
// connected or not) and whether a copy already holds collected data.
export const MY_TASK_VERSION_USAGE = gql`
  query MY_TASK_VERSION_USAGE($userId: ID!, $taskIds: [ID!]!) {
    studies(
      where: {
        OR: [
          { author: { id: { equals: $userId } } }
          { collaborators: { some: { id: { equals: $userId } } } }
        ]
      }
    ) {
      id
      title
      diagram
    }
    tasks(where: { id: { in: $taskIds } }) {
      id
      datasetsCount
    }
  }
`;
