import { stripExt, toArrayBuffer, baseName } from "../binary.js";
const TEXTURE_RE = /\.(dds|tga|png|jpe?g|pcx|bmp|webp|paa|pac|pct|tex|xbt)$/;
function createArchive(spec) {
  const index = /* @__PURE__ */ new Map(), byKey = /* @__PURE__ */ new Map(), files = /* @__PURE__ */ new Map();
  for (const e of spec.entries) {
    index.set(e.path, e);
    if (TEXTURE_RE.test(e.path)) {
      for (const k of spec.textureKeys ? spec.textureKeys(e) : [stripExt(e.path)]) if (!spec.keepFirstTextureKey || !byKey.has(k)) byKey.set(k, e);
    }
  }
  const arch = {
    name: spec.name,
    kind: spec.kind,
    version: spec.version,
    entries: spec.entries,
    index,
    byKey,
    byBase: spec.byBase,
    lookup: (p) => spec.lookup ? spec.lookup(p) : index.get(p) ?? null,
    read: (e) => spec.read(e),
    blobOf: spec.blobOf ? (e) => spec.blobOf(e) : void 0,
    findTexture: spec.findTexture ? (p) => spec.findTexture(p) : void 0,
    fileOf(e) {
      let f = files.get(e);
      if (!f) {
        f = {
          name: spec.displayName ? spec.displayName(e) : baseName(e.path),
          path: e.path,
          archive: arch,
          arrayBuffer: spec.fileBytes ? () => spec.fileBytes(e) : async () => toArrayBuffer(await spec.read(e))
        };
        files.set(e, f);
      }
      return f;
    }
  };
  return arch;
}
const readRange = async (file, start, end) => new Uint8Array(await file.slice(start, end).arrayBuffer());
export {
  TEXTURE_RE,
  createArchive,
  readRange
};
//# sourceMappingURL=common.js.map
