import type {
  AniprocEngine,
  EngineOptions,
  EngineState,
  ProgramAst,
  SceneSnapshot,
} from "../types.js";

export function createEngine(
  _ast: ProgramAst,
  _options: EngineOptions = {},
): AniprocEngine {
  let state: EngineState = "idle";
  let elapsedMs = 0;

  return {
    play() {
      state = "playing";
    },
    pause() {
      if (state === "playing") state = "paused";
    },
    stop() {
      state = "idle";
      elapsedMs = 0;
    },
    tick(dtMs: number): SceneSnapshot {
      if (state === "playing" && dtMs > 0) {
        elapsedMs += dtMs;
      }
      return {
        viewport: { width: 640, height: 360 },
        elapsedMs,
        state,
        nodes: [],
        error: null,
      };
    },
    getState() {
      return state;
    },
  };
}
