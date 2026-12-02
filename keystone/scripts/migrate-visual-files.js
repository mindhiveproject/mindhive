/**
 * One-off migration: gives every YQ-era visual its code files.
 *
 * YQ kept a visual's code in the `code` file (and the `code` text of its Yjs
 * room) and its parameters as bare names; MindHive keeps them in VisualCodeFile
 * rows. The collab server migrates a visual the first time its room loads
 * (collab/visualFiles.js), but a visual that only ever runs in the Viewer, e.g.
 * as a study step, never opens a room. This script runs the same migration over
 * every visual that has no code files.
 *
 * Run it from the keystone directory BEFORE deploying the collab server that
 * migrates on load, so no room is open in a server that seeds file texts:
 *
 *   DATABASE_URL=... node scripts/migrate-visual-files.js           # dry run
 *   DATABASE_URL=... node scripts/migrate-visual-files.js --apply
 *
 * Idempotent: a migrated visual has code files and is skipped.
 */

require("dotenv/config");

const Y = require("yjs");
const { PrismaClient } = require("@prisma/client");
const { migrateVisual } = require("../collab/visualFiles");

const isApply = process.argv.includes("--apply");
const prisma = new PrismaClient();

async function main() {
  const visuals = await prisma.visual.findMany({
    where: { codeFiles: { none: {} } },
    select: { id: true, title: true, yjsState: true },
  });
  console.log(
    `${visuals.length} visual(s) without code files${isApply ? "" : " (dry run)"}`
  );

  for (const visual of visuals) {
    console.log(`- ${visual.id} ${visual.title}`);
    if (!isApply) continue;
    const document = new Y.Doc();
    if (visual.yjsState) {
      Y.applyUpdate(document, Buffer.from(visual.yjsState, "base64"));
    }
    await migrateVisual(prisma, visual.id, document);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
