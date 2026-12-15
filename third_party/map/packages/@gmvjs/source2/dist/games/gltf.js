import { pickGames } from "@gmvjs/core/plugin";
import { source2Engine } from "../index.js";
const engine = pickGames(source2Engine, "source2");
const preset = engine.games[0];
const gltf = { engine, preset };
export {
  gltf as default,
  engine,
  preset
};
//# sourceMappingURL=gltf.js.map
