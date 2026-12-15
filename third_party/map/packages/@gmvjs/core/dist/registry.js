import { extOf, readHead } from "./binary.js";
import { pickGames } from "./plugin.js";
import { registerTexts } from "./i18n.js";
class Registry {
  engines = [];
  formats = [];
  archives = [];
  codecs = [];
  dictionaries = [];
  games = [];
  materials = [];
  exporters = [];
  constructor(engines = []) {
    for (const e of engines) this.use(e);
  }
  /** Attach an engine. Attaching again with the same id replaces its plugins. */
  use(engine) {
    const old = this.engines.findIndex((e) => e.id === engine.id);
    if (old >= 0) {
      const prev = this.engines[old], base = engine.base ?? engine;
      if (!prev.base && engine.base === prev) return this;
      if (prev.base && engine.base && prev.base === engine.base) engine = pickGames(base, ...new Set([...prev.games ?? [], ...engine.games ?? []].map((g) => g.id)));
      this.remove(engine.id);
    }
    registerTexts(engine);
    this.engines.push(engine);
    const add = (list, items, kind) => {
      for (const it of items ?? []) {
        if (list.some((x) => x.id === it.id)) throw new Error(`gmv: ${kind} с id «${it.id}» уже зарегистрирован`);
        list.push(it);
      }
    };
    add(this.formats, engine.formats, "формат");
    add(this.archives, engine.archives, "архив");
    add(this.codecs, engine.codecs, "кодек");
    add(this.dictionaries, engine.dictionaries, "словарь");
    add(this.games, engine.games, "пресет");
    add(this.materials, engine.materials, "материалы");
    add(this.exporters, engine.exporters, "экспорт");
    return this;
  }
  remove(engineId) {
    const i = this.engines.findIndex((e2) => e2.id === engineId);
    if (i < 0) return;
    const e = this.engines[i];
    this.engines.splice(i, 1);
    const drop = (list, items) => {
      for (const it of items ?? []) {
        const k = list.indexOf(it);
        if (k >= 0) list.splice(k, 1);
      }
    };
    drop(this.formats, e.formats);
    drop(this.archives, e.archives);
    drop(this.codecs, e.codecs);
    drop(this.dictionaries, e.dictionaries);
    drop(this.games, e.games);
    drop(this.materials, e.materials);
    drop(this.exporters, e.exporters);
  }
  /** Export options for a model opened from engine sourceEngine: those intended for it first, then general ones. */
  exportersFor(model, sourceEngine) {
    return this.exporters.filter((x) => (!x.onlyFrom || x.from?.includes(sourceEngine)) && (!x.accepts || x.accepts(model))).map((exporter) => ({ exporter, recommended: !!exporter.from?.includes(sourceEngine) })).sort((a, b) => Number(b.recommended) - Number(a.recommended));
  }
  format(id) {
    return this.formats.find((f) => f.id === id);
  }
  game(id) {
    return this.games.find((g) => g.id === id);
  }
  engine(id) {
    return this.engines.find((e) => e.id === id);
  }
  /** Whether the registry has at least one of the preset's formats (an assimp bridge without @gmvjs/assimp does not). */
  presetAvailable(p) {
    return p.formats.some((id) => !!this.format(id));
  }
  /** Model extensions of the preset. */
  presetExtensions(p) {
    if (p.extensions) return p.extensions;
    return [...new Set(p.formats.flatMap((id) => this.format(id)?.extensions ?? []))];
  }
  /** External animation extensions of the preset. */
  presetMotionExtensions(p) {
    return [...new Set(p.formats.flatMap((id) => this.format(id)?.motionExtensions ?? []))];
  }
  /** First preset that opens the format. */
  presetForFormat(formatId, fileName) {
    const ext = fileName ? extOf(fileName) : "";
    return ext && this.games.find((g) => g.formats.includes(formatId) && this.presetExtensions(g).includes(ext)) || this.games.find((g) => g.formats.includes(formatId));
  }
  /** Extensions found only on external animations (.omf, .psa, .md5anim), never on models. */
  get motionOnlyExtensions() {
    const models = new Set(this.formats.flatMap((f) => f.extensions));
    return [...new Set(this.formats.flatMap((f) => f.motionExtensions ?? []))].filter((e) => !models.has(e));
  }
  get modelExtensions() {
    return [...new Set(this.formats.flatMap((f) => [...f.extensions, ...f.motionExtensions ?? []]))];
  }
  /** Model by path pattern (extensionless MeshCache, classes/trucks/*.xml); formats limits it to the preset's formats. */
  isPathModel(path, formats) {
    return this.formats.some((f) => f.pathPattern?.test(path) && (!formats || formats.includes(f.id)));
  }
  archiveExtensions() {
    return [...new Set(this.archives.flatMap((a) => [...a.extensions, ...a.companionExtensions ?? []]))];
  }
  isArchive(name) {
    return this.archiveExtensions().includes(extOf(name));
  }
  dictionaryFor(name) {
    const ext = extOf(name);
    return this.dictionaries.find((d) => d.extensions.includes(ext));
  }
  codecFor(name) {
    const ext = extOf(name);
    return this.codecs.find((c) => c.extensions.includes(ext));
  }
  /** Whether this is an image (by extension): plugin codecs + browser formats. */
  isImage(name) {
    return !!this.codecFor(name) || /\.(png|jpe?g|bmp|webp|gif)$/i.test(name);
  }
  /** Archive plugin for a file: by extension, by signature when ambiguous. */
  async archiveFor(file) {
    const ext = extOf(file.name), cands = this.archives.filter((a) => a.extensions.includes(ext));
    if (cands.length <= 1) return cands[0] ?? null;
    const head = await readHead(file, 64);
    let best = null, score = -1;
    for (const a of cands) {
      const s = a.sniff ? a.sniff(head, file.name) : 0.1;
      if (s > score) {
        score = s;
        best = a;
      }
    }
    return score > 0 ? best : cands.find((a) => a.id === "zip") ?? null;
  }
  /**
   * Detect the model format: candidates by extension, refined by signature,
   * with a bonus for the preferred preset's formats. Without an extension all signatures are tried.
   */
  async detect(file, prefer = []) {
    const ext = extOf(file.name);
    let cands = this.formats.filter((f) => f.extensions.includes(ext));
    const byMagicOnly = !cands.length;
    if (byMagicOnly) cands = this.formats.filter((f) => f.sniff);
    if (!cands.length) return null;
    const needHead = byMagicOnly || cands.some((c) => c.sniff);
    const head = needHead ? await readHead(file, 256) : null;
    const scored = cands.map((format) => {
      let c = byMagicOnly ? 0 : 0.5;
      if (head && format.sniff) {
        const s = format.sniff(head, file.name);
        if (s <= 0) return { format, confidence: 0 };
        c += (byMagicOnly ? 1 : 0.5) * s;
      }
      if (prefer.includes(format.id)) c += 0.25;
      return { format, confidence: Math.min(1, c), rank: c };
    }).filter((x) => x.confidence > (byMagicOnly ? 0.6 : 0)).sort((a, b) => (b.rank ?? 0) - (a.rank ?? 0)).map(({ format, confidence }) => ({ format, confidence }));
    if (!scored.length) return null;
    return { format: scored[0].format, confidence: scored[0].confidence, candidates: scored };
  }
  /** Decode an image: plugin codecs, then the browser's createImageBitmap. */
  async decodeImage(file) {
    if (file.decoded) return file.decoded;
    const buf = await file.arrayBuffer(), codec = this.codecFor(file.name);
    if (codec) return codec.decode(buf, file.name);
    if (typeof createImageBitmap !== "function") throw new Error(`нет декодера для ${file.name}`);
    const bitmap = await createImageBitmap(new Blob([buf]), { premultiplyAlpha: "none", colorSpaceConversion: "none" });
    return { bitmap, width: bitmap.width, height: bitmap.height };
  }
}
export {
  Registry
};
//# sourceMappingURL=registry.js.map
