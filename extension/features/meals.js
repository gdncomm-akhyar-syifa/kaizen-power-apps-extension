(() => {
  const K = (globalThis.Kaizen ??= {});
  const { h, chips } = K;
  const { isoDate, range, label } = K.dates;

  const RANGES = [['this', 'This week'], ['next', 'Next week'], ['fortnight', 'Next 2 weeks']];
  const WEEKDAYS = [[0, 'Mon'], [1, 'Tue'], [2, 'Wed'], [3, 'Thu'], [4, 'Fri'], [5, 'Sat'], [6, 'Sun']];
  const plural = (n) => `${n} ${n === 1 ? 'meal' : 'meals'}`;

  K.registerFeature({
    id: 'meals',
    title: 'Meals',
    needs: 'meals',

    async render(root, { source, prefs, announce }) {
      const state = {
        range: await prefs.get('meals.range', 'next'),
        weekdays: await prefs.get('meals.weekdays', [0, 1, 2, 3, 4]),
        category: await prefs.get('meals.category', null),
        overrides: {},
        days: [],
        failed: {},
      };
      const category = h('select', {
        onchange: () => {
          state.category = category.value;
          prefs.set('meals.category', state.category);
          state.overrides = {};
          show();
        },
      });
      const list = h('div', { class: 'results' });
      const order = h('button', { class: 'primary', onclick: () => submit() });
      const footer = h('div', { class: 'sticky' }, order);
      let latest = 0;

      const plan = () => K.buildMealPlan(state);

      const load = async () => {
        const run = ++latest;
        order.disabled = true;
        try {
          const days = await source.listDays(range(state.range, isoDate(new Date())));
          if (run !== latest) return;
          state.days = days;
        } catch (error) {
          if (run !== latest) return;
          state.days = [];
          footer.hidden = true;
          list.replaceChildren(
            h('p', { class: 'bad' }, `Could not load the menu: ${error.message}`),
            h('button', { class: 'plain', onclick: load }, 'Try again'),
          );
          return;
        }
        const names = [...new Set(state.days.flatMap((d) => d.options.map((o) => o.category)))];
        if (names.length && !names.includes(state.category)) state.category = names[0];
        category.replaceChildren(...names.map((name) => h('option', { value: name }, name)));
        category.value = state.category;
        show();
      };

      const show = () => {
        const entries = plan();
        const count = entries.filter((e) => e.status === 'order').length;
        footer.hidden = !entries.length;
        order.disabled = !count;
        order.textContent = count ? `Order ${plural(count)}` : 'Nothing to order';
        list.replaceChildren(
          ...(entries.length
            ? entries.map((entry, i) => dayRow(state.days[i], entry))
            : [h('p', {}, 'There is no menu for these days yet.')]),
        );
      };

      const dayRow = (day, entry) => {
        const dish = day.options.find((o) => o.id === entry.optionId);
        const fixed = { ordered: `Ordered: ${dish?.name ?? 'meal'}`, closed: 'Ordering has closed' };
        const select = h('select', {
          'aria-label': `Meal for ${label(day.date)}`,
          onchange: () => {
            state.overrides[day.date] = select.value || null;
            delete state.failed[day.date];
            show();
          },
        },
        h('option', { value: '' }, 'No meal'),
        day.options.map((o) => h('option', { value: o.id }, `${o.name} (${o.category})`)));
        select.value = entry.optionId ?? '';

        const problem = state.failed[day.date]
          ? `Not ordered: ${state.failed[day.date]}`
          : entry.status === 'noMatch' && `No ${state.category} option this day`;
        return h('div', { class: 'row meal' },
          h('strong', {}, label(day.date)),
          h('div', {},
            fixed[entry.status] ?? select,
            problem && h('span', { class: 'detail bad' }, problem)));
      };

      const submit = async () => {
        const entries = plan();
        root.inert = true;
        order.textContent = 'Ordering…';
        const results = await K.submitMealPlan(entries, (meal) => source.orderMeal(meal));
        root.inert = false;

        const bad = results.filter((r) => !r.ok);
        state.failed = Object.fromEntries(bad.map((r) => [r.date, r.error]));
        const done = plural(results.length - bad.length);
        announce(
          (source.isDemo ? `Sample only: ${done} not really ordered` : `Ordered ${done}`) +
            (bad.length ? `, ${bad.length} failed` : ''),
        );
        await load();
      };

      root.append(
        h('div', { class: 'controls' },
          chips({
            label: 'Days to plan',
            options: RANGES,
            selected: state.range,
            onchange: (value) => {
              state.range = value;
              prefs.set('meals.range', value);
              load();
            },
          }),
          h('label', { class: 'field' }, 'Fill every day with', category),
          chips({
            label: 'Weekdays to order for',
            options: WEEKDAYS.slice(0, 5),
            selected: state.weekdays,
            multiple: true,
            onchange: (weekdays) => {
              state.weekdays = weekdays;
              prefs.set('meals.weekdays', weekdays);
              show();
            },
          })),
        list,
        footer,
      );
      await load();
    },
  });
})();
