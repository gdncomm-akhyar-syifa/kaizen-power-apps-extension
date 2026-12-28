// Sample menus, used until a real source that provides 'meals' is registered.
(() => {
  const K = (globalThis.Kaizen ??= {});
  const { addDays, weekday } = K.dates;

  const DISHES = {
    Regular: ['Chicken rice', 'Beef noodles', 'Grilled fish', 'Fried rice', 'Chicken curry'],
    Vegetarian: ['Tofu bowl', 'Vegetable curry', 'Tempeh rice', 'Mushroom noodles', 'Gado-gado'],
    Healthy: ['Chicken salad', 'Poke bowl', 'Soba salad', 'Steamed fish', 'Quinoa bowl'],
  };
  const orders = new Map();

  K.registerSource({
    provides: 'meals',
    isDemo: true,
    async listDays({ from, to }) {
      const days = [];
      for (let date = from; date <= to; date = addDays(date, 1)) {
        const day = weekday(date);
        if (day > 4) continue;
        days.push({
          date,
          options: Object.entries(DISHES).map(([category, names]) => ({
            id: `${date}-${category}`,
            name: names[day],
            category,
          })),
          orderedId: orders.get(date) ?? null,
        });
      }
      return days;
    },
    async orderMeal({ date, optionId }) {
      orders.set(date, optionId);
    },
  });
})();
