function vmtBase(text) {
  return vmtKey(text, "$basetexture");
}
function vmtKey(text, key) {
  const k = key.replace(/\$/g, "\\$");
  const t = text.replace(/\/\/[^\r\n]*/g, "");
  const m = new RegExp(`(?:^|[\\s{])"?${k}"?[ \\t]+(?:"([^"\\r\\n]*)"|([^\\s"{}]+))`, "i").exec(t);
  return m ? (m[1] ?? m[2] ?? "").trim() : "";
}
function vmtInfo(text) {
  const shader = (/^\s*"?([\w.]+)"?/.exec(text.replace(/^\uFEFF/, "").replace(/^\s*\/\/.*$/gm, ""))?.[1] ?? "").toLowerCase();
  const on = (k) => {
    const v = vmtKey(text, k);
    return !!v && v !== "0";
  };
  return { shader, base: vmtBase(text), include: shader === "patch" ? vmtKey(text, "include") : "", alphaTest: on("$alphatest"), translucent: on("$translucent") || on("$additive") };
}
const matStem = (p) => p.replace(/\\/g, "/").toLowerCase().replace(/^\/+/, "").replace(/^materials\//, "").replace(/\.(vmt|vtf|tth)$/, "");
export {
  matStem,
  vmtBase,
  vmtInfo,
  vmtKey
};
//# sourceMappingURL=vmt.js.map
