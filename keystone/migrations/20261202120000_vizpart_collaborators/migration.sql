-- Data Journal: the teaching team can add people from the journal's study or
-- board team as collaborators on a private journal; they then see and edit it.
CREATE TABLE "_Profile_collaboratorInVizParts" ("A" TEXT NOT NULL, "B" TEXT NOT NULL);

CREATE UNIQUE INDEX "_Profile_collaboratorInVizParts_AB_unique" ON "_Profile_collaboratorInVizParts"("A", "B");
CREATE INDEX "_Profile_collaboratorInVizParts_B_index" ON "_Profile_collaboratorInVizParts"("B");

ALTER TABLE "_Profile_collaboratorInVizParts" ADD CONSTRAINT "_Profile_collaboratorInVizParts_A_fkey" FOREIGN KEY ("A") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "_Profile_collaboratorInVizParts" ADD CONSTRAINT "_Profile_collaboratorInVizParts_B_fkey" FOREIGN KEY ("B") REFERENCES "VizPart"("id") ON DELETE CASCADE ON UPDATE CASCADE;
