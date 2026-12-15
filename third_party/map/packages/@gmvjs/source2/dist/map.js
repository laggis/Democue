import { boundsOf } from "@gmvjs/core/geometry";
import { LevelBuilder } from "@gmvjs/core/levelbuilder";
import { modelMeshes, embeddedDraws } from "./mesh.js";
import { readResource, kvObj, kvStr, kvArr, kvNums, kvNum } from "./resource.js";
const strip = (p) => p.toLowerCase().replace(/\\/g, "/").replace(/_c$/, "");
const compiled = (p) => strip(p) + "_c";
const COLOR_KEYS = ["g_tColor", "g_tColor1", "g_tLayer1Color", "g_tColorA", "g_tColorB", "g_tLayer2Color", "g_tColor2"];
const HIDDEN_SHADER = /^(tools_|sky|csgo_effects|spritecard|visualize|csgo_black_unlit)/;
async function materialInfo(path, ctx, cache) {
  const key = compiled(path);
  let p = cache.get(key);
  if (!p) {
    p = (async () => {
      const u8 = await ctx.readPath(key);
      if (!u8) return null;
      const d = kvObj(readResource(u8).kv("DATA"));
      if (!d) return null;
      const shader = kvStr(d.m_shaderName).replace(/\.vfx$/, "");
      const tex = /* @__PURE__ */ new Map();
      for (const t of kvArr(d.m_textureParams)) {
        const o = kvObj(t);
        if (o) tex.set(kvStr(o.m_name), kvStr(o.m_pValue));
      }
      const ints = /* @__PURE__ */ new Map();
      for (const t of kvArr(d.m_intParams)) {
        const o = kvObj(t);
        if (o) ints.set(kvStr(o.m_name), kvNum(o.m_nValue));
      }
      const color = COLOR_KEYS.map((k) => tex.get(k)).find((v) => v) ?? "";
      return {
        color: color ? compiled(color) : "",
        shader,
        alphaTest: !!(ints.get("F_ALPHA_TEST") || ints.get("F_TRANSLUCENT") || ints.get("F_OVERLAY") || ints.get("F_DECAL_TEXTURE")),
        hidden: HIDDEN_SHADER.test(shader) || !!ints.get("F_ADDITIVE_BLEND")
      };
    })().catch(() => null);
    cache.set(key, p);
  }
  return p;
}
const isToolMat = (m) => /^(materials\/)?tools\//i.test(m);
async function applyMaterials(meshes, ctx, cache) {
  await Promise.all(meshes.map(async (m) => {
    const mp = m.materialPaths?.[0];
    if (!mp) return;
    if (isToolMat(mp)) {
      m.defaultHidden = true;
      return;
    }
    const mi = await materialInfo(mp, ctx, cache);
    if (!mi) return;
    m.shader = mi.shader;
    m.material = mi.color || mp;
    if (mi.color) m.materialPaths = [mi.color, mp];
    if (mi.alphaTest) m.alphaTest = true;
    if (mi.hidden) m.defaultHidden = true;
  }));
}
function from3x4(r) {
  return [r[0], r[4], r[8], 0, r[1], r[5], r[9], 0, r[2], r[6], r[10], 0, r[3], r[7], r[11], 1];
}
function angleMatrix(ang, org, sc = [1, 1, 1]) {
  const r = Math.PI / 180, [p, y, rl] = [ang[0] * r, ang[1] * r, ang[2] * r];
  const sp = Math.sin(p), cp = Math.cos(p), sy = Math.sin(y), cy = Math.cos(y), sr = Math.sin(rl), cr = Math.cos(rl);
  const [a, b, c] = [sc[0] ?? 1, sc[1] ?? 1, sc[2] ?? 1];
  return [
    cp * cy * a,
    cp * sy * a,
    -sp * a,
    0,
    (sr * sp * cy - cr * sy) * b,
    (sr * sp * sy + cr * cy) * b,
    sr * cp * b,
    0,
    (cr * sp * cy + sr * sy) * c,
    (cr * sp * sy - sr * cy) * c,
    cr * cp * c,
    0,
    org[0],
    org[1],
    org[2],
    1
  ];
}
const isIdentity = (M) => M.every((v, i) => Math.abs(v - (i % 5 === 0 ? 1 : 0)) < 1e-6);
async function loadVmdl(main, ctx) {
  const res = readResource(await main.arrayBuffer());
  const name = main.name.replace(/\.vmdl_c$/i, "");
  const meshes = await modelMeshes(res, name, (p) => ctx.readPath(compiled(p)));
  if (!meshes.length) throw new Error(`${main.name}: в модели нет сеток (или они в неподдерживаемом формате)`);
  await applyMaterials(meshes, ctx, /* @__PURE__ */ new Map());
  const d = kvObj(res.kv("DATA")) ?? {};
  const info = [`Source 2 · ${kvStr(d.m_name) || main.name}`, `сеток: ${meshes.length}, треугольников: ${meshes.reduce((s, m) => s + m.indices.length / 3, 0)}`];
  const vis = meshes.filter((m) => !m.defaultHidden);
  const { modelSkeleton, nmSkeletonBones, readNmClip } = await import("./anim.js");
  const sk = modelSkeleton(d);
  if (!sk) {
    for (const m of meshes) {
      m.skinned = false;
      m.bone = new Float32Array(0);
      m.weight = new Float32Array(0);
    }
    return { meshes, skeleton: null, motions: [], bounds: boundsOf(vis.length ? vis : meshes), defaultZUp: true, cameraYaw: 0, info };
  }
  for (const m of meshes) if (!m.skinned) {
    m.skinned = true;
    m.bone = new Float32Array(m.vertexCount * 4);
    m.weight = new Float32Array(m.vertexCount * 4).map((_, i) => i % 4 ? 0 : 1);
  }
  const boneIndex = new Map(sk.names.map((n, i) => [n, i]));
  info.push(`костей: ${sk.names.length}`);
  const nmSkels = /* @__PURE__ */ new Map();
  const nmBones = (path) => {
    const key = strip(path);
    let p = nmSkels.get(key);
    if (!p) {
      p = ctx.readPath(key + "_c").then((u8) => u8 ? nmSkeletonBones(u8) : null);
      nmSkels.set(key, p);
    }
    return p;
  };
  const clipMotion = async (u8, label, source) => {
    const clip = readNmClip(u8);
    const bones = await nmBones(clip.skeleton) ?? [];
    if (!bones.length) throw new Error(`нет скелета ${clip.skeleton}_c`);
    const m = clip.motion(bones, boneIndex, label);
    if (!m.chan.size) throw new Error(`анимация для другого скелета (${clip.skeleton})`);
    return { ...m, source };
  };
  const clips = /* @__PURE__ */ new Set();
  const graphs = res.refs.filter((r) => /\.vnmgraph$/i.test(r));
  const seenGraphs = /* @__PURE__ */ new Set();
  for (let depth = 0; depth < 3 && graphs.length; depth++) {
    const next = [];
    for (const g of graphs) {
      const key = strip(g);
      if (seenGraphs.has(key)) continue;
      seenGraphs.add(key);
      const u8 = await ctx.readPath(key + "_c");
      if (!u8) continue;
      for (const r of readResource(u8).refs) {
        if (/\.vnmclip$/i.test(r)) clips.add(strip(r));
        else if (/\.vnmgraph$/i.test(r)) next.push(r);
      }
    }
    graphs.splice(0, graphs.length, ...next);
  }
  const motions = [...clips].sort().map((path) => {
    const label = path.replace(/^animation\/anims\//, "").replace(/\.vnmclip$/, "");
    return {
      kind: "node",
      name: label,
      tps: 30,
      chan: /* @__PURE__ */ new Map(),
      duration: 0,
      source: "model",
      load: async () => {
        const u8 = await ctx.readPath(path + "_c");
        if (!u8) throw new Error(`нет ${path}_c`);
        return clipMotion(u8, label, "model");
      }
    };
  });
  if (seenGraphs.size) info.push(`анимаций в графах: ${motions.length} (читаются при выборе)`);
  const { skinnedBounds } = await import("@gmvjs/core/geometry");
  return {
    meshes,
    skeleton: sk.skeleton,
    motions,
    bounds: skinnedBounds(sk.skeleton, vis.length ? vis : meshes),
    defaultZUp: true,
    cameraYaw: 0,
    info,
    loadMotions: async (f) => [await clipMotion(new Uint8Array(await f.arrayBuffer()), f.name.replace(/\.vnmclip_c$/i, ""), f.name)]
  };
}
const CUBE = [
  ["+x", (s, t) => [1, 1 - 2 * t, 1 - 2 * s]],
  ["-x", (s, t) => [-1, 1 - 2 * t, 2 * s - 1]],
  ["+y", (s, t) => [2 * s - 1, 1, 2 * t - 1]],
  ["-y", (s, t) => [2 * s - 1, -1, 1 - 2 * t]],
  ["+z", (s, t) => [2 * s - 1, 1 - 2 * t, 1]],
  ["-z", (s, t) => [1 - 2 * s, 1 - 2 * t, -1]]
];
async function skyCube(matPath, read, b) {
  const mu8 = await read(matPath);
  if (!mu8) return [];
  const d = kvObj(readResource(mu8).kv("DATA"));
  let tex = "", bias = 0;
  for (const t of kvArr(d?.m_textureParams)) {
    const o = kvObj(t);
    if (kvStr(o?.m_name) === "g_tSkyTexture") tex = kvStr(o?.m_pValue);
  }
  for (const t of kvArr(d?.m_floatParams)) {
    const o = kvObj(t);
    if (kvStr(o?.m_name) === "g_flBrightnessExposureBias") bias = kvNum(o?.m_flValue);
  }
  const tu8 = tex ? await read(tex) : null;
  if (!tu8) return [];
  const { vtexMip } = await import("./texture.js");
  const { decodeBC6H, bc6hToRGBA8 } = await import("@gmvjs/core/images/bc6h");
  const m = vtexMip(tu8, 1024);
  if (m.info.format !== 19 || !(m.info.flags & 16)) return [];
  const faceBytes = (m.w + 3 >> 2) * (m.h + 3 >> 2) * 16;
  const c = [0, 1, 2].map((k) => (b.min[k] + b.max[k]) / 2);
  const R = 1.5 * Math.hypot(b.max[0] - c[0], b.max[1] - c[1], b.max[2] - c[2]) || 1e3;
  return CUBE.map(([name, dir], k) => {
    const rgba = bc6hToRGBA8(decodeBC6H(m.src, m.so + k * faceBytes, m.w, m.h), 2 ** bias * 0.55);
    const uv = [0, 0, 1, 0, 1, 1, 0, 1], pos = new Float32Array(12), nor = new Float32Array(12);
    for (let i = 0; i < 4; i++) {
      const d3 = dir(uv[i * 2], uv[i * 2 + 1]);
      for (let a = 0; a < 3; a++) {
        pos[i * 3 + a] = c[a] + R * d3[a];
        nor[i * 3 + a] = -dir(0.5, 0.5)[a];
      }
    }
    return {
      name: `небо · ${name}`,
      texture: `${strip(tex)}#${name}`,
      image: { width: m.w, height: m.h, rgba, name: `sky${name}` },
      vertexCount: 4,
      pos,
      nor,
      uv: Float32Array.from(uv),
      bone: new Float32Array(0),
      weight: new Float32Array(0),
      indices: Uint16Array.from([0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]),
      skinned: false,
      defaultHidden: true
    };
  });
}
const HIDDEN_CLASS = /^(trigger_|func_buyzone|func_bomb_target|func_hostage_rescue|func_clip|func_nav|func_ladder|env_|info_|light_|point_|logic_|path_|cs_|post_processing|team_|skybox_reference)/;
async function loadVmap(main, ctx) {
  const head = readResource(await main.arrayBuffer());
  let worldPath = "";
  let world;
  if (/\.vwrld_c$/i.test(main.name)) {
    world = head;
    worldPath = strip(main.path ?? main.name);
  } else {
    const ref = head.refs.find((r) => /\.vwrld$/i.test(r));
    const stem = strip(main.path ?? main.name).replace(/\.vmap$/, "");
    worldPath = ref ? strip(ref) : stem + "/world.vwrld";
    const u8 = await ctx.readPath(worldPath + "_c") ?? await ctx.readPath(stem.replace(/^.*?(maps\/)/, "$1") + "/world.vwrld_c");
    if (!u8) throw new Error(`Не найден ${worldPath}_c — откройте карту из её VPK (maps/<карта>.vpk)`);
    world = readResource(u8);
  }
  const wd = kvObj(world.kv("DATA")) ?? {};
  const info = [`Source 2 · ${worldPath.replace(/\/world\.vwrld$/, "")}`];
  const read = (p) => ctx.readPath(compiled(p));
  const B = new LevelBuilder();
  const protos = /* @__PURE__ */ new Map();
  const matCache = /* @__PURE__ */ new Map();
  const missing = /* @__PURE__ */ new Set();
  let objects = 0, fragments = 0;
  const modelProto = async (path, label) => {
    const key = strip(path);
    if (protos.has(key)) return protos.get(key);
    let pr = null, read_ = false;
    try {
      const u8 = await read(key);
      if (u8) {
        const parts = await modelMeshes(readResource(u8), key.split("/").pop(), read);
        read_ = parts.length > 0 || !readResource(u8).blocks.some((b) => b.type === "MDAT" || b.type === "MVTX" || b.type === "MBUF");
        await applyMaterials(parts, ctx, matCache);
        const vis = parts.filter((p) => !p.defaultHidden);
        if (vis.length) pr = { pi: B.proto(key, vis, label, (q) => `${label} · ${q.texture}`), parts: vis };
      }
    } catch {
    }
    if (!pr && !read_) missing.add(key);
    protos.set(key, pr);
    return pr;
  };
  for (const node of kvArr(wd.m_worldNodes)) {
    const prefix = strip(kvStr(kvObj(node)?.m_worldNodePrefix));
    const u8 = await read(prefix + ".vwnod");
    if (!u8) {
      missing.add(prefix + ".vwnod");
      continue;
    }
    const nd = kvObj(readResource(u8).kv("DATA")) ?? {};
    for (const so of kvArr(nd.m_sceneObjects)) {
      const o = kvObj(so);
      const path = kvStr(o.m_renderableModel);
      if (!path) continue;
      const pr = await modelProto(path, "world");
      if (!pr) continue;
      const rows = kvArr(o.m_vTransform).flatMap((r) => kvNums(r));
      const M = rows.length === 12 ? from3x4(rows) : angleMatrix([0, 0, 0], [0, 0, 0]);
      B.place(pr.pi, pr.parts, M, path.split("/").pop().replace(/\.vmdl$/, ""), "world");
      objects++;
    }
    for (const ag of kvArr(nd.m_aggregateSceneObjects)) {
      const a = kvObj(ag);
      const path = kvStr(a.m_renderableModel);
      const u8m = path ? await read(path) : null;
      if (!u8m) {
        if (path) missing.add(strip(path));
        continue;
      }
      const res = readResource(u8m);
      const draws = embeddedDraws(res, 0, path.split("/").pop().replace(/\.vmdl$/, ""));
      if (!draws) {
        missing.add(strip(path));
        continue;
      }
      await applyMaterials(draws.filter((d) => !!d), ctx, matCache);
      const frags = kvArr(a.m_aggregateMeshes).map((f) => kvObj(f));
      if (frags.length && !("m_nDrawCallIndex" in frags[0])) continue;
      const transforms = kvArr(a.m_fragmentTransforms).map((t) => kvNums(t));
      const comb = /* @__PURE__ */ new Map();
      for (const f of frags) {
        const s = kvNum(f.m_nLODSetupIndex, -1);
        comb.set(s, (comb.get(s) ?? 0) | kvNum(f.m_nLODGroupMask));
      }
      let ti = 0;
      for (const f of frags) {
        const M = f.m_bHasTransform ? transforms[ti++]?.length === 12 ? from3x4(transforms[ti - 1]) : null : null;
        const mask = kvNum(f.m_nLODGroupMask), all = comb.get(kvNum(f.m_nLODSetupIndex, -1)) ?? 0;
        if (mask && all && (mask & (all & -all)) === 0) continue;
        const dm = draws[kvNum(f.m_nDrawCallIndex)];
        if (!dm || dm.defaultHidden) continue;
        const key = strip(path) + "#" + kvNum(f.m_nDrawCallIndex);
        let pr = protos.get(key);
        if (pr === void 0) {
          pr = { pi: B.proto(key, [dm], "world", (q) => `world · ${q.texture}`), parts: [dm] };
          protos.set(key, pr);
        }
        if (!pr) continue;
        B.place(pr.pi, pr.parts, M && !isIdentity(M) ? M : angleMatrix([0, 0, 0], [0, 0, 0]), key.split("/").pop(), "world");
        fragments++;
      }
    }
  }
  let ents = 0, sunKV = null, skyMat = "";
  for (const lump of kvArr(wd.m_entityLumps)) {
    const u8 = await read(kvStr(lump));
    if (!u8) continue;
    const ed = kvObj(readResource(u8).kv("DATA")) ?? {};
    for (const ev of kvArr(ed.m_entityKeyValues)) {
      const v = kvObj(kvObj(kvObj(ev)?.keyValues3Data)?.values);
      if (!v) continue;
      const cls = kvStr(v.classname), model = kvStr(v.model);
      if (cls === "light_environment" && !sunKV) sunKV = v;
      if (cls === "env_sky" && !skyMat && v.StartDisabled !== true) skyMat = kvStr(v.skyname);
      if (!model || HIDDEN_CLASS.test(cls)) continue;
      if (kvNum(v.renderamt, 255) === 0 || v.StartDisabled === true) continue;
      const pr = await modelProto(model, cls.startsWith("prop_") ? "prop" : "entity");
      if (!pr) continue;
      B.place(pr.pi, pr.parts, angleMatrix(kvNums(v.angles), kvNums(v.origin).concat([0, 0, 0]).slice(0, 3), kvNums(v.scales).length === 3 ? kvNums(v.scales) : [1, 1, 1]), kvStr(v.targetname) || model.split("/").pop(), cls);
      ents++;
    }
  }
  B.missingUV2 = [-1, -1];
  const meshes = B.build();
  if (!meshes.length) throw new Error("В карте не найдено видимой геометрии (нужен VPK карты: maps/<карта>.vpk)");
  let lightmap = null;
  const li = kvObj(wd.m_worldLightingInfo);
  if (li && li.m_bHasLightmaps === true) {
    const maps = kvArr(li.m_lightMaps).map((p) => strip(kvStr(p)));
    const irrPath = maps.find((p) => /\/irradiance\.vtex$/.test(p)), shPath = maps.find((p) => /direct_light_shadows\.vtex$/.test(p));
    const irr = irrPath ? await read(irrPath) : null;
    if (irr) {
      const sh = shPath ? await read(shPath) : null;
      const sv = sunKV ? kvObj(sunKV) : null;
      const sun = sv ? (await import("./lightmap.js")).sunOf(kvNums(sv.angles), kvNums(sv.color), kvNum(sv.brightness, 1) * kvNum(sv.brightnessscale, 1), parseInt(kvStr(sv.bakedshadowindex, "0"), 10) || kvNum(sv.bakedshadowindex)) : null;
      const sc = kvNums(li.m_vLightmapUvScale);
      try {
        lightmap = (await import("./lightmap.js")).bakeLightmap(meshes, [sc[0] ?? 1, sc[1] ?? 1], irr, sh, sun);
      } catch (e) {
        info.push("освещение не прочитано: " + e.message);
      }
      if (lightmap) info.push(`освещение: ${lightmap.width}×${lightmap.height - 4}${sun ? ", солнце" : ""}${sh ? " с тенями" : ""}`);
    }
  }
  if (!lightmap) for (const m of meshes) delete m.uv2;
  if (skyMat) {
    try {
      const sky = await skyCube(skyMat, read, boundsOf(meshes));
      for (const m of sky) {
        if (lightmap) {
          const [u, v] = (await import("./lightmap.js")).unlitUV(lightmap);
          m.uv2 = new Float32Array(8).map((_, k) => k & 1 ? v : u);
        }
        meshes.push(m);
      }
      info.push(sky.length ? `небо: ${skyMat.split("/").pop()} — куб «небо · …», по умолчанию скрыт` : `небо: ${skyMat} не прочитано`);
    } catch (e) {
      info.push("небо не прочитано: " + e.message);
    }
  }
  info.push(`объектов: ${objects}, фрагментов: ${fragments}, сущностей с моделями: ${ents}`, `треугольников: ${B.tris}, материалов: ${meshes.length}`);
  if (missing.size) info.push(`не найдено/не прочитано: ${missing.size} (${[...missing].slice(0, 3).join(", ")}${missing.size > 3 ? "…" : ""})`);
  return { meshes, instances: B.scene, skeleton: null, motions: [], bounds: boundsOf(meshes), defaultZUp: true, cameraYaw: 0, info, ...lightmap ? { lightmap } : {} };
}
export {
  loadVmap,
  loadVmdl
};
//# sourceMappingURL=map.js.map
