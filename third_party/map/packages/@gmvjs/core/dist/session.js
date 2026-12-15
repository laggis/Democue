import { tr } from "./i18n.js";
import { extOf, baseName, toArrayBuffer } from "./binary.js";
import { normalCandidates, analyzeNormalMap } from "./normals.js";
import { surfaceCandidates, surfaceMaps, composeSurface } from "./surface.js";
import { openFolderAsync, openFolder } from "./archives/folder.js";
import { TextureLibrary } from "./textures.js";
import { MotionOnlyError } from "./types.js";
const MAX_SAME_DIR_MOTIONS = 80;
class ViewerSession {
  constructor(registry, presetId) {
    this.registry = registry;
    if (!registry.games.length) throw new Error("gmv: в реестре нет ни одного пресета");
    this.preset = presetId && registry.game(presetId) || registry.games[0];
    this.textures = new TextureLibrary(registry, this.archives);
  }
  registry;
  archives = [];
  /** Archive companion files selected earlier (XR_3DA.exe = SoC archive key, .dir for IMG): passed to archives when they are opened. */
  companions = [];
  textures;
  preset;
  model = null;
  format = null;
  main = null;
  motions = [];
  /** Last failed load (for the "Copy diagnostics" button). */
  lastFailure = null;
  overrides = /* @__PURE__ */ new Map();
  /** Engine maps (resolveMaps) by mesh texture name. */
  mapsCache = /* @__PURE__ */ new Map();
  engineMaps(mesh) {
    const fmt = this.format, model = this.model;
    if (!fmt?.resolveMaps || !model) return Promise.resolve(null);
    const key = `${mesh.texture}|${mesh.shader ?? ""}`;
    let p = this.mapsCache.get(key);
    if (!p) {
      p = fmt.resolveMaps(mesh, model, this.textures).catch((e) => {
        console.warn(e);
        return null;
      });
      this.mapsCache.set(key, p);
    }
    return p;
  }
  listeners = /* @__PURE__ */ new Map();
  // ---------- events ----------
  on(type, fn) {
    let set = this.listeners.get(type);
    if (!set) this.listeners.set(type, set = /* @__PURE__ */ new Set());
    set.add(fn);
    return () => set.delete(fn);
  }
  emit(type, payload) {
    for (const fn of this.listeners.get(type) ?? []) fn(payload);
  }
  status(text, error = false) {
    this.emit("status", { text, error });
  }
  /** Report progress of a long operation (for the progress bar); without arguments the operation is finished. */
  progress(text, done, total) {
    this.emit("progress", text === void 0 ? null : { text, done, total });
  }
  /** Let the browser repaint the progress bar before a heavy synchronous step. */
  yieldUI() {
    return new Promise((r) => setTimeout(r, 0));
  }
  // ---------- preset ----------
  setPreset(id) {
    const p = this.registry.game(id) ?? this.registry.games[0];
    this.preset = p;
    this.emit("preset", p);
    return p;
  }
  get modelExtensions() {
    return this.registry.presetExtensions(this.preset);
  }
  get motionExtensions() {
    const m = this.registry.presetMotionExtensions(this.preset);
    return this.preset.ui?.motionAny ? [.../* @__PURE__ */ new Set([...m, ...this.modelExtensions])] : m;
  }
  // ---------- receiving files ----------
  /** Sort a set of files into archives, texture dictionaries, images, animations and the model. */
  async addFiles(input) {
    const files = Array.from(input), reg = this.registry;
    const motionExts = this.registry.motionOnlyExtensions;
    const arc = files.filter((f) => reg.isArchive(f.name));
    const dict = files.filter((f) => !reg.isArchive(f.name) && reg.dictionaryFor(f.name));
    const img = files.filter((f) => !reg.isArchive(f.name) && reg.isImage(f.name));
    const mot = files.filter((f) => motionExts.includes(extOf(f.name)));
    const rest = files.filter((f) => !arc.includes(f) && !dict.includes(f) && !img.includes(f) && !mot.includes(f));
    if (arc.length) await this.addArchives(arc);
    for (const f of dict) await this.addTextureDictionary(f);
    if (img.length) this.addTextures(img);
    if (rest.length) await this.loadModel(rest);
    for (const f of mot) await this.loadMotions(f);
  }
  /**
   * Open archives. A file that cannot be read (not an archive, for example the encrypted F.E.A.R. Online a3.Arch01, or damaged)
   * is skipped and the rest are opened;
   * the status line tells how many were opened and what was skipped.
   */
  async addArchives(files) {
    const skipped = [];
    let opened = 0;
    const isCompanion = (f) => this.registry.archives.some((a) => a.companionExtensions?.includes(extOf(f.name)) || a.companionNames?.test(baseName(f.name)));
    for (const f of files) if (isCompanion(f) && !this.companions.some((c) => c.name === f.name && c.size === f.size)) this.companions.push(f);
    const all = [...files, ...this.companions.filter((c) => !files.includes(c))];
    if (files.every(isCompanion)) {
      this.status(tr("session.companions", { list: files.map((f) => f.name).join(", ") }));
      return;
    }
    try {
      for (const [i, f] of files.entries()) {
        try {
          const plugin = await this.registry.archiveFor(f);
          if (!plugin) continue;
          this.status(tr("session.readingArchive", { name: f.name }));
          this.progress(tr("session.readingArchive", { name: f.name }), i, files.length);
          await this.yieldUI();
          const a = await plugin.open(f, all);
          if (a) {
            this.archives.push(a);
            opened++;
            if (plugin.container) await this.openFolderArchives(a);
          }
        } catch (e) {
          console.error(e);
          skipped.push(`${f.name}: ${errMsg(e)}`);
        }
      }
    } finally {
      this.progress();
    }
    if (skipped.length) {
      this.archivesChanged(tr("session.archivesSkipped", { n: this.archives.length, k: skipped.length, list: skipped.slice(0, 3).join("; ") + (skipped.length > 3 ? "…" : "") }));
      if (!opened) this.status(tr("session.archiveError", { error: skipped.slice(0, 3).join("; ") }), true);
    } else this.archivesChanged(tr("session.archives", { n: this.archives.length }));
  }
  /** "Game folder" with a progress bar: the index is built in chunks so the UI does not freeze (hundreds of thousands of files). */
  async addFolderAsync(files) {
    try {
      const a = await openFolderAsync(files, (done, total) => this.progress(tr("session.indexing", { n: total }), done, total));
      this.archives.push(a);
      this.progress(tr("session.folderTextures"));
      await this.yieldUI();
      this.archivesChanged(tr("session.folder", { name: a.name, n: a.entries.length }));
      return a;
    } finally {
      this.progress();
    }
  }
  /** "Game folder": indexes files without reading them. */
  addFolder(files) {
    const a = openFolder(files);
    this.archives.push(a);
    this.archivesChanged(tr("session.folder", { name: a.name, n: a.entries.length }));
    return a;
  }
  /**
   * Archives inside the "Game folder" that the engine asks to open right away (ArchivePlugin.openFromFolder): F.E.A.R. Online *.arch01.
   * Returns the number of opened archives.
   */
  async openFolderArchives(folder) {
    if (!folder.blobOf) return 0;
    const exts = new Set(this.registry.archives.filter((a) => a.openFromFolder).flatMap((a) => a.extensions));
    const companions = new Set(this.registry.archives.filter((a) => a.openFromFolder).flatMap((a) => a.companionExtensions ?? []));
    const companionNames = this.registry.archives.filter((a) => a.openFromFolder && a.companionNames).map((a) => a.companionNames);
    const files = [], extra = [];
    this.progress(tr("session.findArchives"));
    for (const e of folder.entries) {
      if (companions.has(extOf(e.path)) && !exts.has(extOf(e.path)) || companionNames.some((r) => r.test(baseName(e.path)))) {
        const f2 = folder.blobOf(e);
        if (f2) extra.push(f2);
        continue;
      }
      if (!exts.has(extOf(e.path))) continue;
      const f = folder.blobOf(e);
      const plugin = f ? await this.registry.archiveFor(f) : null;
      if (!f || !plugin?.openFromFolder) continue;
      const head = new Uint8Array(await f.slice(0, 64).arrayBuffer());
      if (plugin.sniff && !plugin.sniff(head, f.name)) continue;
      if (typeof plugin.openFromFolder === "function" && !plugin.openFromFolder(head, f.name)) continue;
      files.push(f);
    }
    this.progress();
    if (!files.length) return 0;
    const before = this.archives.length;
    await this.addArchives([...files, ...extra]);
    return this.archives.length - before;
  }
  archivesChanged(msg) {
    this.textures.invalidate();
    this.status(msg);
    this.emit("archives", this.archives);
    this.emit("textures", void 0);
  }
  addTextures(files) {
    this.textures.addFiles(files.filter((f) => this.registry.isImage(f.name)));
    this.emit("textures", void 0);
  }
  async addTextureDictionary(file) {
    const plugin = this.registry.dictionaryFor(file.name);
    if (!plugin) return;
    try {
      const { textures, errors } = await plugin.parse(await file.arrayBuffer());
      for (const t of textures) this.textures.addDecoded(t.name, t, plugin.id);
      this.status(
        tr("session.dict", { id: plugin.id.toUpperCase(), name: file.name, n: textures.length }) + (errors.length ? tr("session.dictErrors", { n: errors.length, first: errors[0] }) : ""),
        errors.length > 0 && !textures.length
      );
      this.emit("textures", void 0);
    } catch (e) {
      console.error(e);
      this.status(tr("session.dictError", { id: plugin.id.toUpperCase(), error: errMsg(e) }), true);
    }
  }
  // ---------- model ----------
  /** Pick the main file (format detection) and load the model. */
  /** Files and choices of the last load, for setModelOption. */
  lastLoad = null;
  /** Change a model choice (Model.options) and rebuild it from the same files. */
  async setModelOption(id, value) {
    if (!this.lastLoad || !this.main) return null;
    const options = { ...this.lastLoad.options, [id]: value };
    return this.loadModel([this.main, ...this.lastLoad.files.filter((f) => f !== this.main)], options, true);
  }
  async loadModel(files, options = {}, keepView = false) {
    let main = null, format = null, fallback = null;
    for (const f of files) {
      const d = await this.registry.detect(f, this.preset.formats);
      if (!d) continue;
      if (this.preset.formats.includes(d.format.id)) {
        main = f;
        format = d.format;
        break;
      }
      if (!fallback) fallback = { file: f, format: d.format };
    }
    if (!main && fallback) {
      main = fallback.file;
      format = fallback.format;
      const p = this.registry.presetForFormat(format.id, main.name);
      if (p) this.setPreset(p.id);
    }
    if (!main || !format) {
      this.status(tr("session.noModel"), true);
      return null;
    }
    this.status(tr("session.loading"));
    this.progress(tr("session.loadingName", { name: main.name }));
    await this.yieldUI();
    try {
      let model;
      try {
        model = await format.load(main, this.loadContext(files, main, options));
      } catch (e) {
        if (!(e instanceof MotionOnlyError)) throw e;
        if (this.model?.loadMotions && this.main !== main) {
          if (!e.fallback) {
            await this.loadMotions(main);
            return this.model;
          }
          try {
            const list = await this.model.loadMotions(main);
            this.motions.push(...list.map((m) => ({ ...m, source: main.name })));
            this.emit("motions", this.motions);
            this.status(tr("session.motionsAdded", { n: list.length, name: main.name }));
            return this.model;
          } catch {
          }
        }
        const alt = e.fallback ? await e.fallback(options) : null;
        if (!alt) throw e;
        model = alt;
      }
      this.lastLoad = { files, options };
      model.normalY ??= this.registry.engine(format.engine)?.normalY ?? "dx";
      this.model = model;
      this.format = format;
      this.main = main;
      this.lastFailure = null;
      this.overrides.clear();
      this.mapsCache.clear();
      this.motions.length = 0;
      this.motions.push(...model.motions.map((m) => ({ ...m, source: m.source ?? "model" })));
      this.emit("model", { model, main, format, keepView });
      if (format.afterLoad) await format.afterLoad(this.afterLoadContext(main, model));
      this.emit("motions", this.motions);
      this.status(tr("session.loaded", { name: main.name }));
      return model;
    } catch (e) {
      console.error(e);
      this.lastFailure = { file: main, format: format.id, error: errMsg(e) };
      this.status(tr("session.error", { error: errMsg(e) }), true);
      return null;
    } finally {
      this.progress();
    }
  }
  loadContext(files, main, options = {}) {
    const archives = this.archives;
    return {
      files,
      archives,
      options,
      async sibling(name) {
        const lower = name.toLowerCase();
        const f = files.find((x) => x.name.toLowerCase() === lower);
        if (f) return f.arrayBuffer();
        if (main.path) {
          const dir = main.path.replace(/[^/]*$/, "");
          for (const a of archives) {
            const e = a.lookup(dir + lower);
            if (e) return toArrayBuffer(await a.read(e));
          }
        }
        return null;
      },
      async readPath(path) {
        for (const a of archives) {
          const e = a.lookup(path);
          if (e) return a.read(e);
        }
        return null;
      }
    };
  }
  afterLoadContext(main, model) {
    return {
      main,
      model,
      textures: this.textures,
      addMotions: (list, source) => {
        this.motions.push(...list.map((m) => ({ ...m, source })));
      },
      addTextureDictionary: (file) => this.addTextureDictionary(file)
    };
  }
  /** Add external animations to the loaded model. */
  async loadMotions(file) {
    if (!this.model?.loadMotions) {
      this.status(tr("session.noMotionModel"), true);
      return [];
    }
    try {
      const list = await this.model.loadMotions(file);
      this.motions.push(...list.map((m) => ({ ...m, source: file.name })));
      this.emit("motions", this.motions);
      this.status(tr("session.motionsAdded", { n: list.length, name: file.name }));
      return list;
    } catch (e) {
      console.error(e);
      this.status(tr("session.motionError", { error: errMsg(e) }), true);
      return [];
    }
  }
  // ---------- textures ----------
  setTextureOverride(meshIndex, file) {
    this.overrides.set(meshIndex, file);
  }
  /** Find and decode a mesh texture. */
  /** Mesh texture file (the same lookup as resolveTexture): for exporting the source bytes, for example DDS. */
  async textureSource(i) {
    const model = this.model, mesh = model?.meshes[i];
    if (!model || !mesh) return null;
    return this.findTextureSource(model, mesh, i);
  }
  async findTextureSource(model, mesh, i) {
    let src = this.overrides.get(i) ?? null;
    if (!src && mesh.image) src = { name: "embedded", decoded: mesh.image, arrayBuffer: async () => new ArrayBuffer(0) };
    if (!src) src = this.textures.find(mesh.texture);
    if (!src && this.format?.resolveTexture) {
      try {
        src = await this.format.resolveTexture(mesh, model, this.textures);
      } catch (e) {
        console.warn(e);
      }
    }
    for (const r of this.registry.materials) {
      if (src) break;
      try {
        src = await r.resolve(mesh, this.textures);
      } catch (e) {
        console.warn(e);
      }
    }
    if (!src && mesh.texture) src = this.sameFolderTexture(mesh.texture);
    return src;
  }
  async resolveTexture(i) {
    const model = this.model, mesh = model?.meshes[i];
    if (!model || !mesh) return { meshIndex: i, image: null, label: "", ok: false };
    const src = await this.findTextureSource(model, mesh, i);
    if (!src) return { meshIndex: i, image: null, label: mesh.texture ? tr("tex.noFile") : "", ok: false };
    try {
      const image = await this.textures.decode(src);
      return { meshIndex: i, image, label: `${image.width}×${image.height}`, ok: true, source: src.path ?? src.name };
    } catch (e) {
      return { meshIndex: i, image: null, label: tr("tex.error", { error: errMsg(e) }), ok: false };
    }
  }
  /**
   * Mesh normal map: embedded → named by the model/material → derived from the diffuse name (_co→_nohq, __d→__n_d, _diff→_normal, _d→_n…).
   * A found image is checked for looking like a normal map and for its packing (RGB, RG/BC5, AG/DXT5nm).
   */
  async resolveNormal(i, diffuse) {
    const mesh = this.model?.meshes[i], none = { meshIndex: i, image: null, packing: "rgb", label: "", ok: false };
    if (!mesh) return none;
    const em = (await this.engineMaps(mesh))?.normal;
    if (em) return { meshIndex: i, image: em.image, packing: em.packing ?? "rgb", label: em.label ?? `N ${em.image.width}×${em.image.height}`, ok: true };
    const tried = [];
    if (mesh.normalImage) tried.push([() => ({ name: "embedded", decoded: mesh.normalImage, arrayBuffer: async () => new ArrayBuffer(0) }), true]);
    if (mesh.normalMap) tried.push([() => this.textures.find(mesh.normalMap), true]);
    for (const base of [diffuse, mesh.texture]) for (const c of normalCandidates(base ?? "")) tried.push([() => this.textures.find(c), false]);
    const seen = /* @__PURE__ */ new Set();
    for (const [get, explicit] of tried) {
      const src = get();
      if (!src) continue;
      const key = src.path ?? src.name;
      if (seen.has(key)) continue;
      seen.add(key);
      try {
        const image = await this.textures.decode(src);
        const a = analyzeNormalMap(image);
        if (!a.normal && !explicit) continue;
        return { meshIndex: i, image, packing: a.packing, label: `N ${image.width}×${image.height}${a.packing !== "rgb" ? " " + a.packing.toUpperCase() : ""}`, ok: true };
      } catch {
      }
    }
    return mesh.normalMap ? { ...none, label: tr("tex.normalNoFile") } : none;
  }
  /**
   * Mesh PBR surface: from the material (mesh.surface) or packed maps derived from the diffuse name (_orm, _rma, _smdi…).
   * Maps are combined into one texture (composeSurface); with no maps but with multipliers, a 1×1 texture.
   */
  async resolveSurface(i, diffuse) {
    const mesh = this.model?.meshes[i], none = { meshIndex: i, image: null, label: "", ok: false };
    if (!mesh) return none;
    const es = (await this.engineMaps(mesh))?.surface;
    if (es) return { meshIndex: i, image: es.image, label: es.label ?? "PBR", ok: true };
    const variants = [...mesh.surface ? [mesh.surface] : [], ...surfaceCandidates(diffuse ?? "").concat(diffuse !== mesh.texture ? surfaceCandidates(mesh.texture) : [])];
    for (const [k, s] of variants.entries()) {
      const explicit = k === 0 && !!mesh.surface;
      const images = /* @__PURE__ */ new Map();
      for (const map of surfaceMaps(s)) {
        const src = this.textures.find(map);
        if (!src) continue;
        try {
          images.set(map, await this.textures.decode(src));
        } catch {
        }
      }
      const factors = s.roughnessFactor !== void 0 || s.metallicFactor !== void 0 || s.specularFactor !== void 0;
      if (!images.size && !(explicit && factors)) continue;
      const image = composeSurface(s, images);
      const parts = [s.metallic && "M", (s.roughness || s.gloss) && "R", s.ao && "AO", s.specular && "S"].filter(Boolean).join("·");
      return { meshIndex: i, image, label: `PBR${parts ? " " + parts : ""}${images.size ? "" : tr("tex.pbrFactors")}`, ok: true };
    }
    return none;
  }
  /**
   * Last resort: an image in the model folder. Its name matches the material, or "skin.*" (Quake II rerelease: md5/skin.png),
   * or it is the only image in the folder (excluding *_glow/_n/_s/_normal/_spec maps).
   */
  sameFolderTexture(texture) {
    const main = this.main;
    if (!main?.archive || !main.path) return null;
    const dir = main.path.replace(/[^/]*$/, ""), want = baseName(texture).toLowerCase().replace(/\.[^.]+$/, "");
    const imgs = main.archive.entries.filter((e) => e.path.startsWith(dir) && !e.path.slice(dir.length).includes("/") && this.registry.isImage(e.path) && !/_(glow|n|s|normal|spec|local|bump|gloss|h)\.[^.]+$/.test(e.path));
    const stem = (p) => baseName(p).replace(/\.[^.]+$/, "");
    const pick = imgs.find((e) => stem(e.path) === want) ?? imgs.find((e) => stem(e.path) === "skin") ?? (imgs.length === 1 ? imgs[0] : void 0);
    return pick ? main.archive.fileOf(pick) : null;
  }
  // ---------- archive contents ----------
  /** Models and animations of the current preset in all archives. */
  archiveModels(filter = "", limit = 400) {
    const exts = [...this.modelExtensions, ...this.motionExtensions].map((x) => "." + x), q = filter.trim().toLowerCase();
    const items = [];
    let total = 0;
    for (const archive of this.archives)
      for (const entry of archive.entries) {
        if (!exts.some((x) => entry.path.endsWith(x)) && !this.registry.isPathModel(entry.path, this.preset.formats)) continue;
        total++;
        if (items.length >= limit || q && !entry.path.includes(q)) continue;
        items.push({ archive, entry });
      }
    return { items, total };
  }
  /** Open an archive entry: add an animation, load a model. */
  async openEntry(item) {
    const f = item.archive.fileOf(item.entry), ext = extOf(item.entry.path);
    if (this.registry.presetMotionExtensions(this.preset).includes(ext) && !this.modelExtensions.includes(ext)) await this.loadMotions(f);
    else await this.loadModel([f]);
  }
}
const errMsg = (e) => e instanceof Error ? e.message : String(e);
async function loadSameDirMotions(ctx, ext) {
  const { main, model } = ctx;
  if (!main.archive || !main.path || !model.loadMotions) return 0;
  const dir = main.path.replace(/[^/]*$/, "");
  let n = 0;
  for (const e of main.archive.entries) {
    if (n >= MAX_SAME_DIR_MOTIONS) break;
    if (!e.path.startsWith(dir) || !e.path.endsWith("." + ext) || e.path.slice(dir.length).includes("/")) continue;
    try {
      const f = main.archive.fileOf(e);
      ctx.addMotions(await model.loadMotions(f), f.name);
      n++;
    } catch (err) {
      console.warn(err);
    }
  }
  return n;
}
export {
  ViewerSession,
  errMsg,
  loadSameDirMotions
};
//# sourceMappingURL=session.js.map
