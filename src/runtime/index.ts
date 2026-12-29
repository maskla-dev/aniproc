import type { AniprocEngine, EngineOptions, ProgramAst } from "../types.js";
import { createRuntimeEngine } from "./engine.js";

export function createEngine(
  ast: ProgramAst,
  options: EngineOptions = {},
): AniprocEngine {
  return createRuntimeEngine(ast, options);
}
