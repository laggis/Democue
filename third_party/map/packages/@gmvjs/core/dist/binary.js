function cstr(u8, start, maxLen) {
  let s = "";
  for (let i = 0; i < maxLen && u8[start + i]; i++) s += String.fromCharCode(u8[start + i]);
  return s;
}
function cstrRange(u8, a, b) {
  let s = "";
  for (let i = a; i < b && u8[i]; i++) s += String.fromCharCode(u8[i]);
  return s;
}
function ascii(u8, a, b) {
  let s = "";
  for (let i = a; i < b; i++) s += String.fromCharCode(u8[i]);
  return s;
}
const fourCC = (s) => (s.charCodeAt(0) | s.charCodeAt(1) << 8 | s.charCodeAt(2) << 16 | s.charCodeAt(3) << 24) >>> 0;
function half(x) {
  const s = x & 32768 ? -1 : 1, e = x >> 10 & 31, f = x & 1023;
  if (e === 0) return s * 5960464477539063e-23 * f;
  if (e === 31) return f ? NaN : s * Infinity;
  return s * 2 ** (e - 15) * (1 + f / 1024);
}
function toArrayBuffer(u8) {
  return u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);
}
async function readHead(file, n = 64) {
  if (typeof Blob !== "undefined" && file instanceof Blob) return new Uint8Array(await file.slice(0, n).arrayBuffer());
  const buf = await file.arrayBuffer();
  return new Uint8Array(buf, 0, Math.min(n, buf.byteLength));
}
function hasMagic(head, magic, offset = 0) {
  if (head.length < offset + magic.length) return false;
  for (let i = 0; i < magic.length; i++) if (head[offset + i] !== magic.charCodeAt(i)) return false;
  return true;
}
const u32le = (u8, o) => u8.length >= o + 4 ? (u8[o] | u8[o + 1] << 8 | u8[o + 2] << 16 | u8[o + 3] << 24) >>> 0 : -1;
const extOf = (name) => {
  const i = name.lastIndexOf(".");
  return i < 0 ? "" : name.slice(i + 1).toLowerCase();
};
const normPath = (p) => p.replace(/\\/g, "/").toLowerCase();
const stripExt = (p) => p.replace(/\.[^./]+$/, "");
const baseName = (p) => p.replace(/\\/g, "/").split("/").pop() ?? p;
const decoder = new TextDecoder();
const decodeText = (data) => decoder.decode(data);
export {
  ascii,
  baseName,
  cstr,
  cstrRange,
  decodeText,
  extOf,
  fourCC,
  half,
  hasMagic,
  normPath,
  readHead,
  stripExt,
  toArrayBuffer,
  u32le
};
//# sourceMappingURL=binary.js.map
