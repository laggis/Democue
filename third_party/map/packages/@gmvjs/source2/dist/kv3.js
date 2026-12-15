import { lz4Block } from "@gmvjs/codecs";
import { decompress as decompress$1 } from "./node_modules/fzstd/esm/index.js";
class Lane {
  constructor(dv, start, end) {
    this.dv = dv;
    this.start = start;
    this.end = end;
  }
  dv;
  start;
  end;
  p = 0;
  static empty() {
    return new Lane(new DataView(new ArrayBuffer(0)), 0, 0);
  }
  get(width) {
    const o = this.start + this.p;
    this.p += width;
    if (o + width > this.end) throw new Error("KV3: данные кончились");
    return o;
  }
}
const align = (o, a) => o + a - 1 & ~(a - 1);
function decompress(method, src, size) {
  if (method === 0) return src.subarray(0, size);
  if (method === 1) {
    const out = new Uint8Array(size);
    const n = lz4Block(src, 0, src.length, out, 0);
    if (n !== size) throw new Error(`KV3: LZ4 дал ${n} байт вместо ${size}`);
    return out;
  }
  if (method === 2) {
    const out = decompress$1(src);
    if (out.length < size) throw new Error(`KV3: ZSTD дал ${out.length} байт вместо ${size}`);
    return out;
  }
  throw new Error(`KV3: сжатие ${method} не поддерживается`);
}
function isKV3(u8, o = 0) {
  if (o + 4 > u8.length) return false;
  const m = u8[o] | u8[o + 1] << 8 | u8[o + 2] << 16 | u8[o + 3] << 24;
  return m === 55987030 || (m & 4294967040) === 1263940352 && (m & 255) >= 1 && (m & 255) <= 5;
}
function readKV3(u8, o = 0, end = u8.length) {
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  const magic = dv.getUint32(o, true);
  if (magic === 55987030) throw new Error("KV3: старый формат VKV3 не поддерживается");
  const version = magic & 255;
  if ((magic & 4294967040) !== 1263940352 || version < 1 || version > 5) throw new Error("KV3: неизвестная сигнатура");
  let p = o + 20;
  const r32 = () => {
    const v = dv.getInt32(p, true);
    p += 4;
    return v;
  }, r16 = () => {
    const v = dv.getUint16(p, true);
    p += 2;
    return v;
  };
  const method = r32();
  let c1 = 0, c2 = 0, c4 = 0, c8 = 0, countTypes = 0, sizeTotal = 0, compTotal = 0, blocks = 0, blobBytes = 0;
  let un1 = 0, cm1 = 0, un2 = 0, cm2 = 0, b2c1 = 0, b2c2 = 0, b2c4 = 0, b2c8 = 0, objCount2 = 0;
  if (version === 1) {
    c1 = r32();
    c4 = r32();
    c8 = r32();
    sizeTotal = r32();
    compTotal = end - p;
  } else {
    r16();
    r16();
    c1 = r32();
    c4 = r32();
    c8 = r32();
    countTypes = r32();
    r16();
    r16();
    sizeTotal = r32();
    compTotal = r32();
    blocks = r32();
    blobBytes = r32();
  }
  if (version >= 4) {
    c2 = r32();
    r32();
  }
  if (version >= 5) {
    un1 = r32();
    cm1 = r32();
    un2 = r32();
    cm2 = r32();
    b2c1 = r32();
    b2c2 = r32();
    b2c4 = r32();
    b2c8 = r32();
    r32();
    objCount2 = r32();
    r32();
    r32();
  } else {
    un1 = sizeTotal;
    cm1 = compTotal;
  }
  const zstdTogether = version < 5 && method === 2;
  const len1 = method === 0 ? un1 : cm1;
  const buf1 = decompress(method, u8.subarray(p, p + len1), zstdTogether ? un1 + blobBytes : un1);
  p += len1;
  const v1 = new DataView(buf1.buffer, buf1.byteOffset, buf1.byteLength);
  let off = 0;
  const lanes1 = { b1: Lane.empty(), b2: Lane.empty(), b4: Lane.empty(), b8: Lane.empty() };
  if (c1 > 0) {
    lanes1.b1 = new Lane(v1, off, off + c1);
    off += c1;
  }
  if (c2 > 0) {
    off = align(off, 2);
    lanes1.b2 = new Lane(v1, off, off + c2 * 2);
    off += c2 * 2;
  }
  if (c4 > 0) {
    off = align(off, 4);
    lanes1.b4 = new Lane(v1, off, off + c4 * 4);
    off += c4 * 4;
  }
  if (c8 > 0) {
    off = align(off, 8);
    lanes1.b8 = new Lane(v1, off, off + c8 * 8);
    off += c8 * 8;
  } else if (version < 5) off = align(off, 8);
  const nStrings = v1.getInt32(lanes1.b4.get(4), true);
  const strings = new Array(nStrings);
  const dec = new TextDecoder();
  const readStrings = (from) => {
    let q = from;
    for (let i = 0; i < nStrings; i++) {
      let e = q;
      while (buf1[e]) e++;
      strings[i] = dec.decode(buf1.subarray(q, e));
      q = e + 1;
    }
    return q;
  };
  let types, tp = 0, objLens = null, objP = 0;
  let main, blobSizes = null;
  if (version >= 5) {
    const sEnd = readStrings(lanes1.b1.start + lanes1.b1.p);
    lanes1.b1.p = sEnd - lanes1.b1.start;
    const len2 = method === 0 ? un2 : cm2;
    const buf2 = decompress(method, u8.subarray(p, p + len2), un2);
    p += len2;
    const v2 = new DataView(buf2.buffer, buf2.byteOffset, buf2.byteLength);
    let o2 = objCount2 * 4;
    objLens = v2;
    main = { b1: Lane.empty(), b2: Lane.empty(), b4: Lane.empty(), b8: Lane.empty() };
    if (b2c1 > 0) {
      main.b1 = new Lane(v2, o2, o2 + b2c1);
      o2 += b2c1;
    }
    if (b2c2 > 0) {
      o2 = align(o2, 2);
      main.b2 = new Lane(v2, o2, o2 + b2c2 * 2);
      o2 += b2c2 * 2;
    }
    if (b2c4 > 0) {
      o2 = align(o2, 4);
      main.b4 = new Lane(v2, o2, o2 + b2c4 * 4);
      o2 += b2c4 * 4;
    }
    if (b2c8 > 0) {
      o2 = align(o2, 8);
      main.b8 = new Lane(v2, o2, o2 + b2c8 * 8);
      o2 += b2c8 * 8;
    }
    types = buf2.subarray(o2, o2 + countTypes);
    o2 += countTypes;
    if (blocks) blobSizes = { dv: v2, p: o2 };
  } else {
    main = lanes1;
    const sStart = off;
    off = readStrings(off);
    const typesLen = version === 1 ? sizeTotal - off - 4 : countTypes - off + sStart;
    types = buf1.subarray(off, off + typesLen);
    off += typesLen;
    if (blocks) blobSizes = { dv: v1, p: off };
  }
  const aux = lanes1;
  const blobs = [];
  if (blocks && blobSizes) {
    const lens = [];
    for (let i = 0; i < blocks; i++) {
      lens.push(blobSizes.dv.getInt32(blobSizes.p, true));
      blobSizes.p += 4;
    }
    blobSizes.p += 4;
    const all = new Uint8Array(blobBytes);
    if (method === 0) all.set(u8.subarray(p, p + blobBytes)), p += blobBytes;
    else if (method === 1) {
      let dp = 0, bi = 0, inBlob = 0;
      while (bi < lens.length) {
        if (inBlob >= lens[bi]) {
          bi++;
          inBlob = 0;
          continue;
        }
        const cl = blobSizes.dv.getUint16(blobSizes.p, true);
        blobSizes.p += 2;
        const before = dp;
        dp = lz4Block(u8, p, p + cl, all, dp);
        p += cl;
        inBlob += dp - before;
      }
    } else if (method === 2) {
      if (version >= 5) {
        const n = compTotal - cm1 - cm2;
        all.set(decompress$1(u8.subarray(p, p + n)).subarray(0, blobBytes));
        p += n;
      } else all.set(buf1.subarray(un1, un1 + blobBytes));
    }
    let q = 0;
    for (const n of lens) {
      blobs.push(all.subarray(q, q + n));
      q += n;
    }
  }
  let nextBlob = 0;
  const readType = () => {
    let b = types[tp++], flag = 0;
    if (version >= 3) {
      if (b & 128) flag = types[tp++];
      if (b & 64) tp++;
      b &= 63;
    } else {
      if (b & 128) flag = types[tp++];
      b &= 127;
    }
    return [b, flag];
  };
  const str = (id) => id >= 0 && id < strings.length ? strings[id] : "";
  const packed = (t, L, n) => {
    const take = (lane, w) => {
      const o2 = lane.get(w * n);
      return lane.dv.buffer.slice(lane.dv.byteOffset + o2, lane.dv.byteOffset + o2 + w * n);
    };
    switch (t) {
      case 2:
        return Array.from(new Uint8Array(take(L.b1, 1)), (x) => x !== 0);
      case 22:
        return Int32Array.from(new Int8Array(take(L.b1, 1)));
      case 23:
        return Uint32Array.from(new Uint8Array(take(L.b1, 1)));
      case 20:
        return new Int16Array(take(L.b2, 2));
      case 21:
        return new Uint16Array(take(L.b2, 2));
      case 11:
        return new Int32Array(take(L.b4, 4));
      case 12:
        return new Uint32Array(take(L.b4, 4));
      case 19:
        return new Float32Array(take(L.b4, 4));
      case 3: {
        const a = new BigInt64Array(take(L.b8, 8));
        return Array.from(a, Number);
      }
      case 4: {
        const a = new BigUint64Array(take(L.b8, 8));
        return Array.from(a, Number);
      }
      case 5:
        return new Float64Array(take(L.b8, 8));
      default:
        return void 0;
    }
  };
  const value = (t, L) => {
    switch (t) {
      case 1:
        return null;
      case 13:
        return true;
      case 14:
        return false;
      case 15:
      case 17:
      case 26:
        return 0;
      case 16:
      case 18:
      case 27:
        return 1;
      case 2:
        return L.b1.dv.getUint8(L.b1.get(1)) !== 0;
      case 22:
        return L.b1.dv.getInt8(L.b1.get(1));
      case 23:
        return L.b1.dv.getUint8(L.b1.get(1));
      case 20:
        return L.b2.dv.getInt16(L.b2.get(2), true);
      case 21:
        return L.b2.dv.getUint16(L.b2.get(2), true);
      case 11:
        return L.b4.dv.getInt32(L.b4.get(4), true);
      case 12:
        return L.b4.dv.getUint32(L.b4.get(4), true);
      case 19:
        return L.b4.dv.getFloat32(L.b4.get(4), true);
      case 3:
        return Number(L.b8.dv.getBigInt64(L.b8.get(8), true));
      case 4:
        return Number(L.b8.dv.getBigUint64(L.b8.get(8), true));
      case 5:
        return L.b8.dv.getFloat64(L.b8.get(8), true);
      case 6:
        return str(main.b4.dv.getInt32(main.b4.get(4), true));
      case 7: {
        if (version < 2) {
          const n = main.b4.dv.getInt32(main.b4.get(4), true);
          const o2 = main.b1.get(n);
          return new Uint8Array(main.b1.dv.buffer, main.b1.dv.byteOffset + o2, n).slice();
        }
        return blobs[nextBlob++] ?? new Uint8Array(0);
      }
      case 8: {
        const n = main.b4.dv.getInt32(main.b4.get(4), true), out = new Array(n);
        for (let i = 0; i < n; i++) {
          const [st] = readType();
          out[i] = value(st, main);
        }
        return out;
      }
      case 10:
      case 24:
      case 25: {
        const n = t === 10 ? main.b4.dv.getInt32(main.b4.get(4), true) : main.b1.dv.getUint8(main.b1.get(1));
        const [st] = readType();
        const lane = t === 25 ? aux : main;
        const pk = packed(st, lane, n);
        if (pk !== void 0) return pk;
        const out = new Array(n);
        for (let i = 0; i < n; i++) out[i] = value(st, lane);
        return out;
      }
      case 9: {
        let n;
        if (version >= 5) {
          n = objLens.getInt32(objP, true);
          objP += 4;
        } else n = main.b4.dv.getInt32(main.b4.get(4), true);
        const obj = {};
        for (let i = 0; i < n; i++) {
          const [st] = readType();
          const key = str(main.b4.dv.getInt32(main.b4.get(4), true));
          obj[key] = value(st, main);
        }
        return obj;
      }
      default:
        throw new Error(`KV3: неизвестный тип ${t}`);
    }
  };
  const [rt] = readType();
  return value(rt, main);
}
export {
  isKV3,
  readKV3
};
//# sourceMappingURL=kv3.js.map
