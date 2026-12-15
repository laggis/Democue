import { readHead } from "./binary.js";
function hexDump(u8, width = 16) {
  const lines = [];
  for (let o = 0; o < u8.length; o += width) {
    const row = u8.subarray(o, o + width);
    const hex = Array.from(row, (b) => b.toString(16).padStart(2, "0")).join(" ").padEnd(width * 3 - 1);
    const txt = Array.from(row, (b) => b >= 32 && b < 127 ? String.fromCharCode(b) : ".").join("");
    lines.push(`${o.toString(16).padStart(4, "0")}  ${hex}  ${txt}`);
  }
  return lines.join("\n");
}
async function buildDiagnostics(d, headBytes = 64) {
  let head = new Uint8Array(0);
  try {
    head = await readHead(d.file, headBytes);
  } catch {
  }
  const size = typeof Blob !== "undefined" && d.file instanceof Blob ? d.file.size : void 0;
  return [
    `gmv ${d.appVersion ?? ""}`.trim(),
    `Файл: ${"path" in d.file && d.file.path || d.file.name}${size !== void 0 ? ` (${size} байт)` : ""}`,
    d.preset ? `Пресет: ${d.preset}` : "",
    d.format ? `Формат: ${d.format}` : "",
    `Ошибка: ${d.error}`,
    `Сигнатура: ${Array.from(head.subarray(0, 4), (b) => b >= 32 && b < 127 ? String.fromCharCode(b) : ".").join("")}`,
    `Заголовок (${head.length} байт):`,
    hexDump(head)
  ].filter(Boolean).join("\n");
}
export {
  buildDiagnostics,
  hexDump
};
//# sourceMappingURL=diagnostics.js.map
