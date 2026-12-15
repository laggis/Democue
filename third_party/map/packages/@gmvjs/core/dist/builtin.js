import { hasMagic } from "./binary.js";
import { openZip } from "./archives/zip.js";
import { findXisoBase, openXiso } from "./archives/xiso.js";
import { openCdImage, isRawCdImage } from "./archives/cdimage.js";
import { decodeDDS } from "./images/dds.js";
import { decodePCX } from "./images/pcx.js";
import { decodeTGA } from "./images/tga.js";
import { defineEngine } from "./plugin.js";
import { EN } from "./builtin-en.js";
const coreEngine = defineEngine({
  id: "core",
  title: "Общие форматы",
  i18n: { en: EN },
  archives: [
    {
      id: "zip",
      title: "ZIP (pk3, pk4, iwd, CryEngine .pak)",
      engine: "core",
      extensions: ["zip", "pk3", "pk4", "iwd", "pak"],
      sniff: (h) => hasMagic(h, "PK") || hasMagic(h, "PK") ? 1 : 0,
      // CryEngine .pak (Far Cry, Crysis, KCD) and id Tech pk3 / pk4 open by themselves in the "Game folder": only the ZIP central directory is read
      openFromFolder: (_h, name) => /\.(pak|pk3|pk4)$/i.test(name),
      open: (file) => openZip(file)
    },
    {
      // the volume descriptor lies 64 KB (and more) into the image, beyond the sniffed head: by extension, checked on opening
      id: "xiso",
      title: "Образ диска (.iso): Xbox / Xbox 360 (XDVDFS) или CD (ISO 9660)",
      engine: "core",
      extensions: ["iso"],
      sniff: (_h, name) => /\.iso$/i.test(name) ? 0.5 : 0,
      container: true,
      // an .iso without the Xbox descriptor is read as an ISO 9660 CD image
      open: async (file) => await findXisoBase(file) !== null ? openXiso(file) : openCdImage(file)
    },
    {
      // raw 2352-byte sector images of a .cue (PlayStation discs) and plain .img
      id: "cdimage",
      title: "Образ CD (.bin / .img с .cue, ISO 9660; PlayStation)",
      engine: "core",
      extensions: ["bin", "img"],
      companionExtensions: ["cue"],
      sniff: (h) => isRawCdImage(h) ? 1 : 0,
      container: true,
      open: (file) => openCdImage(file)
    }
  ],
  exporters: [
    {
      id: "obj",
      title: "OBJ + MTL (Blender, 3ds Max, любой 3D-редактор)",
      target: "obj",
      description: "Геометрия в bind-позе, UV, нормали и материалы с текстурами DDS — одним ZIP. Кости и анимации OBJ не хранит.",
      fields: [
        { id: "name", label: "Имя файла", type: "text", default: (_m, base) => base },
        { id: "scale", label: "Масштаб", type: "number", min: 0, step: 0.01, default: 1 }
      ],
      run: async (model, values, ctx) => (await import("./writers/obj.js")).exportObj(model, values, ctx)
    }
  ],
  codecs: [
    { id: "dds", extensions: ["dds"], decode: (b) => decodeDDS(b) },
    { id: "tga", extensions: ["tga"], decode: (b) => decodeTGA(b) },
    { id: "pcx", extensions: ["pcx"], decode: (b) => decodePCX(b) }
  ]
});
export {
  coreEngine
};
//# sourceMappingURL=builtin.js.map
