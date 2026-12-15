import { MotionOnlyError } from "./types.js";
import { defineEngine, pickGames } from "./plugin.js";
import { engineTitle, exporterText, getLocale, presetText, setLocale, tr } from "./i18n.js";
import { Registry } from "./registry.js";
import { ViewerSession, errMsg, loadSameDirMotions } from "./session.js";
import { analyzeNormalMap, computeTangents, normalCandidates } from "./normals.js";
import { composeSurface, surfaceCandidates, surfaceMaps } from "./surface.js";
import { TextureLibrary } from "./textures.js";
import { buildDiagnostics, hexDump } from "./diagnostics.js";
import { NodeSkeleton } from "./skeleton.js";
import { applyPlacement, instanceAt, pickRay, rotatePlacement, sceneLeaves, sceneTree, translatePlacement, visibleIndices } from "./scene.js";
import { coreEngine } from "./builtin.js";
import { TEXTURE_RE, createArchive, readRange } from "./archives/common.js";
import { openFolder } from "./archives/folder.js";
import { openZip } from "./archives/zip.js";
import { findXisoBase, openXiso } from "./archives/xiso.js";
import { CdFile, cdFile, detectCdLayout, isRawCdImage, openCdImage } from "./archives/cdimage.js";
import { inflateRaw, inflateZlib } from "./codecs/zlib.js";
import { decodeDDS, decodeDXT } from "./images/dds.js";
import { decodeBC45 } from "./images/bc45.js";
import { decodeBC7 } from "./images/bc7.js";
import { encodeDdsRgba } from "./writers/dds.js";
import { crc32, writeZip } from "./writers/zip.js";
import { decodeTGA } from "./images/tga.js";
import { decodePCX } from "./images/pcx.js";
import * as math from "./math.js";
import * as geometry from "./geometry.js";
import * as binary from "./binary.js";
function createRegistry(engines = []) {
  return new Registry([coreEngine, ...engines.filter((e) => e.id !== "core")]);
}
export {
  CdFile,
  MotionOnlyError,
  NodeSkeleton,
  Registry,
  TEXTURE_RE,
  TextureLibrary,
  ViewerSession,
  analyzeNormalMap,
  applyPlacement,
  binary,
  buildDiagnostics,
  cdFile,
  composeSurface,
  computeTangents,
  coreEngine,
  crc32,
  createArchive,
  createRegistry,
  decodeBC45,
  decodeBC7,
  decodeDDS,
  decodeDXT,
  decodePCX,
  decodeTGA,
  defineEngine,
  detectCdLayout,
  encodeDdsRgba,
  engineTitle,
  errMsg,
  exporterText,
  findXisoBase,
  geometry,
  getLocale,
  hexDump,
  inflateRaw,
  inflateZlib,
  instanceAt,
  isRawCdImage,
  loadSameDirMotions,
  math,
  normalCandidates,
  openCdImage,
  openFolder,
  openXiso,
  openZip,
  pickGames,
  pickRay,
  presetText,
  readRange,
  rotatePlacement,
  sceneLeaves,
  sceneTree,
  setLocale,
  surfaceCandidates,
  surfaceMaps,
  tr,
  translatePlacement,
  visibleIndices,
  writeZip
};
//# sourceMappingURL=index.js.map
