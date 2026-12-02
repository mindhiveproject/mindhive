/**
 * Dev bootstrap: inserts the built-in yq-data catalog blocks a new developer
 * needs to exercise the study builder's data sources locally, without
 * clicking through the Keystone Admin UI (see docs/data-sources-blocks-setup.md
 * for the by-hand version this replaces).
 *
 * Seeds the yq-data catalog: everything You-Quantified's Data panel offered
 * (Muse, EMOTIV, Face Landmarker, Face Synchrony, Face Emotion, Pose, Video
 * Heart Rate, Audio Volume, Voice Emotion), one block per concept, plus EEG
 * Synchrony and EEG Synchrony (Average), LSL Streams and Arduino. EMOTIV blocks
 * need Cortex credentials per environment to actually connect
 * (NEXT_PUBLIC_EMOTIV_CLIENT_ID / _SECRET); the rows seed regardless.
 *
 * LSL Streams and Arduino have no outputs until they connect: a relay or a
 * board says what it carries itself, and the apps read it off the running
 * pipeline. Not seeded: Muse's raw PPG (channel labels differ between Muse 2
 * and Muse S; Heart Rate (Muse) covers the PPG sensor).
 *
 * A block is its yq-data graph: the receivers it reads (`graph.receivers`)
 * and what leaves it (`graph.outputs`). What each output carries is not
 * stored; the apps ask yq-data (`Pipeline.describe()`).
 *
 * From the keystone directory:
 *
 *   node scripts/seed-data-source-blocks.js --dry-run
 *   node scripts/seed-data-source-blocks.js
 *   node scripts/seed-data-source-blocks.js --update
 *
 * Idempotent: skips any slug that already has a row (never clobbers a block
 * someone has since edited in the Admin UI). `--update` instead rewrites those
 * rows from the definitions here, in place, so studies and visuals linked to a
 * block keep pointing at it — how a definition change made here reaches a
 * database that already has the block.
 *
 * `--update` also empties the legacy `inputs`/`outputs` columns, which only a
 * frontend from before the graph carried its receivers still reads. Against a
 * shared database, run it after that frontend has been replaced.
 *
 * `graph` is a Keystone `json()` field. JSON columns land as plain TEXT on
 * SQLite, so values are written pre-stringified there. On Postgres they're real
 * jsonb columns and must be passed as objects — a pre-stringified value gets
 * stored as a JSON *string*, which the frontend then can't iterate.
 */

const { PrismaClient } = require("@prisma/client");

const isDryRun = process.argv.includes("--dry-run");
const isUpdate = process.argv.includes("--update");

if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL =
    process.env.NODE_ENV === "development"
      ? "file:./keystone.db"
      : process.env.DATABASE_DEV || "";
}

if (!process.env.DATABASE_URL) {
  console.error(
    "DATABASE_URL is not set. Set it to the database you want to seed."
  );
  process.exit(1);
}

// EMOTIV EPOC's 14 electrodes, as yq-data's EMOTIV receiver names them when
// Cortex does not report its columns.
const EPOC_CHANNELS = [
  "AF3", "F7", "F3", "FC5", "T7", "P7", "O1",
  "O2", "P8", "T8", "FC6", "F4", "F8", "AF4",
];

// Each block lists its receivers here as `inputs`, `{ id, device, label,
// required, options? }`, for readability; they are stored in the graph, as
// `graph.receivers[id] = { device, label, required, options }` (see
// `graphOf`). `device` is a yq-data receiver type and `options` what it is
// built with, laid under a study's own `inputBindings[id].options` and the
// app's own (a <video> element, EMOTIV's credentials). `graph.outputs` names
// what leaves the graph. A source that only learns its streams on connect
// needs `expects` for its outputs to be known before then; the LSL and
// Arduino blocks have none, and their outputs appear when they connect.
const BLOCKS = [
  {
    title: "Band Power (Muse)",
    slug: "muse-band-power",
    requirementLabel: "Requires a Muse headband",
    inputs: [
      { id: "eeg", device: "muse", label: "Muse headband", required: true },
    ],
    graph: {
      nodes: [
        { id: "eeg", receiver: "eeg", stream: "eeg" },
        { id: "clean", method: "filtering", parameters: { kind: "bandpass", cutoff: [1, 45] } },
        { id: "window", method: "windowing", parameters: { size: 2, hop: 0.5 } },
        { id: "bands", method: "band_power", label: "Band power" },
      ],
      edges: [
        { from: ["eeg"], to: ["clean"] },
        { from: ["clean"], to: ["window"] },
        { from: ["window"], to: ["bands"] },
      ],
      outputs: [{ node: "bands" }],
    },
  },
  {
    title: "EEG Synchrony",
    slug: "eeg-synchrony-muse",
    requirementLabel: "Requires two Muse headbands",
    inputs: [
      { id: "eeg-a", device: "muse", label: "Headset A", required: true },
      { id: "eeg-b", device: "muse", label: "Headset B", required: true },
    ],
    // Correlation (method "connectivity") always emits a single "synchrony"
    // stream off its node regardless of mode, so `stream` is left off here too.
    // In the default "paired" mode it correlates channel i of A with channel i
    // of B, labelling each "<A's channel name> synchrony" — Muse's first 4
    // electrodes, TP9/AF7/AF8/TP10 (muse-js's channelNames, AUX excluded by
    // default).
    graph: {
      nodes: [
        { id: "eeg-a", receiver: "eeg-a", stream: "eeg" },
        { id: "eeg-b", receiver: "eeg-b", stream: "eeg" },
        { id: "win-a", method: "windowing", parameters: { size: 2, hop: 0.5 } },
        { id: "win-b", method: "windowing", parameters: { size: 2, hop: 0.5 } },
        { id: "sync", method: "connectivity", label: "Synchrony", parameters: { mode: "paired" } },
      ],
      edges: [
        { from: ["eeg-a"], to: ["win-a"] },
        { from: ["eeg-b"], to: ["win-b"] },
        { from: ["win-a"], to: ["sync", "a"] },
        { from: ["win-b"], to: ["sync", "b"] },
      ],
      outputs: [{ node: "sync" }],
    },
  },
  {
    title: "EEG Synchrony (Average)",
    slug: "eeg-synchrony-average",
    requirementLabel: "Requires two Muse headbands",
    inputs: [
      { id: "eeg-a", device: "muse", label: "Headset A", required: true },
      { id: "eeg-b", device: "muse", label: "Headset B", required: true },
    ],
    // One channel: |relative alpha A - relative alpha B|, where relative alpha
    // is alpha's share of all bands averaged over electrodes (the original
    // You-Quantified measure). 0 means identical, and it is not scaled to 0-1.
    // Math keeps port a's channel label, and the bridge keys values by that
    // runtime label, so the declared label has to match it exactly.
    graph: {
      nodes: [
        { id: "eeg-a", receiver: "eeg-a", stream: "eeg" },
        { id: "eeg-b", receiver: "eeg-b", stream: "eeg" },
        { id: "clean-a", method: "filtering", parameters: { kind: "bandpass", cutoff: [1, 45] } },
        { id: "clean-b", method: "filtering", parameters: { kind: "bandpass", cutoff: [1, 45] } },
        { id: "win-a", method: "windowing", parameters: { size: 2, hop: 0.5 } },
        { id: "win-b", method: "windowing", parameters: { size: 2, hop: 0.5 } },
        { id: "bands-a", method: "band_power", parameters: { relative: true, scaling: "magnitude", aggregate: "mean" } },
        { id: "bands-b", method: "band_power", parameters: { relative: true, scaling: "magnitude", aggregate: "mean" } },
        { id: "alpha-a", method: "channel_selection", parameters: { labels: ["Alpha"] } },
        { id: "alpha-b", method: "channel_selection", parameters: { labels: ["Alpha"] } },
        { id: "sync", method: "math", label: "Alpha difference", parameters: { operation: "subtract", absolute: true } },
      ],
      edges: [
        { from: ["eeg-a"], to: ["clean-a"] },
        { from: ["clean-a"], to: ["win-a"] },
        { from: ["win-a"], to: ["bands-a"] },
        { from: ["bands-a"], to: ["alpha-a"] },
        { from: ["alpha-a"], to: ["sync", "a"] },
        { from: ["eeg-b"], to: ["clean-b"] },
        { from: ["clean-b"], to: ["win-b"] },
        { from: ["win-b"], to: ["bands-b"] },
        { from: ["bands-b"], to: ["alpha-b"] },
        { from: ["alpha-b"], to: ["sync", "b"] },
      ],
      outputs: [{ node: "sync" }],
    },
  },
  {
    title: "Face Landmarker",
    slug: "face-landmarker",
    requirementLabel: "Requires camera access",
    inputs: [
      {
        id: "camera",
        device: "face_landmark",
        label: "Camera",
        required: true,
        // The landmarks feed the preview's face mesh; only `graph.outputs` is recorded.
        options: { emitLandmarks: true },
      },
    ],
    // FaceLandmarkReceiver emits two streams off the same node by default
    // (emitHeadPose defaults true) — "blendshapes" and "head_pose", named
    // without a face suffix since numFaces defaults to 1.
    graph: {
      nodes: [{ id: "camera", receiver: "camera", label: "Face blendshapes" }],
      edges: [],
      outputs: [{ node: "camera", stream: "blendshapes" }, { node: "camera", stream: "head_pose" }],
    },
  },
  {
    title: "Face Emotion",
    slug: "face-emotion",
    requirementLabel: "Requires camera access",
    inputs: [
      {
        id: "camera",
        device: "face_emotion",
        label: "Camera",
        required: true,
        options: { emitFaceBox: true, emitLandmarks: true },
      },
    ],
    // The receiver is also asked for "face_box" and "landmarks" (the preview
    // overlay's geometry, see receivers.js), so the node emits several streams
    // and the expressions have to be picked out by name.
    graph: {
      nodes: [{ id: "camera", receiver: "camera", label: "Facial expression" }],
      edges: [],
      outputs: [{ node: "camera", stream: "expressions" }],
    },
  },
  {
    title: "Raw EEG (Muse)",
    slug: "muse-raw-eeg",
    requirementLabel: "Requires a Muse headband",
    inputs: [
      { id: "eeg", device: "muse", label: "Muse headband", required: true },
    ],
    graph: {
      nodes: [{ id: "eeg", receiver: "eeg", stream: "eeg" }],
      edges: [],
      outputs: [{ node: "eeg" }],
    },
  },
  {
    title: "Heart Rate (Muse)",
    slug: "muse-heart-rate",
    requirementLabel: "Requires a Muse 2 or Muse S headband",
    inputs: [
      { id: "ppg", device: "muse", label: "Muse headband", required: true },
    ],
    // Selected by label because the infrared channel sits at a different index
    // on Muse 2 and Muse S. HeartRate wants ~10s of signal to be stable.
    graph: {
      nodes: [
        { id: "ppg", receiver: "ppg", stream: "ppg" },
        { id: "pulse", method: "channel_selection", parameters: { labels: ["infrared"] } },
        { id: "window", method: "windowing", parameters: { size: 10, hop: 1 } },
        { id: "heart_rate", method: "heart_rate", label: "Heart rate" },
      ],
      edges: [
        { from: ["ppg"], to: ["pulse"] },
        { from: ["pulse"], to: ["window"] },
        { from: ["window"], to: ["heart_rate"] },
      ],
      outputs: [{ node: "heart_rate" }],
    },
  },
  {
    title: "Band Power (EMOTIV)",
    slug: "emotiv-band-power",
    requirementLabel: "Requires an EMOTIV headset and the EMOTIV Launcher",
    inputs: [
      { id: "eeg", device: "emotiv", label: "EMOTIV headset", required: true },
    ],
    graph: {
      nodes: [
        {
          id: "eeg",
          receiver: "eeg",
          stream: "raw_eeg",
          // EMOTIV names its streams only once Cortex subscribes; these are
          // the 14-channel EPOC layout yq-data falls back to.
          expects: [
            {
              streamID: "EMOTIV:eeg:raw:raw_eeg",
              modality: "eeg",
              name: "raw_eeg",
              samplingRate: 256,
              channelInfo: EPOC_CHANNELS.map((label, index) => ({ index, label })),
            },
          ],
        },
        { id: "window", method: "windowing", parameters: { size: 2, hop: 0.5 } },
        { id: "bands", method: "band_power", label: "Band power" },
      ],
      edges: [
        { from: ["eeg"], to: ["window"] },
        { from: ["window"], to: ["bands"] },
      ],
      outputs: [{ node: "bands" }],
    },
  },
  {
    title: "Raw EEG (EMOTIV)",
    slug: "emotiv-raw-eeg",
    requirementLabel: "Requires an EMOTIV headset and the EMOTIV Launcher",
    inputs: [
      { id: "eeg", device: "emotiv", label: "EMOTIV headset", required: true },
    ],
    graph: {
      nodes: [
        {
          id: "eeg",
          receiver: "eeg",
          stream: "raw_eeg",
          // EMOTIV names its streams only once Cortex subscribes; these are
          // the 14-channel EPOC layout yq-data falls back to.
          expects: [
            {
              streamID: "EMOTIV:eeg:raw:raw_eeg",
              modality: "eeg",
              name: "raw_eeg",
              samplingRate: 256,
              channelInfo: EPOC_CHANNELS.map((label, index) => ({ index, label })),
            },
          ],
        },
      ],
      edges: [],
      outputs: [{ node: "eeg" }],
    },
  },
  {
    title: "Motion (EMOTIV)",
    slug: "emotiv-motion",
    requirementLabel: "Requires an EMOTIV headset and the EMOTIV Launcher",
    inputs: [
      { id: "motion", device: "emotiv", label: "EMOTIV headset", required: true },
    ],
    graph: {
      nodes: [
        {
          id: "motion",
          receiver: "motion",
          stream: "motion_data",
          // Orientation quaternion, accelerometer and magnetometer.
          expects: [
            {
              streamID: "EMOTIV:accelerometer:raw:motion_data",
              modality: "accelerometer",
              name: "motion_data",
              samplingRate: 64,
              channelInfo: [
                "Q0", "Q1", "Q2", "Q3", "ACCX", "ACCY", "ACCZ", "MAGX", "MAGY", "MAGZ",
              ].map((label, index) => ({ index, label })),
            },
          ],
        },
      ],
      edges: [],
      outputs: [{ node: "motion" }],
    },
  },
  {
    title: "Face Synchrony",
    slug: "face-synchrony",
    requirementLabel: "Requires camera access",
    inputs: [
      {
        id: "camera",
        device: "face_landmark",
        label: "Camera",
        required: true,
        // Two people, each on their own blendshape stream (blendshapes_face_1 / _2).
        options: { numFaces: 2, emitLandmarks: true },
      },
    ],
    // Two faces in one frame: the receiver names each one's blendshapes with a
    // face suffix, and math scores each expression's similarity, 1 - |a - b|,
    // from 0 to 1. It keeps the first face's channel labels.
    graph: {
      nodes: [
        { id: "first", receiver: "camera", stream: "blendshapes_face_1" },
        { id: "second", receiver: "camera", stream: "blendshapes_face_2" },
        {
          id: "synchrony",
          method: "math",
          label: "Face synchrony",
          parameters: { operation: "subtract", absolute: true, scale: -1, offset: 1 },
        },
      ],
      edges: [
        { from: ["first"], to: ["synchrony", "a"] },
        { from: ["second"], to: ["synchrony", "b"] },
      ],
      outputs: [{ node: "synchrony" }],
    },
  },
  {
    title: "Pose Detection",
    slug: "pose-detection",
    requirementLabel: "Requires camera access",
    inputs: [
      { id: "camera", device: "pose", label: "Camera", required: true },
    ],
    // PoseReceiver emits a single "landmarks" stream (numPoses defaults to 1):
    // x, y, z per landmark in image-normalized coordinates.
    graph: {
      nodes: [
        {
          id: "pose",
          receiver: "camera",
          label: "Body landmarks",
          // What the receiver will announce (yq-data's pointStreamMetadata), so
          // `describe()` lists the landmarks vector parameters map to before a
          // camera is connected.
          expects: [
            {
              streamID: "pose:video:inferred:landmarks",
              modality: "video",
              channelCount: 99,
              additionalMetadata: {
                pointComponents: ["x", "y", "z"],
                topology: "mediapipe-pose-33",
                coordinateSpace: "image",
              },
            },
          ],
        },
      ],
      edges: [],
      outputs: [{ node: "pose" }],
    },
  },
  {
    title: "Video Heart Rate",
    slug: "video-heart-rate",
    requirementLabel: "Requires camera access",
    inputs: [
      { id: "camera", device: "rppg", label: "Camera", required: true },
    ],
    // rPPG: the mean skin colour (R, G, B) of forehead and cheeks, turned into
    // a pulse waveform by POS, then the same window + beat detection chain a
    // Muse's PPG uses. The first reading takes ~10s, the length of the window.
    graph: {
      nodes: [
        { id: "rgb", receiver: "camera" },
        { id: "pulse", method: "pulse_extraction" },
        { id: "window", method: "windowing", parameters: { size: 10, hop: 1 } },
        { id: "heart_rate", method: "heart_rate", label: "Heart rate" },
      ],
      edges: [
        { from: ["rgb"], to: ["pulse"] },
        { from: ["pulse"], to: ["window"] },
        { from: ["window"], to: ["heart_rate"] },
      ],
      outputs: [{ node: "heart_rate" }],
    },
  },
  {
    title: "Audio Volume",
    slug: "audio-volume",
    requirementLabel: "Requires microphone access",
    inputs: [
      { id: "audio", device: "microphone", label: "Microphone", required: true },
    ],
    // RMS labels each channel "<channel> volume"; a mono mic's channel is "mono".
    graph: {
      nodes: [
        {
          id: "audio",
          receiver: "audio",
          // The rate is the AudioContext's, known only once the mic opens.
          expects: [
            {
              streamID: "Microphone:audio:raw",
              modality: "audio",
              channelInfo: [{ index: 0, label: "mono" }],
            },
          ],
        },
        { id: "volume", method: "rms", label: "Volume", parameters: { decibels: true } },
      ],
      edges: [{ from: ["audio"], to: ["volume"] }],
      outputs: [{ node: "volume" }],
    },
  },
  {
    title: "Voice Emotion",
    slug: "voice-emotion",
    requirementLabel: "Requires microphone access",
    inputs: [
      {
        id: "voice",
        device: "voice_emotion",
        label: "Microphone",
        required: true,
        // Adds the valence/arousal stream the old YQ device had.
        options: { emitAffect: true },
      },
    ],
    // Event-driven: one packet per spoken phrase, nothing while silent. The
    // receiver emits "emotion" (probabilities of N/A/S/H, summing to 1) and,
    // with emitAffect on, "affect" — valence = 3 × H, arousal = 1 − N, so
    // valence is not bounded by 1.
    graph: {
      nodes: [
        {
          id: "voice",
          receiver: "voice",
          // The classes come from the model, which loads on connect.
          expects: [
            {
              streamID: "Voice Emotion:audio:inferred:emotion",
              modality: "audio",
              name: "emotion",
              channelInfo: ["N", "A", "S", "H"].map((label, index) => ({ index, label })),
            },
            {
              streamID: "Voice Emotion:audio:inferred:affect",
              modality: "audio",
              name: "affect",
              channelInfo: [
                { index: 0, label: "valence" },
                { index: 1, label: "arousal" },
              ],
            },
          ],
        },
      ],
      edges: [],
      outputs: [{ node: "voice", stream: "emotion" }, { node: "voice", stream: "affect" }],
    },
  },
  {
    title: "LSL Streams",
    slug: "lsl-streams",
    requirementLabel: "Requires an LSL relay on the participant's computer",
    // Whatever the lab's relay carries, one stream per LSL outlet. The relay's
    // address is set per study, in the data source's settings.
    inputs: [{ id: "lsl", device: "lsl", label: "LSL relay", required: true }],
    graph: {
      nodes: [{ id: "lsl", receiver: "lsl", label: "LSL streams" }],
      edges: [],
      outputs: [{ node: "lsl" }],
    },
  },
  {
    title: "Arduino",
    slug: "arduino",
    requirementLabel: "Requires a board running the yq-arduino library",
    // The board announces its own streams. Serial by default; a study can
    // switch the link to Bluetooth in the data source's settings.
    inputs: [
      { id: "board", device: "arduino", label: "Arduino", required: true, options: { link: "serial" } },
    ],
    graph: {
      nodes: [{ id: "board", receiver: "board", label: "Board" }],
      edges: [],
      outputs: [{ node: "board" }],
    },
  },
];

// The block as stored: its receivers moved into the graph.
function graphOf(block) {
  return {
    ...block.graph,
    receivers: Object.fromEntries(block.inputs.map(({ id, ...input }) => [id, input])),
  };
}

async function main() {
  const prisma = new PrismaClient();
  const isSqlite = process.env.DATABASE_URL.startsWith("file:");
  const toJson = (value) => (isSqlite ? JSON.stringify(value) : value);

  let created = 0;
  let updated = 0;
  let skipped = 0;

  try {
    for (const block of BLOCKS) {
      const existing = await prisma.dataSourceBlock.findUnique({
        where: { slug: block.slug },
        select: { id: true },
      });
      const data = {
        title: block.title,
        requirementLabel: block.requirementLabel,
        // No longer read; emptied so an updated row carries one description.
        inputs: toJson([]),
        outputs: toJson([]),
        graph: toJson(graphOf(block)),
      };

      if (existing && isUpdate) {
        if (!isDryRun) {
          await prisma.dataSourceBlock.update({ where: { id: existing.id }, data });
        }
        console.log(`${isDryRun ? "Would update" : "Updated"} "${block.title}" (${block.slug}).`);
        updated += 1;
        continue;
      }
      if (existing) {
        console.log(`Skipped "${block.title}" — slug "${block.slug}" already exists.`);
        skipped += 1;
        continue;
      }

      if (isDryRun) {
        console.log(`Would create "${block.title}" (${block.slug}).`);
        created += 1;
        continue;
      }

      await prisma.dataSourceBlock.create({
        data: { ...data, slug: block.slug, isOfficial: true, published: true },
      });
      console.log(`Created "${block.title}" (${block.slug}).`);
      created += 1;
    }
  } finally {
    await prisma.$disconnect();
  }

  console.log(
    [
      isDryRun ? "\nDry run, nothing was written." : "\nSeed finished.",
      `created: ${created}`,
      `updated: ${updated}`,
      `skipped (already existed): ${skipped}`,
    ].join("\n  ")
  );
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}

module.exports = { BLOCKS, graphOf };
