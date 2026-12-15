import { readRange, createArchive } from "./common.js";
const SECTOR = 2048;
const MAGIC = "MICROSOFT*XBOX*MEDIA";
const XISO_BASES = [0, 265879552, 34078720, 405798912];
async function findXisoBase(file) {
  for (const base of XISO_BASES) {
    if (base + 65536 + 32 > file.size) continue;
    const h = await readRange(file, base + 65536, base + 65536 + 20);
    if (String.fromCharCode(...h) === MAGIC) return base;
  }
  return null;
}
function sliceFile(file, off, size, path) {
  const b = file.slice(off, off + size);
  Object.defineProperty(b, "name", { value: path.slice(path.lastIndexOf("/") + 1) });
  Object.defineProperty(b, "webkitRelativePath", { value: path });
  return b;
}
async function openXiso(file) {
  const base = await findXisoBase(file);
  if (base === null) throw new Error(`${file.name}: не образ диска Xbox (нет «${MAGIC}»)`);
  const vd = await readRange(file, base + 65536, base + 65536 + 32);
  const dv0 = new DataView(vd.buffer, vd.byteOffset, vd.byteLength);
  const entries = [];
  const td = new TextDecoder("latin1");
  let dirs = 0;
  const walk = async (sector, size, prefix, depth) => {
    if (depth > 32 || ++dirs > 1e5 || size <= 0 || size > 64 << 20) return;
    const at = base + sector * SECTOR;
    if (at + size > file.size) return;
    const d = await readRange(file, at, at + size);
    const dv = new DataView(d.buffer, d.byteOffset, d.byteLength);
    const stack = [0], seen = /* @__PURE__ */ new Set(), subs = [];
    while (stack.length) {
      const o = stack.pop();
      if (seen.has(o) || o + 14 > d.length) continue;
      seen.add(o);
      const left = dv.getUint16(o, true), right = dv.getUint16(o + 2, true);
      if (left === 65535) continue;
      const start = dv.getUint32(o + 4, true), len = dv.getUint32(o + 8, true), attr = d[o + 12], nl = d[o + 13];
      const name = td.decode(d.subarray(o + 14, o + 14 + nl));
      if (left) stack.push(left * 4);
      if (right) stack.push(right * 4);
      if (!name) continue;
      const path = (prefix + name).toLowerCase();
      if (attr & 16) subs.push([start, len, prefix + name + "/"]);
      else if (base + start * SECTOR + len <= file.size) entries.push({ path, size: len, len, off: base + start * SECTOR, name: prefix + name });
    }
    for (const [s, l, p] of subs) await walk(s, l, p, depth + 1);
  };
  await walk(dv0.getUint32(20, true), dv0.getUint32(24, true), "", 0);
  entries.sort((a, b) => a.path.localeCompare(b.path));
  const byPath = new Map(entries.map((e) => [e.path, e]));
  return createArchive({
    name: file.name,
    kind: "xiso",
    version: base,
    entries,
    lookup: (p) => byPath.get(p.replace(/\\/g, "/").replace(/^\/+/, "").toLowerCase()) ?? null,
    read: (e) => readRange(file, e.off, e.off + e.len),
    blobOf: (e) => sliceFile(file, e.off, e.len, e.name)
  });
}
export {
  XISO_BASES,
  findXisoBase,
  openXiso
};
//# sourceMappingURL=xiso.js.map
