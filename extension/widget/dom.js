(() => {
  const K = (globalThis.Kaizen ??= {});

  // h('button', { class: 'x', onclick: fn }, 'Label'). Text is always set as text, never HTML.
  K.h = (tag, props = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props ?? {})) {
      if (value === undefined || value === null || value === false) continue;
      if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
      else if (key === 'value') node.value = value;
      else node.setAttribute(key, value === true ? '' : value);
    }
    node.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
    return node;
  };

  // A row of buttons where one (or several, with `multiple`) can be on.
  K.chips = ({ label, options, selected, multiple = false, onchange }) => {
    let current = selected;
    const isOn = (value) => (multiple ? current.includes(value) : current === value);
    const buttons = options.map(([value, text]) =>
      K.h(
        'button',
        {
          type: 'button',
          class: 'chip',
          'aria-pressed': String(isOn(value)),
          onclick: () => {
            if (multiple) {
              current = isOn(value) ? current.filter((v) => v !== value) : [...current, value];
            } else {
              current = value;
            }
            buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(isOn(options[i][0]))));
            onchange(current);
          },
        },
        text,
      ),
    );
    return K.h('div', { class: 'chips', role: 'group', 'aria-label': label }, buttons);
  };
})();
