import { pickGames } from "@gmvjs/core/plugin";
import { source1Engine } from "@gmvjs/source1";
import { source2Engine } from "../index.js";
const engine = pickGames(source2Engine, "cs2");
const preset = engine.games[0];
const engines = [pickGames(source1Engine), engine];
const cs2 = { engine, preset, engines };
export {
  cs2 as default,
  engine,
  engines,
  preset
};
//# sourceMappingURL=cs2.js.map
