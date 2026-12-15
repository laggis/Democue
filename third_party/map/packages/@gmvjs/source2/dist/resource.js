import { isKV3, readKV3 } from "./kv3.js";
function readResource(data) {
  const u8 = data instanceof Uint8Array ? data : new Uint8Array(data), dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  if (u8.length < 16) throw new Error("Не ресурс Source 2: файл слишком мал");
  const headerVersion = dv.getUint16(4, true), version = dv.getUint16(6, true), blockOff = dv.getUint32(8, true), count = dv.getUint32(12, true);
  if (headerVersion !== 12 || count > 64) throw new Error("Не ресурс Source 2 (версия заголовка " + headerVersion + ")");
  const blocks = [];
  for (let i = 0; i < count; i++) {
    const o = 8 + blockOff + i * 12;
    if (o + 12 > u8.length) break;
    const type = String.fromCharCode(u8[o], u8[o + 1], u8[o + 2], u8[o + 3]);
    blocks.push({ type, offset: o + 4 + dv.getUint32(o + 4, true), size: dv.getUint32(o + 8, true) });
  }
  const cache = /* @__PURE__ */ new Map();
  const kvAt = (i) => {
    if (cache.has(i)) return cache.get(i);
    const b = blocks[i];
    const v = b && b.size >= 4 && isKV3(u8, b.offset) ? readKV3(u8, b.offset, b.offset + b.size) : null;
    cache.set(i, v);
    return v;
  };
  const res = {
    u8,
    dv,
    version,
    blocks,
    block: (t) => blocks.find((b) => b.type === t),
    kv: (t = "DATA") => {
      const i = blocks.findIndex((b) => b.type === t);
      return i < 0 ? null : kvAt(i);
    },
    kvAt,
    refs: []
  };
  const rerl = res.block("RERL");
  if (rerl && rerl.size >= 8) {
    const base = rerl.offset + dv.getUint32(rerl.offset, true), n = dv.getUint32(rerl.offset + 4, true);
    for (let i = 0; i < n && base + i * 16 + 16 <= u8.length; i++) {
      const e = base + i * 16, so = e + 8 + dv.getUint32(e + 8, true);
      let s = "";
      for (let p = so; p < u8.length && u8[p]; p++) s += String.fromCharCode(u8[p]);
      res.refs.push(s);
    }
  }
  return res;
}
const kvObj = (v) => v && typeof v === "object" && !Array.isArray(v) && !ArrayBuffer.isView(v) ? v : null;
const kvArr = (v) => Array.isArray(v) ? v : [];
const kvNum = (v, d = 0) => typeof v === "number" ? v : typeof v === "boolean" ? +v : d;
const kvStr = (v, d = "") => typeof v === "string" ? v : d;
const kvNums = (v) => Array.isArray(v) ? v.map((x) => kvNum(x)) : ArrayBuffer.isView(v) && !(v instanceof DataView) ? Array.from(v) : [];
export {
  kvArr,
  kvNum,
  kvNums,
  kvObj,
  kvStr,
  readResource
};
//# sourceMappingURL=resource.js.map
