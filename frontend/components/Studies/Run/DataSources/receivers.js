// Maps a DataSourceBlock input's declared `device` type to a live yq-data
// receiver instance. yq-data is browser-only (Web Bluetooth, AudioWorklet,
// getUserMedia), so it is always imported dynamically from here.

// Receiver types that read pixels off a shared <video> element rather than
// owning a connection of their own — useSourceRuntime mounts a hidden video
// element for these before calling createReceiver.
const CAMERA_RECEIVER_TYPES = new Set([
  "video",
  "face_landmark",
  "face_emotion",
  "pose",
  "rppg",
]);

export function needsVideoElement(receiverType) {
  return CAMERA_RECEIVER_TYPES.has(receiverType);
}

// yq-data's vision receivers (FaceLandmarkReceiver, FaceEmotionReceiver, ...)
// read frames off a <video> element but never open the camera themselves —
// that's VideoReceiver's job (see yq-data's "one camera, several analyses").
// This opens one per vision input rather than sharing a single camera across
// a block's inputs, at the cost of one extra getUserMedia prompt when a block
// declares more than one vision input on the same camera.
async function openCamera(yq, videoElement, deviceId) {
  const camera = yq.createReceiver("video", { videoElement, ...(deviceId ? { deviceId } : {}) });
  await camera.connect();
  await camera.startStream();
  return camera;
}

// What yq-data's FaceOverlay draws on the preview for a camera-backed input.
// The geometry it reads is only emitted when the input's options ask for it
// (`emitLandmarks`, `emitFaceBox`), so a receiver with no entry draws nothing.
const OVERLAY_LAYERS = {
  face_landmark: { box: false, landmarks: false, connections: "mesh" },
  face_emotion: { box: true, label: true, landmarks: false, connections: "contours" },
  // The joints as points, joined by MediaPipe's skeleton.
  pose: { box: false, label: false, landmarks: true, connections: "contours" },
};

export function overlayLayers(input) {
  // Two meshes on one preview are unreadable; their contours are not.
  if (input?.device === "face_landmark" && input.options?.numFaces > 1) {
    return { box: false, landmarks: false, connections: "contours" };
  }
  return OVERLAY_LAYERS[input?.device] || null;
}

// Cortex client credentials identify the MindHive app to EMOTIV, not the
// individual researcher or participant — one app-level registration covers
// every headset paired to it, so these are read from env rather than stored
// per data source.
function emotivCredentials() {
  const clientId = process.env.NEXT_PUBLIC_EMOTIV_CLIENT_ID;
  const clientSecret = process.env.NEXT_PUBLIC_EMOTIV_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error(
      "EMOTIV is not configured: set NEXT_PUBLIC_EMOTIV_CLIENT_ID and NEXT_PUBLIC_EMOTIV_CLIENT_SECRET."
    );
  }
  return { clientId, clientSecret };
}

// A block input is `{ id, device, label, required, options? }`: `device` is a
// yq-data receiver type and `options` its stored options, e.g.
// `{ device: "face_landmark", options: { numFaces: 2, emitLandmarks: true } }`.
// `binding` is this study's or visual's saved choice for the input
// (`inputBindings[input.id]`), whose `options` — a relay address, an Arduino
// link — are laid over the block's. What only the app can supply comes last:
// the <video> element and EMOTIV's app credentials, never stored in a block.
//
// `deviceId` picks a specific camera for the camera-backed receivers; without
// one the browser's default is used.
//
// Returns { receiver, camera }. `receiver` is what the caller connects,
// starts and attaches to the pipeline; `camera` is only set for vision
// receivers that needed a VideoReceiver opened underneath them first — the
// caller keeps it only to disconnect it later, it never joins the pipeline.
export async function createReceiver(input, binding, { videoElement, deviceId } = {}) {
  const yq = await import("@mindhive_science/yq-data");
  const type = input.device;
  const options = { ...(input.options || {}), ...(binding?.options || {}) };
  if (type === "emotiv") {
    return { receiver: yq.createReceiver("emotiv", { ...options, ...emotivCredentials() }) };
  }
  if (!needsVideoElement(type)) {
    return { receiver: yq.createReceiver(type, options) };
  }
  if (!videoElement) {
    throw new Error("A camera input needs a video element to connect to.");
  }
  if (type === "video") {
    return {
      receiver: yq.createReceiver("video", {
        ...options,
        videoElement,
        ...(deviceId ? { deviceId } : {}),
      }),
    };
  }
  const camera = await openCamera(yq, videoElement, deviceId);
  return { receiver: yq.createReceiver(type, { ...options, videoElement }), camera };
}

// Every receiver connects with no arguments; EMOTIV subscribes to raw EEG and
// motion by default, and band power is derived by the graph, as for Muse.
export async function connectReceiver(receiverType, receiver) {
  await receiver.connect();
  await receiver.startStream?.();
}

// The camera track a camera-backed input is reading: held by the receiver
// itself for "video", by the VideoReceiver under it for the vision receivers.
function cameraTrack(receiver, camera) {
  return (camera?.videoStream ?? receiver?.videoStream)?.getVideoTracks?.()[0];
}

// A friendly device label for the connected-state subtitle ("Muse F1DH",
// "MacBook Pro Camera"), read off whatever the receiver ended up connected to.
export function describeReceiver(receiver, receiverType, camera) {
  if (needsVideoElement(receiverType)) {
    return cameraTrack(receiver, camera)?.label || "Camera";
  }
  if (!receiver?.deviceName) return null;
  return receiver?.deviceID
    ? `${receiver.deviceName} ${receiver.deviceID}`
    : receiver.deviceName;
}

// The cameras the browser offers and which one this input is on, for the
// preview's picker. Labels are only filled in once camera permission has been
// granted, which connecting has just done.
export async function cameraChoices(receiver, camera) {
  const devices = await navigator.mediaDevices.enumerateDevices();
  return {
    cameraId: cameraTrack(receiver, camera)?.getSettings?.().deviceId,
    cameras: devices
      .filter((device) => device.kind === "videoinput")
      .map((device) => ({ id: device.deviceId, label: device.label || "Camera" })),
  };
}
