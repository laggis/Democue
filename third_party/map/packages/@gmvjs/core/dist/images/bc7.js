const PART2 = [
  52428,
  34952,
  61166,
  60616,
  51328,
  65260,
  65224,
  60544,
  51200,
  65516,
  65152,
  59392,
  65512,
  65280,
  65520,
  61440,
  63248,
  142,
  28928,
  2254,
  140,
  29456,
  12544,
  36046,
  2188,
  12560,
  26214,
  13932,
  6120,
  4080,
  29070,
  14748,
  43690,
  61680,
  23130,
  13260,
  15420,
  21930,
  38550,
  42330,
  29646,
  5064,
  12876,
  15324,
  27030,
  49980,
  39270,
  1632,
  626,
  1252,
  20032,
  10016,
  51510,
  37740,
  14790,
  25500,
  37686,
  40134,
  33150,
  59160,
  52464,
  4044,
  30532,
  60962
];
const PART3 = [
  2858963024,
  1784303680,
  1515864576,
  1414570152,
  2779054080,
  2694860880,
  1431675040,
  1515868240,
  2857697280,
  2857719040,
  2863289600,
  2425393296,
  2492765332,
  2762253476,
  2846200912,
  705315408,
  2777960512,
  172118100,
  2779096320,
  1436590240,
  2829603924,
  1785348160,
  2762231808,
  437912832,
  5285028,
  2862977168,
  342452500,
  1768494080,
  2693105056,
  2860651540,
  1352967248,
  1784283648,
  2846195712,
  1351655592,
  2829094992,
  606348324,
  11162880,
  613566756,
  608801316,
  1352993360,
  1342874960,
  2863285316,
  1717960704,
  2778768800,
  1352683680,
  1764256040,
  1152035396,
  1717986816,
  2856600644,
  1420317864,
  2508232064,
  2526451200,
  2824098984,
  2157286784,
  2853442580,
  2526412800,
  2863272980,
  2689618080,
  2695210400,
  2516582400,
  1082146944,
  2846402984,
  2863311428,
  709513812
];
const ANCHOR2 = [15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 2, 8, 2, 2, 8, 8, 15, 2, 8, 2, 2, 8, 8, 2, 2, 15, 15, 6, 8, 2, 8, 15, 15, 2, 8, 2, 2, 2, 15, 15, 6, 6, 2, 6, 8, 15, 15, 2, 2, 15, 15, 15, 15, 15, 2, 2, 15];
const ANCHOR3A = [3, 3, 15, 15, 8, 3, 15, 15, 8, 8, 6, 6, 6, 5, 3, 3, 3, 3, 8, 15, 3, 3, 6, 10, 5, 8, 8, 6, 8, 5, 15, 15, 8, 15, 3, 5, 6, 10, 8, 15, 15, 3, 15, 5, 15, 15, 15, 15, 3, 15, 5, 5, 5, 8, 5, 10, 5, 10, 8, 13, 15, 12, 3, 3];
const ANCHOR3B = [15, 8, 8, 3, 15, 15, 3, 8, 15, 15, 15, 15, 15, 15, 15, 8, 15, 8, 15, 3, 15, 8, 15, 8, 3, 15, 6, 10, 15, 15, 10, 8, 15, 3, 15, 10, 10, 8, 9, 10, 6, 15, 8, 15, 3, 6, 6, 8, 15, 3, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 3, 15, 15, 8];
const W2 = [0, 21, 43, 64], W3 = [0, 9, 18, 27, 37, 46, 55, 64], W4 = [0, 4, 9, 13, 17, 21, 26, 30, 34, 38, 43, 47, 51, 55, 60, 64];
const weights = (bits) => bits === 2 ? W2 : bits === 3 ? W3 : W4;
const MODES = [
  { ns: 3, pb: 4, rb: 0, isb: 0, cb: 4, ab: 0, epb: 1, spb: 0, ib: 3, ib2: 0 },
  { ns: 2, pb: 6, rb: 0, isb: 0, cb: 6, ab: 0, epb: 0, spb: 1, ib: 3, ib2: 0 },
  { ns: 3, pb: 6, rb: 0, isb: 0, cb: 5, ab: 0, epb: 0, spb: 0, ib: 2, ib2: 0 },
  { ns: 2, pb: 6, rb: 0, isb: 0, cb: 7, ab: 0, epb: 1, spb: 0, ib: 2, ib2: 0 },
  { ns: 1, pb: 0, rb: 2, isb: 1, cb: 5, ab: 6, epb: 0, spb: 0, ib: 2, ib2: 3 },
  { ns: 1, pb: 0, rb: 2, isb: 0, cb: 7, ab: 8, epb: 0, spb: 0, ib: 2, ib2: 2 },
  { ns: 1, pb: 0, rb: 0, isb: 0, cb: 7, ab: 7, epb: 1, spb: 0, ib: 4, ib2: 0 },
  { ns: 2, pb: 6, rb: 0, isb: 0, cb: 5, ab: 5, epb: 1, spb: 0, ib: 2, ib2: 0 }
];
const EP = new Int32Array(24), IDX = new Uint8Array(16), IDX2 = new Uint8Array(16), WD = new Uint32Array(4);
function decodeBlock(src, off, out) {
  for (let k = 0; k < 4; k++) WD[k] = (src[off + k * 4] | src[off + k * 4 + 1] << 8 | src[off + k * 4 + 2] << 16 | src[off + k * 4 + 3] << 24) >>> 0;
  let bit = 0;
  const get = (n) => {
    if (!n) return 0;
    const w = bit >>> 5, sh = bit & 31;
    let v = WD[w] >>> sh;
    if (sh + n > 32 && w < 3) v |= WD[w + 1] << 32 - sh;
    bit += n;
    return (v & (1 << n) - 1) >>> 0;
  };
  let mode = 0;
  while (mode < 8 && !get(1)) mode++;
  if (mode >= 8) {
    out.fill(0);
    return;
  }
  const m = MODES[mode];
  const part = get(m.pb), rot = get(m.rb), isel = get(m.isb);
  const ns = m.ns, ne = ns * 2, ep = EP;
  for (let e = 0; e < ne; e++) ep[e * 4 + 3] = 255;
  for (let c = 0; c < 3; c++) for (let e = 0; e < ne; e++) ep[e * 4 + c] = get(m.cb);
  if (m.ab) for (let e = 0; e < ne; e++) ep[e * 4 + 3] = get(m.ab);
  if (m.epb) {
    for (let e = 0; e < ne; e++) {
      const p = get(1);
      for (let c = 0; c < 4; c++) if (c < 3 || m.ab) ep[e * 4 + c] = ep[e * 4 + c] << 1 | p;
    }
  } else if (m.spb) {
    for (let s = 0; s < ns; s++) {
      const p = get(1);
      for (let e = s * 2; e <= s * 2 + 1; e++) for (let c = 0; c < 3; c++) ep[e * 4 + c] = ep[e * 4 + c] << 1 | p;
    }
  }
  const cbits = m.cb + (m.epb || m.spb ? 1 : 0), abits = m.ab ? m.ab + (m.epb ? 1 : 0) : 0;
  for (let e = 0; e < ne; e++) {
    for (let c = 0; c < 3; c++) ep[e * 4 + c] = ep[e * 4 + c] << 8 - cbits | ep[e * 4 + c] >> 2 * cbits - 8;
    ep[e * 4 + 3] = abits ? ep[e * 4 + 3] << 8 - abits | ep[e * 4 + 3] >> 2 * abits - 8 : 255;
  }
  const p2 = PART2[part], p3 = PART3[part], a2 = ANCHOR2[part], a3a = ANCHOR3A[part], a3b = ANCHOR3B[part];
  for (let i = 0; i < 16; i++) {
    const anchor = i === 0 || ns === 2 && i === a2 || ns === 3 && (i === a3a || i === a3b);
    IDX[i] = get(anchor ? m.ib - 1 : m.ib);
  }
  if (m.ib2) for (let i = 0; i < 16; i++) IDX2[i] = get(i === 0 ? m.ib2 - 1 : m.ib2);
  const w1 = weights(m.ib), w2 = m.ib2 ? weights(m.ib2) : w1;
  for (let i = 0; i < 16; i++) {
    const s = ns === 1 ? 0 : ns === 2 ? p2 >> i & 1 : p3 >> i * 2 & 3, e0 = s * 8, e1 = s * 8 + 4;
    let ci = IDX[i], ai = IDX[i], cw = w1, aw = w1;
    if (m.ib2) {
      if (isel) {
        ci = IDX2[i];
        cw = w2;
      } else {
        ai = IDX2[i];
        aw = w2;
      }
    }
    const o = i * 4, wc = cw[ci], wa = aw[ai];
    for (let c = 0; c < 3; c++) out[o + c] = (64 - wc) * ep[e0 + c] + wc * ep[e1 + c] + 32 >> 6;
    out[o + 3] = (64 - wa) * ep[e0 + 3] + wa * ep[e1 + 3] + 32 >> 6;
    if (rot) {
      const t = out[o + 3];
      out[o + 3] = out[o + rot - 1];
      out[o + rot - 1] = t;
    }
  }
}
function decodeBC7(src, off, w, h) {
  const out = new Uint8Array(w * h * 4), blk = new Uint8Array(64), bw = w + 3 >> 2, bh = h + 3 >> 2;
  for (let by = 0; by < bh; by++)
    for (let bx = 0; bx < bw; bx++) {
      decodeBlock(src, off + (by * bw + bx) * 16, blk);
      for (let i = 0; i < 16; i++) {
        const x = bx * 4 + (i & 3), y = by * 4 + (i >> 2);
        if (x < w && y < h) {
          const o = (y * w + x) * 4, q = i * 4;
          out[o] = blk[q];
          out[o + 1] = blk[q + 1];
          out[o + 2] = blk[q + 2];
          out[o + 3] = blk[q + 3];
        }
      }
    }
  return out;
}
export {
  ANCHOR2,
  PART2,
  decodeBC7
};
//# sourceMappingURL=bc7.js.map
