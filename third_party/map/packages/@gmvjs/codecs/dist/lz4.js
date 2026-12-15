function lz4Block(src, sp, ep, dst, dp) {
  while (sp < ep) {
    const token = src[sp++];
    let lit = token >> 4;
    if (lit === 15) {
      let b;
      do {
        b = src[sp++];
        lit += b;
      } while (b === 255);
    }
    for (let i = 0; i < lit; i++) dst[dp++] = src[sp++];
    if (sp >= ep) break;
    const off = src[sp] | src[sp + 1] << 8;
    sp += 2;
    let ml = token & 15;
    if (ml === 15) {
      let b;
      do {
        b = src[sp++];
        ml += b;
      } while (b === 255);
    }
    ml += 4;
    let mp = dp - off;
    if (off === 0 || mp < 0) throw new Error("LZ4: неверное смещение");
    for (let i = 0; i < ml; i++) dst[dp++] = dst[mp++];
  }
  return dp;
}
function lz4Frame(src, outSize) {
  const dv = new DataView(src.buffer, src.byteOffset, src.byteLength);
  if (dv.getUint32(0, true) !== 407708164) throw new Error("LZ4: нет сигнатуры кадра");
  const flg = src[4];
  let p = 6;
  if (flg & 8) p += 8;
  if (flg & 1) p += 4;
  p += 1;
  const blockSum = !!(flg & 16), out = new Uint8Array(outSize);
  let dp = 0;
  for (; ; ) {
    const bs = dv.getUint32(p, true);
    p += 4;
    if (bs === 0) break;
    const raw = (bs & 2147483648) !== 0, len = bs & 2147483647;
    if (raw) {
      out.set(src.subarray(p, p + len), dp);
      dp += len;
    } else dp = lz4Block(src, p, p + len, out, dp);
    p += len + (blockSum ? 4 : 0);
  }
  return dp === outSize ? out : out.subarray(0, dp);
}
export {
  lz4Block,
  lz4Frame
};
//# sourceMappingURL=lz4.js.map
