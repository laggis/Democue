import { pickGames } from "@gmvjs/core/plugin";
import { source1Engine } from "../index.js";
const engine = pickGames(source1Engine, "vtmb");
const preset = engine.games[0];
const vtmb = { engine, preset };
export {
  vtmb as default,
  engine,
  preset
};
//# sourceMappingURL=vtmb.js.map
