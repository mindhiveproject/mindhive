-- Data Journal: record who made a journal and let it be private (seen only by
-- its author and the staff of a class tied to its collection). Existing
-- journals have no author and stay shared.
ALTER TABLE "VizPart" ADD COLUMN "author" TEXT;
ALTER TABLE "VizPart" ADD COLUMN "isPrivate" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX "VizPart_author_idx" ON "VizPart"("author");

ALTER TABLE "VizPart" ADD CONSTRAINT "VizPart_author_fkey" FOREIGN KEY ("author") REFERENCES "Profile"("id") ON DELETE SET NULL ON UPDATE CASCADE;
