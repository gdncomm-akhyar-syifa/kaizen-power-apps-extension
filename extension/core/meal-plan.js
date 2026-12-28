(() => {
  const K = (globalThis.Kaizen ??= {});

  // days: [{ date, options: [{ id, name, category }], orderedId?, closed? }]
  // overrides: { [date]: optionId | null }, where null means "no meal that day"
  K.buildMealPlan = ({ days, weekdays, category, overrides = {} }) =>
    days.map((day) => {
      if (day.orderedId) return { date: day.date, status: 'ordered', optionId: day.orderedId };
      if (day.closed) return { date: day.date, status: 'closed', optionId: null };

      if (day.date in overrides) {
        const chosen = day.options.find((o) => o.id === overrides[day.date]);
        return { date: day.date, status: chosen ? 'order' : 'skip', optionId: chosen?.id ?? null };
      }
      if (!weekdays.includes(K.dates.weekday(day.date))) {
        return { date: day.date, status: 'skip', optionId: null };
      }
      const match = day.options.find((o) => o.category === category);
      // Flagged rather than quietly swapped for some other dish.
      return { date: day.date, status: match ? 'order' : 'noMatch', optionId: match?.id ?? null };
    });

  // Orders one day at a time. A failed day does not stop the others.
  K.submitMealPlan = async (plan, orderMeal) => {
    const results = [];
    for (const { date, optionId } of plan.filter((p) => p.status === 'order')) {
      try {
        await orderMeal({ date, optionId });
        results.push({ date, ok: true });
      } catch (error) {
        results.push({ date, ok: false, error: error.message });
      }
    }
    return results;
  };
})();
