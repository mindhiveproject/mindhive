-- Datasets made before Datasource.resolveInput stamped updatedAt on create
-- have it empty. Lists sort by updatedAt desc, and Postgres puts empty values
-- first in a descending sort, so those old datasets topped every list and the
-- dataset pickers' "Show more" pages came back out of order. Fill them in
-- from createdAt.
UPDATE "Datasource" SET "updatedAt" = "createdAt" WHERE "updatedAt" IS NULL;
