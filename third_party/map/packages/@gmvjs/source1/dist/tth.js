import { inflateZlib } from "@gmvjs/core/codecs/zlib";
function isTth(u8) {
  return u8.length >= 12 && u8[0] === 84 && u8[1] === 84 && u8[2] === 72 && u8[3] === 0;
}
async function tthToVtf(tth, ttz) {
  if (!isTth(tth)) throw new Error("Не TTH");
  const dv = new DataView(tth.buffer, tth.byteOffset, tth.byteLength), mips = tth[6], raw = dv.getUint32(8, true);
  const start = 12 + (mips + 1) * 8, total = dv.getUint32(12 + mips * 8, true);
  if (start + 4 > tth.length || dv.getUint32(start, true) !== 4609110) throw new Error("TTH: нет VTF внутри");
  const head = tth.subarray(start, Math.min(tth.length, start + raw));
  const rest = ttz && ttz.length ? await inflateZlib(ttz) : new Uint8Array(0);
  const out = new Uint8Array(Math.max(total, head.length + rest.length));
  out.set(head);
  out.set(rest.subarray(0, out.length - head.length), head.length);
  return out.buffer;
}
export {
  isTth,
  tthToVtf
};
//# sourceMappingURL=tth.js.map
