// Webpack loader for face-api's browser build (see next.config.js).
//
// The SWC minifier in Next 13.1.1 treats two counters in face-api's bundled
// TensorFlow as constants and writes `0++`, a syntax error that stops the whole
// chunk from loading. Declaring them by destructuring keeps them as variables.
// Remove this once a Next upgrade minifies face-api correctly.
const MISCOMPILED = "let t=0,n=0;function a(s)";
const SAFE = "let[t,n]=[0,0];function a(s)";

module.exports = function faceApiSwcFixLoader(source) {
  // Fail the build rather than silently ship the broken chunk again.
  if (!source.includes(MISCOMPILED)) {
    this.emitError(
      new Error(
        "faceApiSwcFixLoader: face-api has changed, so this fix no longer applies. Check that Face Emotion loads in a production build, then update or remove the loader."
      )
    );
  }
  return source.replace(MISCOMPILED, SAFE);
};
