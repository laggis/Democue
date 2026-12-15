import { stripExt } from "../binary.js";
import { createArchive, TEXTURE_RE } from "./common.js";
const relPath = (f) => (f.webkitRelativePath || f.name).replace(/\\/g, "/");
class FolderIndex {
  entries = [];
  full = /* @__PURE__ */ new Map();
  byBase = /* @__PURE__ */ new Map();
  bySuffix = /* @__PURE__ */ new Map();
  root = "";
  add(f) {
    const rel = relPath(f), path = rel.toLowerCase();
    if (!this.root && rel.includes("/")) this.root = rel.split("/")[0];
    const e = { path, size: f.size, src: f };
    this.entries.push(e);
    if (!this.full.has(path)) this.full.set(path, e);
    const sp = path.split("/"), base = sp[sp.length - 1];
    if (!this.byBase.has(base)) this.byBase.set(base, e);
    for (let i = 0; i < sp.length; i++) {
      const k = sp.slice(i).join("/");
      if (!this.bySuffix.has(k)) this.bySuffix.set(k, e);
    }
  }
  archive() {
    const { full, bySuffix } = this;
    return createArchive({
      name: this.root || "папка",
      kind: "folder",
      version: 0,
      entries: this.entries,
      byBase: this.byBase,
      lookup: (p) => full.get(p) ?? bySuffix.get(p) ?? null,
      read: async (e) => new Uint8Array(await e.src.arrayBuffer()),
      fileBytes: (e) => e.src.arrayBuffer(),
      blobOf: (e) => e.src,
      displayName: (e) => e.src.name,
      keepFirstTextureKey: true,
      // keys for every path suffix: a/b/c, b/c, c — not tied to the folder root
      textureKeys: (e) => {
        const parts = stripExt(e.path).split("/");
        return TEXTURE_RE.test(e.path) ? parts.map((_, i) => parts.slice(i).join("/")) : [];
      }
    });
  }
}
function openFolder(files) {
  const ix = new FolderIndex();
  for (const f of files) ix.add(f);
  return ix.archive();
}
async function openFolderAsync(files, onProgress, chunk = 5e3) {
  const ix = new FolderIndex();
  for (let i = 0; i < files.length; i += chunk) {
    onProgress?.(i, files.length);
    await new Promise((r) => setTimeout(r, 0));
    for (let k = i; k < Math.min(files.length, i + chunk); k++) ix.add(files[k]);
  }
  onProgress?.(files.length, files.length);
  await new Promise((r) => setTimeout(r, 0));
  return ix.archive();
}
export {
  openFolder,
  openFolderAsync
};
//# sourceMappingURL=folder.js.map
