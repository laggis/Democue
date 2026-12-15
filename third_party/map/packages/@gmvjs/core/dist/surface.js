import { baseName } from "./binary.js";
function surfaceCandidates(diffuse) {
  if (!diffuse) return [];
  const p = diffuse.replace(/\\/g, "/"), dir = p.slice(0, p.lastIndexOf("/") + 1);
  const stem = baseName(p).replace(/\.(dds|tga|png|jpe?g|paa|pac|pct|vtf|bmp|pcx|gif|webp|wal|xbt)$/i, "").toLowerCase().replace(/_(d|diff|diffuse|albedo|basecolor|base_color|color|col|c|co|b\.color)$/, "");
  const at = (s) => dir + stem + s;
  const ch = (map, channel) => ({ map, channel });
  return [
    { ao: ch(at("_orm"), 0), roughness: ch(at("_orm"), 1), metallic: ch(at("_orm"), 2), source: "_orm" },
    // glTF / UE
    { roughness: ch(at("_rma"), 0), metallic: ch(at("_rma"), 1), ao: ch(at("_rma"), 2), source: "_rma" },
    { metallic: ch(at("_mra"), 0), roughness: ch(at("_mra"), 1), ao: ch(at("_mra"), 2), source: "_mra" },
    { roughness: ch(at("_roughness"), 0), metallic: ch(at("_metallic"), 0), ao: ch(at("_ao"), 0), source: "_roughness" },
    { roughness: ch(at("_rough"), 0), metallic: ch(at("_metal"), 0), source: "_rough" },
    { specular: ch(at("_smdi"), 1), gloss: ch(at("_smdi"), 2), source: "Arma _smdi" }
  ];
}
const KEYS = ["ao", "roughness", "gloss", "metallic", "specular"];
function surfaceMaps(s) {
  return [...new Set(KEYS.map((k) => s[k]?.map).filter((m) => !!m && !m.startsWith("#")))];
}
function composeSurface(s, images) {
  let w = 1, h = 1;
  for (const img of images.values()) if (img.width * img.height > w * h) {
    w = img.width;
    h = img.height;
  }
  const out = new Uint8Array(w * h * 4);
  const rf = Math.round(255 * Math.min(1, Math.max(0, s.roughnessFactor ?? 1))), mf = Math.round(255 * Math.min(1, Math.max(0, s.metallicFactor ?? 1)));
  const sample = (ref, x, y) => {
    const img = ref ? ref.image ?? images.get(ref.map) : void 0;
    if (!ref || !img?.rgba) return null;
    const sx = Math.min(img.width - 1, x * img.width / w | 0), sy = Math.min(img.height - 1, y * img.height / h | 0);
    return img.rgba[(sy * img.width + sx) * 4 + ref.channel];
  };
  const hasRough = !!(s.roughness || s.gloss), hasMetal = !!s.metallic;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      const ao = sample(s.ao, x, y), r = sample(s.roughness, x, y), g = sample(s.gloss, x, y), m = sample(s.metallic, x, y), sp = sample(s.specular, x, y);
      out[o] = ao ?? 255;
      out[o + 1] = r !== null ? r * rf / 255 : g !== null ? 255 - g : hasRough ? rf : s.roughnessFactor !== void 0 ? rf : 153;
      out[o + 2] = m !== null ? m * mf / 255 : hasMetal ? mf : s.metallicFactor !== void 0 ? mf : 0;
      out[o + 3] = sp ?? (s.specularFactor !== void 0 ? Math.round(255 * Math.min(1, Math.max(0, s.specularFactor))) : 128);
    }
  return { width: w, height: h, rgba: out };
}
export {
  composeSurface,
  surfaceCandidates,
  surfaceMaps
};
//# sourceMappingURL=surface.js.map
