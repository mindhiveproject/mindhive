import test from "node:test";
import assert from "node:assert/strict";
import { blockGraph, blockInputs, channelKey, findOutput, outputsFrom } from "./yqOutputs.js";

const graph = { nodes: [], edges: [], outputs: [{ node: "bands" }] };

test("an output is keyed by node alone unless the graph names its stream", () => {
  const [bands] = outputsFrom(graph, [
    { nodeId: "bands", stream: "band_power", streamID: "Muse-1:eeg:processed", channels: [{ index: 0, label: "Alpha" }] },
  ]);
  assert.equal(channelKey(bands, 0), "bands::0");
  assert.equal(bands.modality, "eeg");

  const named = { ...graph, outputs: [{ node: "camera", stream: "blendshapes" }] };
  const [face] = outputsFrom(named, [
    { nodeId: "camera", stream: "blendshapes", streamID: "face:face:raw:blendshapes", channels: [{ index: 0, label: "smile" }] },
  ]);
  assert.equal(channelKey(face, 0), "camera/blendshapes::0");
});

test("leaves out what is not known yet, and tells apart streams sharing a node", () => {
  const live = outputsFrom(graph, [
    { nodeId: "relay", streamID: "psychopy-1:eeg:raw", samplingRate: 500, channels: [{ index: 0, label: "Cz" }] },
    { nodeId: "relay", streamID: "shimmer:ppg:raw", channels: [{ index: 0, label: "PPG" }] },
    { nodeId: "board", channels: [], reason: "not announced yet" },
  ]);
  assert.equal(live.length, 2);
  assert.notEqual(channelKey(live[0], 0), channelKey(live[1], 0));

  const ppg = { metadata: { streamID: "shimmer:ppg:raw" } };
  assert.equal(findOutput(live, "relay", ppg), live[1]);
});

test("reads receivers from the graph, or from a block stored before they moved there", () => {
  const input = { id: "eeg", device: "muse", label: "Muse", required: true };
  const old = { graph, inputs: [input] };
  assert.deepEqual(blockGraph(old).receivers, { eeg: { device: "muse", label: "Muse", required: true } });
  assert.deepEqual(blockInputs(old), [input]);

  const current = { graph: blockGraph(old), inputs: [] };
  assert.deepEqual(blockInputs(current), [input]);
  assert.equal(blockGraph(current), current.graph);
});
