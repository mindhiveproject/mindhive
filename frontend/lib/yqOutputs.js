import { useEffect, useState } from "react";

// A block is its yq-data graph. The graph names its receivers
// (`graph.receivers`: `{ [inputId]: { device, label, required, options } }`)
// and what leaves it (`graph.outputs`), so yq-data's `Pipeline.describe()`
// says what each output carries, before any device connects and after one
// announces more. That description is the only one: nothing is stored or
// hand-written alongside the graph.
//
// An output is `{ node, stream?, modality, valueType, samplingRate?, channels }`.
// It is matched to packets by node and stream name rather than by stream ID,
// because a stream ID starts with the connected device's own runtime ID
// ("Muse-1A2B:eeg:raw"), which nobody can know before it connects.

// Blocks stored before their receivers moved into the graph list them as
// `block.inputs`; this reads either.
export function blockInputs(block) {
  const receivers = block?.graph?.receivers;
  if (receivers) return Object.entries(receivers).map(([id, receiver]) => ({ id, ...receiver }));
  return block?.inputs || [];
}

// The block's graph with its receivers in it, whichever way it was stored.
export function blockGraph(block) {
  const graph = block?.graph || { nodes: [], edges: [] };
  if (graph.receivers || !block?.inputs?.length) return graph;
  return {
    ...graph,
    receivers: Object.fromEntries(block.inputs.map(({ id, ...input }) => [id, input])),
  };
}

export function outputKey(output) {
  const stream = output.stream || output.streamID;
  return stream ? `${output.node}/${stream}` : output.node;
}

export function channelKey(output, channelIndex) {
  return `${outputKey(output)}::${channelIndex}`;
}

// `nodeId` comes from the key of `pipeline.outputs`; a packet carries
// its stream name in `metadata.name`.
export function findOutput(outputs, nodeId, packet) {
  return (outputs || []).find((output) => {
    if (output.node !== nodeId) return false;
    if (output.streamID) return output.streamID === packet.metadata?.streamID;
    return !output.stream || output.stream === packet.metadata?.name;
  });
}

// A stream ID is `deviceID:modality:stage[:name]`.
function modalityOf(streamID) {
  return streamID?.split(":")[1];
}

// `pipeline.describe()` as outputs. An output not known yet (a relay that has
// not announced) is left out until it is. The stream name is part of an
// output's key only where `graph.outputs` names it, or where one node carries
// several streams: the keys studies and visuals have saved channel choices
// and mappings under.
export function outputsFrom(graph, description) {
  const known = (description || []).filter((entry) => entry.channels?.length > 0);
  const perNode = new Map();
  known.forEach((entry) => perNode.set(entry.nodeId, (perNode.get(entry.nodeId) || 0) + 1));

  return known.map((entry) => {
    const named = (graph?.outputs || []).find(
      (o) => o.node === entry.nodeId && o.stream && o.stream === entry.stream
    );
    const shared = perNode.get(entry.nodeId) > 1;
    const stream = named?.stream || (shared ? entry.stream : undefined);
    return {
      node: entry.nodeId,
      ...(stream ? { stream } : {}),
      ...(shared && !stream ? { streamID: entry.streamID } : {}),
      modality: modalityOf(entry.streamID),
      valueType: "numeric",
      ...(entry.samplingRate ? { samplingRate: entry.samplingRate } : {}),
      channels: entry.channels.map((channel, index) => ({
        index: channel.index ?? index,
        label: channel.label ?? `Channel ${index + 1}`,
        ...(channel.unit ? { unit: channel.unit } : {}),
      })),
    };
  });
}

// What a block outputs with nothing connected, worked out once per graph.
// yq-data is imported dynamically, so the first read of a block comes back
// empty; `useDescribedBlocks` fills this in and re-renders.
const described = new Map(); // cache key -> outputs
const cacheKey = (block) =>
  `${block.id}:${JSON.stringify(block.graph)}:${JSON.stringify(block.inputs || [])}`;

export function blockOutputs(block) {
  return (block && described.get(cacheKey(block))) || [];
}

async function describeBlock(block) {
  const { Pipeline } = await import("@mindhive_science/yq-data");
  const graph = blockGraph(block);
  try {
    const pipeline = new Pipeline(graph);
    const outputs = outputsFrom(graph, pipeline.describe());
    pipeline.destroy();
    return outputs;
  } catch (error) {
    console.warn(`Cannot describe data source block "${block.slug || block.id}":`, error);
    return [];
  }
}

// Describes every block in `blocks` not described yet, and re-renders the
// calling component once they are; read them with `blockOutputs(block)`.
// Call it where blocks enter a screen, so everything under it can read
// outputs synchronously.
export function useDescribedBlocks(blocks) {
  const [, setVersion] = useState(0);
  const missing = (blocks || []).filter((block) => block && !described.has(cacheKey(block)));
  const signature = missing.map(cacheKey).join("|");

  useEffect(() => {
    if (!missing.length) return undefined;
    let cancelled = false;
    Promise.all(
      missing.map(async (block) => described.set(cacheKey(block), await describeBlock(block)))
    ).then(() => {
      if (!cancelled) setVersion((v) => v + 1);
    });
    return () => {
      cancelled = true;
    };
    // `signature` stands for `missing`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);
}
