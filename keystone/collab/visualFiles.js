// A visual's code files in its collaboration room (see ../collab-server.js).
//
// A visual's code lives in VisualCodeFile rows: `parameters.js`, which declares
// the parameters, and the `sketch.js` entry. Each file is edited live as a
// Y.Text named `file:<id>` in the visual's room, by MindHive's builder and by
// YQ alike. This server is the only writer between the two: it seeds each text
// from its row when the room loads, and writes the texts back to the rows when
// the room is stored. A file must therefore be created with its content before
// the room loads (or start empty) — a row written while the room is open is
// overwritten by the room's text on the next store.
//
// YQ-era visuals have no rows yet. Their code is the `code` file plus the
// room's `code` text (which is newer), and their parameters are only names in
// `Visual.parameters`. The first load migrates them. It happens here rather
// than in a frontend because a room loads exactly once, so two people opening
// the same visual can't both migrate it.

const fs = require("fs");
const path = require("path");

// Where Keystone's `p5_visuals` storage keeps the legacy code files (keystone.ts).
const LEGACY_CODE_DIR = path.join(__dirname, "..", "yq-visuals", "yq-code");

const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;

const PARAMETERS_HEADER = `// You can write your parameters here or in the dedicated tab

// Types of parameters:
//   { type: "number", default: 0.5, min: 0, max: 1, step: 0.01 }
//   { type: "category", options: ["calm", "busy"], default: "calm" }
//   { type: "boolean", default: true }
//   { type: "text", default: "Hi!" }
//   { type: "color", default: "#ec40de" }
//   { type: "vector2", default: [0, 0], min: -1, max: 1 }
//   { type: "vector3", default: [0, 0, 0] }

`;

const textOf = (document, fileId) => document.getText(`file:${fileId}`);

/**
 * The declaration for a YQ visual's parameters. YQ only stored names, and every
 * value was a number its dashboard scaled into 0–1. A name stays the key, quoted
 * when it isn't an identifier, because YQ sketches read `data["Eye Blink"]`.
 */
function declarationFor(parameters) {
  const entries = (Array.isArray(parameters) ? parameters : [])
    .filter((parameter) => parameter?.name)
    .map(({ name }) => {
      const key = IDENTIFIER.test(name) ? name : JSON.stringify(name);
      return `  ${key}: { type: "number", label: ${JSON.stringify(
        name
      )}, default: 0, min: 0, max: 1 },`;
    });
  return `${PARAMETERS_HEADER}yq.declareParameters({\n${entries.join("\n")}\n});\n`;
}

// YQ used to fetch `code.url` for visuals that had no code file, got its own
// index.html back, and saved that as their code. Neither copy of it is a sketch.
const isSketch = (text) => !!text.trim() && !text.trimStart().startsWith("<");

async function legacySketch(visual, document) {
  const roomCode = document.getText("code").toString();
  if (isSketch(roomCode)) return roomCode;
  if (!visual.code_filename) return "";
  try {
    const stored = await fs.promises.readFile(
      path.join(LEGACY_CODE_DIR, visual.code_filename),
      "utf8"
    );
    return isSketch(stored) ? stored : "";
  } catch {
    return "";
  }
}

/**
 * Creates the code files of a YQ-era visual from its legacy code and parameter
 * names. Also used by scripts/migrate-visual-files.js.
 *
 * @param {import("@prisma/client").PrismaClient} prisma
 * @param {string} visualId
 * @param {import("yjs").Doc} document - The visual's room, for its `code` text.
 * @returns {Promise<Array<{id: string, content: string}>>} The created files.
 */
async function migrateVisual(prisma, visualId, document) {
  const visual = await prisma.visual.findUnique({
    where: { id: visualId },
    select: { parameters: true, code_filename: true },
  });
  // A JSON column comes back as text from sqlite (dev) and parsed from Postgres.
  const parameters =
    typeof visual.parameters === "string"
      ? JSON.parse(visual.parameters)
      : visual.parameters;

  const files = [
    {
      name: "parameters.js",
      role: "parameters",
      order: 0,
      content: declarationFor(parameters),
    },
    {
      name: "sketch.js",
      role: "entry",
      order: 1,
      content: await legacySketch(visual, document),
    },
  ];
  return Promise.all(
    files.map((file) =>
      prisma.visualCodeFile.create({
        data: { ...file, language: "javascript", visualId },
        select: { id: true, content: true },
      })
    )
  );
}

/** Runs when the room loads: migrates a YQ-era visual and seeds the file texts. */
async function loadVisualFiles(prisma, visualId, document) {
  let files = await prisma.visualCodeFile.findMany({
    where: { visualId },
    select: { id: true, content: true },
  });
  if (files.length === 0) files = await migrateVisual(prisma, visualId, document);

  for (const file of files) {
    const text = textOf(document, file.id);
    if (text.length === 0 && file.content) text.insert(0, file.content);
  }
}

/** Runs when the room is stored: writes every file's text back to its row. */
async function storeVisualFiles(prisma, visualId, document) {
  const files = await prisma.visualCodeFile.findMany({
    where: { visualId },
    select: { id: true, content: true },
  });
  for (const file of files) {
    // A file this room never seeded, e.g. one created by the migration script
    // while an older server held the room, keeps its row.
    if (!document.share.has(`file:${file.id}`)) continue;
    const content = textOf(document, file.id).toString();
    if (content === file.content) continue;
    await prisma.visualCodeFile.update({
      where: { id: file.id },
      data: { content, lastTimeEdited: new Date() },
    });
  }
}

module.exports = { migrateVisual, loadVisualFiles, storeVisualFiles };
