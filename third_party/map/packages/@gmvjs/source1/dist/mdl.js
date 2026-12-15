import { cstr } from "@gmvjs/core/binary";
import { sumTris, boundsOf, skinnedBounds, makeIndices, computeNormals } from "@gmvjs/core/geometry";
import "@gmvjs/core/math";
import { NodeSkeleton } from "@gmvjs/core/skeleton";
import { vtmbBones, vtmbNodes, vtmbAnimList, decodeVtmbAnim, vtmbIncludes, vtmbCompose, vtmbSeqList } from "./vtmbanim.js";
function parseVvd(buf) {
  const dv = new DataView(buf), I = (o) => dv.getInt32(o, true), F = (o) => dv.getFloat32(o, true);
  if (buf.byteLength < 64 || I(0) !== 1448297545) throw new Error("Не VVD");
  const nLod0 = I(16), nFix = I(48), fixOff = I(52), vOff = I(56), tOff = I(60), total = Math.floor((tOff - vOff) / 48) || nLod0;
  let order = null;
  if (nFix > 0) {
    order = [];
    for (let i = 0; i < nFix; i++) {
      const lod = I(fixOff + i * 12), src = I(fixOff + i * 12 + 4), n = I(fixOff + i * 12 + 8);
      if (lod >= 0) for (let k = 0; k < n; k++) order.push(src + k);
    }
  }
  const count = order ? order.length : nLod0, pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), uv = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const o = vOff + (order ? order[i] : i) * 48;
    if (o + 48 > buf.byteLength || order && order[i] >= total) throw new Error("VVD: вершина вне файла");
    for (let k = 0; k < 3; k++) {
      pos[i * 3 + k] = F(o + 16 + k * 4);
      nor[i * 3 + k] = F(o + 28 + k * 4);
    }
    uv[i * 2] = F(o + 40);
    uv[i * 2 + 1] = F(o + 44);
  }
  return { count, pos, nor, uv };
}
function parseVtx(buf, parts, vvdCount, sgSize, meshSize) {
  const dv = new DataView(buf), I = (o) => dv.getInt32(o, true), U16 = (o) => dv.getUint16(o, true), out = [];
  const nBP = I(28), oBP = I(32);
  if (nBP !== parts.length) throw new Error("VTX: число частей тела не совпадает");
  for (let b = 0; b < nBP; b++) {
    const bp = oBP + b * 8, nModels = I(bp), mOff = I(bp + 4), res = [];
    if (nModels < 1) {
      out.push(res);
      continue;
    }
    const model = bp + mOff, lod = model + I(model + 4), nMesh = I(lod), meshOff = I(lod + 4);
    if (nMesh !== parts[b].meshes.length) throw new Error("VTX: число мешей не совпадает");
    for (let k = 0; k < nMesh; k++) {
      const mesh = lod + meshOff + k * meshSize, nSG = I(mesh), sgOff = I(mesh + 4), idx = [];
      if (nSG < 0 || nSG > 4096) throw new Error("VTX: странное число strip group");
      for (let g = 0; g < nSG; g++) {
        const sg = mesh + sgOff + g * sgSize, nV = I(sg), vOff = I(sg + 4), nI = I(sg + 8), iOff = I(sg + 12);
        if (nV < 0 || nI < 0 || sg + vOff + nV * 9 > buf.byteLength || sg + iOff + nI * 2 > buf.byteLength) throw new Error("VTX: выход за границы");
        for (let i = 0; i < nI; i++) {
          const vi = U16(sg + iOff + i * 2);
          if (vi >= nV) throw new Error("VTX: индекс вне группы");
          const orig = U16(sg + vOff + vi * 9 + 4), gi = parts[b].vertBase + parts[b].meshes[k].vertexOffset + orig;
          if (gi >= vvdCount) throw new Error("VTX: вершина вне VVD");
          idx.push(gi);
        }
      }
      res.push(idx);
    }
    out.push(res);
  }
  return out;
}
function parseVtxTroika(buf, parts, vertCount) {
  const dv = new DataView(buf), I = (o) => dv.getInt32(o, true), U16 = (o) => dv.getUint16(o, true), out = [];
  const nBP = I(28), oBP = I(32);
  if (nBP !== parts.length) throw new Error("VTX: число частей тела не совпадает");
  const groups = [], starts = [];
  for (let b = 0; b < nBP; b++) {
    const bp = oBP + b * 8, nModels = I(bp);
    if (nModels < 1) continue;
    const model = bp + I(bp + 4), lod = model + I(model + 4), nMesh = I(lod), meshOff = lod + I(lod + 4);
    if (nMesh !== parts[b].meshes.length) throw new Error("VTX: число мешей не совпадает");
    for (let k = 0; k < nMesh; k++) {
      const ms = meshOff + k * 8, nSG = U16(ms), sgOff = ms + I(ms + 4);
      for (let g = 0; g < nSG; g++) {
        const sg = sgOff + g * 20, x = { b, k, nV: U16(sg), nI: U16(sg + 2), vo: sg + I(sg + 8), io: sg + I(sg + 12) };
        if (x.vo < 0 || x.io < 0 || x.io + x.nI * 2 > buf.byteLength) throw new Error("VTX: выход за границы");
        groups.push(x);
      }
    }
  }
  const scan = (o, n, f) => {
    for (let i = 0; i < n; i++) f(o + i * 8);
  };
  for (let b = 0; b < nBP; b++) {
    const bp = oBP + b * 8;
    for (let mi = 0; mi < I(bp); mi++) {
      const model = bp + I(bp + 4) + mi * 8, nLod = I(model), lod0 = model + I(model + 4);
      for (let l = 0; l < nLod; l++) {
        const lod = lod0 + l * 12;
        scan(lod + I(lod + 4), I(lod), (ms) => {
          const sgOff = ms + I(ms + 4);
          for (let g = 0; g < U16(ms); g++) {
            const sg = sgOff + g * 20;
            starts.push(sg + I(sg + 8), sg + I(sg + 12));
          }
        });
      }
    }
  }
  starts.push(buf.byteLength);
  starts.sort((a, b) => a - b);
  for (let b = 0; b < nBP; b++) out.push(parts[b].meshes.map(() => []));
  for (const x of groups) {
    if (!x.nV) continue;
    const next = starts.find((o) => o > x.vo) ?? buf.byteLength, part = parts[x.b], mesh = part.meshes[x.k], idx = out[x.b][x.k];
    const fits = (sz) => {
      if (x.vo + x.nV * sz > buf.byteLength) return false;
      for (let i = 0; i < x.nV; i++) if (U16(x.vo + i * sz + sz - 2) >= mesh.numVertices) return false;
      return true;
    };
    const size = [Math.floor((next - x.vo) / x.nV), 12, 2].find((sz) => sz >= 2 && sz <= 16 && fits(sz));
    if (!size) throw new Error("VTX: не удалось определить размер вершины");
    for (let i = 0; i < x.nI; i++) {
      const vi = U16(x.io + i * 2);
      if (vi >= x.nV) throw new Error("VTX: индекс вне группы");
      const id = U16(x.vo + vi * size + size - 2), gi = part.vertBase + mesh.vertexOffset + id;
      if (id >= mesh.numVertices || gi >= vertCount) throw new Error("VTX: вершина вне меша");
      idx.push(gi);
    }
  }
  return out;
}
function sourceMeshes(parts, vvd, vtxBuf, texNames, skin0, cd) {
  let tri = null, lastErr;
  if (vtxBuf.byteLength >= 36 && new DataView(vtxBuf).getInt32(0, true) === 107) tri = parseVtxTroika(vtxBuf, parts, vvd.count);
  if (!tri) for (const [sg, ms] of [[25, 9], [33, 9], [25, 12], [33, 12]]) {
    try {
      tri = parseVtx(vtxBuf, parts, vvd.count, sg, ms);
      break;
    } catch (e) {
      lastErr = e;
    }
  }
  if (!tri) for (const p of parts) p.vertBase = p.cumBase ?? 0;
  if (!tri) for (const [sg, ms] of [[25, 9], [33, 9]]) {
    try {
      tri = parseVtx(vtxBuf, parts, vvd.count, sg, ms);
      break;
    } catch (e) {
      lastErr = e;
    }
  }
  if (!tri) throw new Error("Не удалось разобрать VTX: " + (lastErr instanceof Error ? lastErr.message : ""));
  const meshes = [];
  parts.forEach((p, b) => p.meshes.forEach((m, k) => {
    const idx = tri[b][k];
    if (!idx || !idx.length) return;
    const map = /* @__PURE__ */ new Map(), src = [];
    const local = idx.map((g) => {
      let v = map.get(g);
      if (v === void 0) {
        v = src.length;
        map.set(g, v);
        src.push(g);
      }
      return v;
    });
    const n = src.length, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    const bone = new Float32Array(n * 4), weight = new Float32Array(n * 4);
    src.forEach((g, i) => {
      pos.set(vvd.pos.subarray(g * 3, g * 3 + 3), i * 3);
      if (vvd.nor) nor.set(vvd.nor.subarray(g * 3, g * 3 + 3), i * 3);
      uv.set(vvd.uv.subarray(g * 2, g * 2 + 2), i * 2);
      if (vvd.bone && vvd.weight) {
        bone.set(vvd.bone.subarray(g * 4, g * 4 + 4), i * 4);
        weight.set(vvd.weight.subarray(g * 4, g * 4 + 4), i * 4);
      }
    });
    const name = texNames[skin0[m.material] !== void 0 ? skin0[m.material] : m.material] ?? "";
    const dirs = cd.length ? cd : [""];
    const paths = dirs.map((d) => `materials/${d && !d.endsWith("/") ? d + "/" : d}${name}.vmt`.replace(/\\/g, "/").toLowerCase().replace(/\/+/g, "/"));
    const indices = makeIndices(n, local);
    meshes.push({
      name: `body ${b} / mesh ${k}`,
      texture: name,
      materialPaths: paths,
      shader: "",
      vertexCount: n,
      pos,
      nor: vvd.nor ? nor : computeNormals(pos, indices),
      uv,
      bone,
      weight,
      indices,
      skinned: !!vvd.bone
    });
  }));
  if (!meshes.length) throw new Error("В Source-модели нет геометрии");
  return meshes;
}
function loadVtmb(mdl, vtxBuf, skin = 0) {
  const dv = new DataView(mdl), u8 = new Uint8Array(mdl), I = (o) => dv.getInt32(o, true), F = (o) => dv.getFloat32(o, true);
  if (I(0) !== 1414743113 || I(4) !== 2531) throw new Error("Не MDL v2531 (VTMB)");
  const nTex = I(292), oTex = I(296), nCd = I(300), oCd = I(304), nSkinRef = I(308), oSkin = I(316), nBody = I(320), oBody = I(324);
  const texNames = [];
  for (let i = 0; i < nTex; i++) {
    const o = oTex + i * 20;
    texNames.push(cstr(u8, o + I(o), 128));
  }
  const cd = [];
  for (let i = 0; i < nCd; i++) cd.push(cstr(u8, I(oCd + i * 4), 256).replace(/\\/g, "/").toLowerCase());
  const skin0 = [], fam = Math.max(0, Math.min(skin, I(312) - 1));
  for (let i = 0; i < nSkinRef; i++) skin0.push(dv.getInt16(oSkin + (fam * nSkinRef + i) * 2, true));
  const parts = [], chunks = [];
  let cum = 0;
  for (let b = 0; b < nBody; b++) {
    const bp = oBody + b * 16, nModels = I(bp + 4), mo = bp + I(bp + 12);
    if (!nModels) {
      parts.push({ meshes: [], vertBase: cum, cumBase: cum });
      continue;
    }
    const nMesh = I(mo + 136), oMesh = mo + I(mo + 140), numVerts = I(mo + 144), vOff = mo + I(mo + 148), type = I(mo + 156), meshes2 = [];
    const size = type === 0 ? 44 : type === 1 ? 12 : type === 2 ? 8 : 0;
    if (!size) throw new Error(`MDL v2531: тип вершин ${type} не поддерживается`);
    if (nMesh < 0 || nMesh > 4096 || numVerts < 0 || vOff + numVerts * size > mdl.byteLength) throw new Error("MDL v2531: неожиданная раскладка модели");
    for (let k = 0; k < nMesh; k++) {
      const o = oMesh + k * 60;
      meshes2.push({ material: I(o), numVertices: I(o + 8), vertexOffset: I(o + 12) });
    }
    parts.push({ meshes: meshes2, vertBase: cum, cumBase: cum });
    chunks.push({ off: vOff, n: numVerts, type, o: [F(mo + 160), F(mo + 164), F(mo + 168)], s: [F(mo + 172), F(mo + 176), F(mo + 180)] });
    cum += numVerts;
  }
  const pos = new Float32Array(cum * 3), nor = new Float32Array(cum * 3), uv = new Float32Array(cum * 2);
  const vb = vtmbBones(mdl), skinned = vb.length > 1 && chunks.some((c) => c.type === 0);
  const vbone = new Float32Array(cum * 4), vweight = new Float32Array(cum * 4);
  let g = 0, compact = false;
  for (const c of chunks)
    for (let i = 0; i < c.n; i++, g++) {
      if (c.type === 0) {
        const o = c.off + i * 44;
        for (let k = 0; k < 3; k++) {
          pos[g * 3 + k] = F(o + 12 + k * 4);
          nor[g * 3 + k] = F(o + 24 + k * 4);
        }
        const sw = u8[o] + u8[o + 1] + u8[o + 2] || 1;
        for (let k = 0; k < 3; k++) {
          const bi = dv.getInt16(o + 4 + k * 2, true);
          if (u8[o + k] && bi >= 0 && bi < vb.length) {
            vbone[g * 4 + k] = bi;
            vweight[g * 4 + k] = u8[o + k] / sw;
          }
        }
        if (!u8[o] && !u8[o + 1] && !u8[o + 2]) vweight[g * 4] = 1;
        uv[g * 2] = F(o + 36);
        uv[g * 2 + 1] = F(o + 40);
      } else if (c.type === 1) {
        const o = c.off + i * 12;
        compact = true;
        for (let k = 0; k < 3; k++) pos[g * 3 + k] = c.o[k] + dv.getUint16(o + k * 2, true) * c.s[k];
        uv[g * 2] = u8[o + 9] / 255;
        uv[g * 2 + 1] = u8[o + 11] / 255;
      } else {
        const o = c.off + i * 8;
        compact = true;
        for (let k = 0; k < 3; k++) pos[g * 3 + k] = c.o[k] + u8[o + k] / 255 * c.s[k];
        uv[g * 2] = u8[o + 5] / 255;
        uv[g * 2 + 1] = u8[o + 7] / 255;
      }
    }
  if (skinned) {
    let g2 = 0;
    for (const c of chunks) {
      if (c.type) for (let i = 0; i < c.n; i++) vweight[(g2 + i) * 4] = 1;
      g2 += c.n;
    }
  }
  const meshes = sourceMeshes(parts, { count: cum, pos, nor: compact ? null : nor, uv, ...skinned ? { bone: vbone, weight: vweight } : {} }, vtxBuf, texNames, skin0, cd);
  const info = [`VTMB MDL v2531: частей тела ${nBody}, мешей ${meshes.length}, треугольников ${sumTris(meshes)}, текстур ${nTex}, костей ${vb.length}`];
  if (!skinned) return { meshes, skeleton: null, motions: [], bounds: boundsOf(meshes), flipZ: false, defaultZUp: true, cameraYaw: Math.PI / 2, info };
  const sk = new NodeSkeleton(vtmbNodes(vb)), target = new Map(vb.map((b, i) => [b.name.toLowerCase(), i]));
  const motions = vtmbAnimList(mdl).map((d) => decodeVtmbAnim(mdl, d, vb, target));
  return { meshes, skeleton: sk, motions, bounds: skinnedBounds(sk, meshes), flipZ: false, defaultZUp: true, cameraYaw: Math.PI / 2, info };
}
function loadSource(mdl, vvdBuf, vtxBuf) {
  const dv = new DataView(mdl), u8 = new Uint8Array(mdl), I = (o) => dv.getInt32(o, true);
  if (I(0) !== 1414743113) throw new Error("Не Source MDL");
  const version = I(4);
  if (version < 44 || version > 49) throw new Error(`Source MDL v${version} пока не поддерживается (44–49)`);
  const nTex = I(204), oTex = I(208), nCd = I(212), oCd = I(216), nSkinRef = I(220), oSkin = I(228), nBody = I(232), oBody = I(236);
  const texNames = [];
  for (let i = 0; i < nTex; i++) {
    const o = oTex + i * 64;
    texNames.push(cstr(u8, o + I(o), 128));
  }
  const cd = [];
  for (let i = 0; i < nCd; i++) cd.push(cstr(u8, I(oCd + i * 4), 256).replace(/\\/g, "/").toLowerCase());
  const skin0 = [];
  for (let i = 0; i < nSkinRef; i++) skin0.push(dv.getInt16(oSkin + i * 2, true));
  const parts = [];
  let cum = 0;
  for (let b = 0; b < nBody; b++) {
    const bp = oBody + b * 16, nModels = I(bp + 4), mo = bp + I(bp + 12);
    if (!nModels) {
      parts.push({ meshes: [], vertBase: 0 });
      continue;
    }
    const nMesh = I(mo + 72), oMesh = mo + I(mo + 76), numVerts = I(mo + 80), vIdx = I(mo + 84), meshes2 = [];
    for (let k = 0; k < nMesh; k++) {
      const o = oMesh + k * 116;
      meshes2.push({ material: I(o), numVertices: I(o + 8), vertexOffset: I(o + 12) });
    }
    const base = vIdx % 48 === 0 ? vIdx / 48 : cum;
    parts.push({ meshes: meshes2, vertBase: base, cumBase: cum });
    cum += numVerts;
  }
  const vvd = parseVvd(vvdBuf);
  const meshes = sourceMeshes(parts, vvd, vtxBuf, texNames, skin0, cd);
  return {
    meshes,
    skeleton: null,
    motions: [],
    bounds: boundsOf(meshes),
    flipZ: false,
    defaultZUp: true,
    cameraYaw: Math.PI / 2,
    info: [`Source MDL v${version}: частей тела ${nBody}, мешей ${meshes.length}, треугольников ${sumTris(meshes)}`, "LOD 0, поза покоя. Скелет и анимации (sequences/.ani) — следующая часть."]
  };
}
async function loadSourceMdl(main, ctx) {
  const buf = await main.arrayBuffer(), dv = new DataView(buf);
  if (buf.byteLength < 8 || dv.getInt32(0, true) !== 1414743113) throw new Error("Не Source MDL (нет сигнатуры IDST)");
  const version = dv.getInt32(4, true), base = main.name.toLowerCase().replace(/\.mdl$/, "");
  if (version >= 44 && version <= 49) {
    const vvd = await ctx.sibling(base + ".vvd");
    let vtx = null;
    for (const s of [".dx90.vtx", ".dx80.vtx", ".sw.vtx", ".vtx"]) {
      vtx = await ctx.sibling(base + s);
      if (vtx) break;
    }
    if (!vvd || !vtx) throw new Error(`Для Source-модели нужны ${base}.vvd и ${base}.dx90.vtx рядом (выберите их вместе или откройте «Папку игры…»/VPK)`);
    return loadSource(buf, vvd, vtx);
  }
  if (version === 2531) {
    let vtx = null;
    const rel = main.path && /(^|\/)models\//.test(main.path) ? main.path.slice(main.path.search(/(^|\/)models\//)).replace(/^\//, "").replace(/\.mdl$/, "") : "";
    for (const s of [".dx80.vtx", ".dx7_2bone.vtx", ".vtx"]) {
      vtx = await ctx.sibling(base + s);
      if (!vtx && rel) {
        const r = await ctx.readPath(rel + s);
        if (r) vtx = r.slice().buffer;
      }
      if (vtx) break;
    }
    if (!vtx) throw new Error(`Для модели VTMB нужен ${base}.dx80.vtx рядом (выберите его вместе с .mdl или откройте папку игры)`);
    const model = loadVtmb(buf, vtx);
    if (model.skeleton) await vtmbIncludeMotions(model, buf, (p) => ctx.readPath(p));
    return model;
  }
  throw new Error(`Source MDL версии ${version} не поддерживается`);
}
async function loadMdlByPath(path, read, skin = 0, anims = false) {
  const ab = (u) => u ? u.byteOffset === 0 && u.byteLength === u.buffer.byteLength ? u.buffer : u.slice().buffer : null;
  const mdl = ab(await read(path));
  if (!mdl || mdl.byteLength < 8) return null;
  const v = new DataView(mdl).getInt32(4, true), base = path.replace(/\.mdl$/, "");
  const first = async (exts) => {
    for (const e of exts) {
      const b = ab(await read(base + e));
      if (b) return b;
    }
    return null;
  };
  if (v === 2531) {
    const vtx = await first([".dx80.vtx", ".dx7_2bone.vtx", ".vtx"]);
    if (!vtx) return null;
    const m = loadVtmb(mdl, vtx, skin);
    if (anims && m.skeleton) await vtmbIncludeMotions(m, mdl, read);
    return m;
  }
  if (v >= 44 && v <= 49) {
    const vvd = await first([".vvd"]), vtx = await first([".dx90.vtx", ".dx80.vtx", ".sw.vtx", ".vtx"]);
    return vvd && vtx ? loadSource(mdl, vvd, vtx) : null;
  }
  return null;
}
async function vtmbIncludeMotions(model, buf, read) {
  const vb = vtmbBones(buf), target = new Map(vb.map((b, i) => [b.name.toLowerCase(), i]));
  const seen = /* @__PURE__ */ new Set(), names = new Set(model.motions.map((m) => m.name.toLowerCase())), queue = vtmbIncludes(buf);
  let files = 0, missing = 0;
  const deltas = /* @__PURE__ */ new Set();
  vtmbAnimList(buf).forEach((d) => {
    if (d.flags & 16) {
      const m = model.motions.find((x) => x.name === d.name);
      if (m) deltas.add(m);
    }
  });
  let blends = 0;
  const addBlends = (ib, src, label) => {
    const descs = new Map(vtmbAnimList(ib).map((d) => [d.index, d]));
    for (const sq of vtmbSeqList(ib)) {
      const ds = sq.anims.map((i) => descs.get(i));
      if (ds.some((d) => !d)) continue;
      const first = ds[0], name = `${sq.name} ⇄ ${sq.params.map((p) => p.name).join(", ")}`;
      if (names.has(name.toLowerCase())) continue;
      names.add(name.toLowerCase());
      const stub = {
        kind: "node",
        name,
        tps: first.fps,
        chan: /* @__PURE__ */ new Map(),
        duration: Math.max(1, first.frames - 1) / first.fps,
        frames: first.frames,
        source: label,
        load: async () => {
          const cache = /* @__PURE__ */ new Map();
          const motions = ds.map((d) => {
            let mo = cache.get(d.index);
            if (!mo) cache.set(d.index, mo = decodeVtmbAnim(ib, d, src, target));
            return mo;
          });
          return { ...motions[0], name, blend: { motions, cols: sq.cols, rows: sq.rows, x: (sq.cols - 1) / 2, y: (sq.rows - 1) / 2, params: sq.params } };
        }
      };
      model.motions.push(stub);
      blends++;
    }
  };
  addBlends(buf, vb, "model");
  while (queue.length && seen.size < 64) {
    const path = queue.shift();
    if (seen.has(path)) continue;
    seen.add(path);
    const u = await read(path);
    if (!u) {
      missing++;
      continue;
    }
    const ib = u.byteOffset === 0 && u.byteLength === u.buffer.byteLength ? u.buffer : u.slice().buffer;
    if (ib.byteLength < 420 || new DataView(ib).getInt32(4, true) !== 2531) continue;
    files++;
    queue.push(...vtmbIncludes(ib));
    const src = vtmbBones(ib), label = path.split("/").pop().replace(/\.mdl$/, "");
    addBlends(ib, src, label);
    for (const d of vtmbAnimList(ib)) {
      const dup = names.has(d.name.toLowerCase()), name = dup ? `${d.name} (${label})` : d.name;
      if (names.has(name.toLowerCase())) continue;
      names.add(name.toLowerCase());
      const stub = {
        kind: "node",
        name,
        tps: d.fps,
        chan: /* @__PURE__ */ new Map(),
        duration: Math.max(1, d.frames - 1) / d.fps,
        frames: d.frames,
        source: label,
        load: async () => decodeVtmbAnim(ib, d, src, target)
      };
      model.motions.push(stub);
      if (d.flags & 16) deltas.add(stub);
    }
  }
  const rest = vb.map((b) => ({ t: b.pos, q: [b.q[3], b.q[0], b.q[1], b.q[2]] }));
  const plain = (m) => m.name.toLowerCase().replace(/ \(.*\)$/, "");
  const byName = /* @__PURE__ */ new Map();
  for (const m of model.motions) if (!byName.has(plain(m))) byName.set(plain(m), m);
  const isOverlay = (m) => deltas.has(m) || /_layer$/.test(plain(m));
  let layered = 0;
  for (const m of model.motions) {
    if (m.kind !== "node" || !isOverlay(m)) continue;
    const stem = plain(m).replace(/_(layer|delta)$/, ""), prefix = stem.split("_")[0];
    const base = [byName.get(`${prefix}_idle`), byName.get(stem)].find((x) => x && !isOverlay(x)) ?? pickIdle(model.motions.filter((x) => !isOverlay(x)));
    if (!base || base.kind !== "node") continue;
    const own = m.load ?? null, eager = { ...m };
    const mode = deltas.has(m) ? "add" : "fill";
    m.load = async () => {
      const top = own ? await own() : eager;
      const b = base.load && !base.chan.size ? await base.load() : base;
      return { ...vtmbCompose(b, top, mode, rest), name: m.name };
    };
    m.source = `${m.source && m.source !== "model" ? m.source + " · " : ""}${mode === "add" ? "+" : "поверх"} ${base.name}`;
    layered++;
  }
  if (files || missing) model.info.push(`Анимации: своих и общих ${model.motions.length} (include-моделей ${files}${missing ? `, не найдено ${missing}` : ""}); частичных и дельта-анимаций поверх стойки ${layered}; смешиваемых последовательностей ${blends}`);
}
function pickIdle(motions, wanted) {
  const order = [...motions.filter((m) => !/^pc|pcidles/i.test(m.source ?? "")), ...motions.filter((m) => /^pc|pcidles/i.test(m.source ?? ""))];
  const by = (f) => order.find((m) => f(m.name.toLowerCase().replace(/ \(.*\)$/, "")));
  const w = wanted?.toLowerCase().replace(/^@/, "");
  return (w && w !== "none" ? by((n) => n === w) : void 0) ?? by((n) => n === "idle01" || n === "idle" || n === "idle1") ?? by((n) => /^stance_.*idle_1$/.test(n)) ?? by((n) => /^idle/.test(n)) ?? by((n) => /(^|_)idle$/.test(n) && !/feed|layer/.test(n)) ?? order.find((m) => !m.source) ?? null;
}
async function bakePose(model, motion, t = 0) {
  const sk = model.skeleton;
  if (!sk) return model.meshes;
  let mo = motion;
  if (mo?.load && mo.kind === "node" && !mo.chan.size) mo = await mo.load();
  sk.pose(mo, t, false);
  const S = sk.skinV;
  return model.meshes.map((m) => {
    if (!m.skinned) return m;
    const n = m.vertexCount, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
    for (let v = 0; v < n; v++) {
      const x = m.pos[v * 3], y = m.pos[v * 3 + 1], z = m.pos[v * 3 + 2], a = m.nor[v * 3], b = m.nor[v * 3 + 1], c = m.nor[v * 3 + 2];
      for (let k = 0; k < 4; k++) {
        const w = m.weight[v * 4 + k];
        if (!w) continue;
        const M = S[m.bone[v * 4 + k]];
        pos[v * 3] += w * (M[0] * x + M[4] * y + M[8] * z + M[12]);
        pos[v * 3 + 1] += w * (M[1] * x + M[5] * y + M[9] * z + M[13]);
        pos[v * 3 + 2] += w * (M[2] * x + M[6] * y + M[10] * z + M[14]);
        nor[v * 3] += w * (M[0] * a + M[4] * b + M[8] * c);
        nor[v * 3 + 1] += w * (M[1] * a + M[5] * b + M[9] * c);
        nor[v * 3 + 2] += w * (M[2] * a + M[6] * b + M[10] * c);
      }
      const l = Math.hypot(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]) || 1;
      for (let k = 0; k < 3; k++) nor[v * 3 + k] /= l;
    }
    return { ...m, pos, nor, skinned: false };
  });
}
export {
  bakePose,
  loadMdlByPath,
  loadSource,
  loadSourceMdl,
  loadVtmb,
  pickIdle,
  vtmbIncludeMotions
};
//# sourceMappingURL=mdl.js.map
