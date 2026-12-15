import { createArchive } from "./common.js";
const USER = 2048;
const RAW = 2352;
async function bytes(file, a, b) {
  return new Uint8Array(await file.slice(a, b).arrayBuffer());
}
const isSync = (h, o = 0) => {
  if (h.length < o + 12 || h[o] !== 0 || h[o + 11] !== 0) return false;
  for (let i = 1; i < 11; i++) if (h[o + i] !== 255) return false;
  return true;
};
const isRawCdImage = (head) => isSync(head);
async function detectCdLayout(file) {
  if (file.size >= 17 * RAW) {
    const s = await bytes(file, 16 * RAW, 16 * RAW + 32);
    if (isSync(s)) {
      const start = s[15] === 2 ? 24 : 16;
      const d = await bytes(file, 16 * RAW + start, 16 * RAW + start + 6);
      if (String.fromCharCode(...d.subarray(1, 6)) === "CD001") return { sector: RAW, start };
    }
  }
  if (file.size >= 17 * USER) {
    const d = await bytes(file, 16 * USER, 16 * USER + 6);
    if (String.fromCharCode(...d.subarray(1, 6)) === "CD001") return { sector: USER, start: 0 };
  }
  return null;
}
class CdFile {
  constructor(img, lay, lba, off, size, name, webkitRelativePath = name) {
    this.img = img;
    this.lay = lay;
    this.lba = lba;
    this.off = off;
    this.size = size;
    this.name = name;
    this.webkitRelativePath = webkitRelativePath;
  }
  img;
  lay;
  lba;
  off;
  size;
  name;
  webkitRelativePath;
  type = "";
  slice(a = 0, b = this.size) {
    if (a < 0) a = Math.max(0, this.size + a);
    if (b < 0) b = Math.max(0, this.size + b);
    a = Math.min(a, this.size);
    b = Math.max(a, Math.min(b, this.size));
    return new CdFile(this.img, this.lay, this.lba, this.off + a, b - a, this.name, this.webkitRelativePath);
  }
  async arrayBuffer() {
    const out = new Uint8Array(this.size);
    if (!this.size) return out.buffer;
    const { sector, start } = this.lay;
    if (sector === USER) {
      out.set(await bytes(this.img, this.lba * USER + this.off, this.lba * USER + this.off + this.size));
      return out.buffer;
    }
    const s0 = Math.floor(this.off / USER), s1 = Math.floor((this.off + this.size - 1) / USER);
    const raw = await bytes(this.img, (this.lba + s0) * RAW, (this.lba + s1 + 1) * RAW);
    let o = 0;
    for (let s = s0; s <= s1; s++) {
      const a = s === s0 ? this.off - s * USER : 0, b = s === s1 ? this.off + this.size - s * USER : USER;
      const base = (s - s0) * RAW + start;
      out.set(raw.subarray(base + a, base + b), o);
      o += b - a;
    }
    return out.buffer;
  }
  async text() {
    return new TextDecoder().decode(await this.arrayBuffer());
  }
  async bytes() {
    return new Uint8Array(await this.arrayBuffer());
  }
  stream() {
    const self = this;
    return new ReadableStream({ async start(c) {
      c.enqueue(new Uint8Array(await self.arrayBuffer()));
      c.close();
    } });
  }
}
function cdFile(img, lay, lba, size, path) {
  return new CdFile(img, lay, lba, 0, size, path.slice(path.lastIndexOf("/") + 1), path);
}
const cleanName = (n) => n.replace(/;\d+$/, "").replace(/\.$/, "");
async function openCdImage(file) {
  const lay = await detectCdLayout(file);
  if (!lay) throw new Error(`${file.name}: не образ CD (нет тома ISO 9660 «CD001» в секторе 16)`);
  const read = async (lba, size) => new Uint8Array(await new CdFile(file, lay, lba, 0, size, "").arrayBuffer());
  const pvd = await read(16, USER), dvp = new DataView(pvd.buffer);
  const entries = [], td = new TextDecoder("latin1");
  let dirs = 0;
  const walk = async (lba, size, prefix, depth) => {
    if (depth > 16 || ++dirs > 2e4 || size <= 0 || size > 16 << 20) return;
    const d = await read(lba, size), dv = new DataView(d.buffer);
    for (let o = 0; o < d.length; ) {
      const len = d[o];
      if (!len) {
        o = (Math.floor(o / USER) + 1) * USER;
        continue;
      }
      if (o + 33 > d.length) break;
      const el = dv.getUint32(o + 2, true), es = dv.getUint32(o + 10, true), flags = d[o + 25], nl = d[o + 32];
      const raw = d.subarray(o + 33, o + 33 + nl);
      o += len;
      if (nl === 1 && (raw[0] === 0 || raw[0] === 1)) continue;
      const name = cleanName(td.decode(raw));
      if (flags & 2) await walk(el, es, prefix + name + "/", depth + 1);
      else entries.push({ path: (prefix + name).toLowerCase(), size: es, lba: el, name: prefix + name });
    }
  };
  await walk(dvp.getUint32(156 + 2, true), dvp.getUint32(156 + 10, true), "", 0);
  entries.sort((a, b) => a.path.localeCompare(b.path));
  const byPath = new Map(entries.map((e) => [e.path, e]));
  const arch = createArchive({
    name: file.name,
    kind: "cd",
    version: lay.sector,
    entries,
    lookup: (p) => byPath.get(cleanName(p.replace(/\\/g, "/").replace(/^\/+/, "").toLowerCase())) ?? null,
    read: (e) => read(e.lba, e.size ?? 0),
    blobOf: (e) => cdFile(file, lay, e.lba, e.size ?? 0, e.name)
  });
  arch.cd = { image: file, layout: lay };
  return arch;
}
export {
  CdFile,
  cdFile,
  detectCdLayout,
  isRawCdImage,
  openCdImage
};
//# sourceMappingURL=cdimage.js.map
