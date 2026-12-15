const EN = { groups: {}, presets: {}, exporters: {} };
function registerTexts(e) {
  const t = e.i18n?.en;
  if (!t) return;
  Object.assign(EN.groups, t.groups);
  Object.assign(EN.presets, t.presets);
  Object.assign(EN.exporters, t.exporters);
}
let locale = "ru";
function setLocale(l) {
  locale = l;
}
function getLocale() {
  return locale;
}
const MSG = {
  "session.readingArchive": { ru: "Чтение архива {name}…", en: "Reading archive {name}…" },
  "session.archiveError": { ru: "Ошибка архива: {error}", en: "Archive error: {error}" },
  "session.archives": { ru: "Архивов: {n}", en: "Archives: {n}" },
  "session.archivesSkipped": { ru: "Архивов: {n}; пропущено файлов: {k} ({list})", en: "Archives: {n}; files skipped: {k} ({list})" },
  "session.indexing": { ru: "Индексация папки: файлов {n}", en: "Indexing folder: {n} files" },
  "session.folderTextures": { ru: "Индексация текстур папки…", en: "Indexing folder textures…" },
  "session.findArchives": { ru: "Поиск архивов в папке…", en: "Looking for archives in the folder…" },
  "session.loadingName": { ru: "Загрузка {name}…", en: "Loading {name}…" },
  "session.companions": { ru: "Запомнено: {list} — теперь выберите сами архивы", en: "Remembered: {list} — now choose the archives themselves" },
  "session.folder": { ru: "Папка «{name}»: файлов {n}", en: 'Folder "{name}": {n} files' },
  "session.dict": { ru: "{id} {name}: текстур {n}", en: "{id} {name}: {n} textures" },
  "session.dictErrors": { ru: ", ошибок {n} ({first})", en: ", {n} errors ({first})" },
  "session.dictError": { ru: "Ошибка {id}: {error}", en: "{id} error: {error}" },
  "session.noModel": { ru: "Нет файла модели, подходящего под выбранный формат", en: "No model file matches the selected format" },
  "session.loading": { ru: "Загрузка…", en: "Loading…" },
  "session.loaded": { ru: "Загружено: {name}", en: "Loaded: {name}" },
  "session.error": { ru: "Ошибка: {error}", en: "Error: {error}" },
  "session.noMotionModel": { ru: "Сначала загрузите модель, поддерживающую внешние анимации", en: "Load a model that supports external animations first" },
  "session.motionsAdded": { ru: "Добавлено анимаций: {n} ({name})", en: "Animations added: {n} ({name})" },
  "session.motionError": { ru: "Ошибка анимации: {error}", en: "Animation error: {error}" },
  "tex.noFile": { ru: "нет файла", en: "no file" },
  "tex.error": { ru: "ошибка: {error}", en: "error: {error}" },
  "tex.normalNoFile": { ru: "N нет файла", en: "N no file" },
  "tex.pbrFactors": { ru: " (множители)", en: " (factors)" },
  "scene.model": { ru: "Модель", en: "Model" },
  "scene.geometry": { ru: "Геометрия уровня", en: "Level geometry" },
  "scene.objects": { ru: "Объекты", en: "Objects" },
  "scene.otherObjects": { ru: "объекты", en: "objects" },
  "scene.mesh": { ru: "меш {i}", en: "mesh {i}" },
  "scene.meshes": { ru: "{n} меш.", en: "{n} meshes" },
  "scene.tris": { ru: "{n} тр.", en: "{n} tris" }
};
function tr(key, params = {}) {
  const m = MSG[key];
  const s = m ? m[locale] : key;
  return s.replace(/\{(\w+)\}/g, (_, k) => params[k] !== void 0 ? String(params[k]) : `{${k}}`);
}
function presetText(p) {
  const en = locale === "en" ? EN.presets[p.id] : void 0;
  return {
    title: en?.title ?? p.title,
    hint: en?.hint ?? p.hint ?? "",
    group: locale === "en" ? EN.groups[p.group] ?? p.group : p.group,
    archiveLabel: en?.archiveLabel ?? p.ui?.archiveLabel,
    motionLabel: en?.motionLabel ?? p.ui?.motionLabel
  };
}
function engineTitle(e, id = "") {
  if (!e) return id;
  return locale === "en" && e.i18n?.en?.title || e.title;
}
function exporterText(x) {
  const en = locale === "en" ? EN.exporters[x.id] : void 0;
  return {
    title: en?.title ?? x.title,
    description: en?.description ?? x.description,
    field: (f) => {
      const e = en?.fields?.[f.id];
      return { label: e?.label ?? f.label, hint: e?.hint ?? f.hint, placeholder: e?.placeholder ?? f.placeholder };
    }
  };
}
export {
  engineTitle,
  exporterText,
  getLocale,
  presetText,
  registerTexts,
  setLocale,
  tr
};
//# sourceMappingURL=i18n.js.map
