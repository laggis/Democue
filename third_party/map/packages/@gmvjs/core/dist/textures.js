import { stripExt, normPath, decodeText } from "./binary.js";
class TextureLibrary {
  constructor(decoder, archives) {
    this.decoder = decoder;
    this.archives = archives;
  }
  decoder;
  archives;
  loose = [];
  dict = /* @__PURE__ */ new Map();
  cache = /* @__PURE__ */ new WeakMap();
  memoMap = /* @__PURE__ */ new Map();
  /** Separate texture files (keys: path without extension and file name). */
  addFiles(files) {
    for (const f of files) {
      const key = stripExt(normPath(f.webkitRelativePath || f.name));
      this.loose.push({ file: f, key, base: key.split("/").pop() });
    }
  }
  /** Texture from a dictionary (TXD) by name without extension. */
  addDecoded(name, image, origin = "dict") {
    this.dict.set(name.toLowerCase(), { name: `${name}.${origin}`, decoded: image, arrayBuffer: async () => new ArrayBuffer(0) });
  }
  get looseCount() {
    return this.loose.length;
  }
  /**
   * Key variants for a name from a model: the normalized path without extension and its "tails".
   * "P:/Doom/base/textures/x/y.tga" (an artist's absolute path) -> …, "base/textures/x/y", "textures/x/y", "x/y".
   */
  static candidates(name) {
    const n = stripExt(normPath(name)).replace(/^[a-z]:\//, "").replace(/^(\.\/)+/, "").replace(/^\/+/, "");
    const parts = n.split("/"), out = [];
    for (let i = 0; i < parts.length; i++) {
      const k = parts.slice(i).join("/");
      if (i > 0 && parts[i - 1] === "data") {
        out.unshift(k);
        continue;
      }
      out.push(k);
    }
    return [...new Set(out)];
  }
  /** Find a texture by a name/path from the model: dictionaries -> archives -> separate files; then by path "tails". */
  find(name) {
    if (!name) return null;
    const cands = TextureLibrary.candidates(name), full = cands.includes(stripExt(normPath(name))) ? stripExt(normPath(name)) : cands[0];
    const base = full.split("/").pop();
    const d = this.dict.get(base);
    if (d) return d;
    for (const n of cands) {
      for (const a of this.archives) {
        const e = a.byKey.get(n) ?? a.byKey.get("textures/" + n) ?? a.byKey.get("models/" + n);
        if (e) return a.fileOf(e);
      }
      if (n.includes("/") || n === base) {
        const t2 = this.loose.find((x) => x.key === n) ?? this.loose.find((x) => x.key.endsWith("/" + n));
        if (t2) return t2.file;
      }
    }
    const t = this.loose.find((x) => x.base === base);
    if (t) return t.file;
    for (const a of this.archives) {
      const e = a.findTexture?.(name);
      if (e) return a.fileOf(e);
    }
    const hit = this.baseIndex().get(base);
    return hit ? hit[0].fileOf(hit[1]) : null;
  }
  /** File name without extension -> archive entry (first seen), for finding textures without a path. */
  baseIndex() {
    const key = "\0baseIndex:" + this.archives.length;
    let m = this.memoMap.get(key);
    if (!m) {
      m = /* @__PURE__ */ new Map();
      for (const a of this.archives)
        for (const [k, e] of a.byKey) {
          const b = k.slice(k.lastIndexOf("/") + 1);
          if (!m.has(b)) m.set(b, [a, e]);
        }
      this.memoMap.set(key, m);
    }
    return m;
  }
  /** Find a file by path in all archives (falling back to no materials/ prefix). */
  findEntry(path) {
    for (const p of [path, path.replace(/^materials\//, "")])
      for (const a of this.archives) {
        const e = a.lookup(p);
        if (e) return [a, e];
      }
    return null;
  }
  /** Find a file by name (without folder) in the "Game folder" indexes. */
  findByBase(base) {
    for (const a of this.archives) {
      const e = a.byBase?.get(base);
      if (e) return [a, e];
    }
    return null;
  }
  async readText(hit) {
    return decodeText(await hit[0].read(hit[1]));
  }
  /** Cache of derived data (parsed materials and the like), cleared when archives change. */
  async memo(key, make) {
    if (this.memoMap.has(key)) return this.memoMap.get(key);
    const v = await make();
    this.memoMap.set(key, v);
    return v;
  }
  invalidate() {
    this.memoMap = /* @__PURE__ */ new Map();
  }
  async decode(src) {
    if (src.decoded) return src.decoded;
    let img = this.cache.get(src);
    if (!img) {
      img = await this.decoder.decodeImage(src);
      this.cache.set(src, img);
    }
    return img;
  }
}
export {
  TextureLibrary
};
//# sourceMappingURL=textures.js.map
