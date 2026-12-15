import { pickGames } from "@gmvjs/core/plugin";
import { source1Engine } from "../index.js";
const engine = pickGames(source1Engine, "source");
const preset = engine.games[0];
const hl2 = { engine, preset };
export {
  hl2 as default,
  engine,
  preset
};
//# sourceMappingURL=hl2.js.map
