const defineEngine = (e) => e;
function pickGames(engine, ...ids) {
  const base = engine.base ?? engine;
  const games = (base.games ?? []).filter((g) => ids.includes(g.id));
  const missing = ids.filter((id) => !games.some((g) => g.id === id));
  if (missing.length) throw new Error(`gmv: в движке ${base.id} нет пресетов ${missing.join(", ")}`);
  const used = new Set(games.flatMap((g) => g.formats));
  return { ...base, base, games, formats: (base.formats ?? []).filter((f) => used.has(f.id)) };
}
export {
  defineEngine,
  pickGames
};
//# sourceMappingURL=plugin.js.map
