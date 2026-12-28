// Features are the tabs in the widget. Sources are where a feature gets its data.
// Adding a tool = one new file that calls registerFeature, plus a line in manifest.json.
(() => {
  const K = (globalThis.Kaizen ??= {});
  const features = [];
  const sources = [];

  // feature: { id, title, needs?, render(root, ctx) }
  K.registerFeature = (feature) => {
    if (features.some((f) => f.id === feature.id)) {
      throw new Error(`Feature "${feature.id}" is already registered`);
    }
    features.push(feature);
  };
  K.features = () => [...features];

  // source: { provides, isDemo?, ...methods }. A real source always wins over a demo one.
  K.registerSource = (source) => sources.push(source);
  K.sourceFor = (kind) => {
    const matches = sources.filter((s) => s.provides === kind);
    return matches.find((s) => !s.isDemo) ?? matches[0] ?? null;
  };
})();
