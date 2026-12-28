(() => {
  const K = (globalThis.Kaizen ??= {});
  const { h } = K;

  K.registerFeature({
    id: 'connect',
    title: 'Connect',

    async render(root, { send, announce }) {
      const box = h('div', { class: 'text' });
      root.append(box);
      let timer;

      const download = (text) => {
        const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
        h('a', { href: url, download: 'kaizen-recording.json' }).click();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
      };

      const show = async () => {
        clearInterval(timer);
        const { on } = await send('recording:status');
        const { calls } = await send('recording:get');
        if (on) showRecording(calls.length);
        else if (calls.length) showResult(calls);
        else showIntro();
      };

      const showIntro = () => box.replaceChildren(
        h('p', {}, 'Kaizen needs to learn how this app loads rooms and menus. Record yourself ' +
          'using it once, then share the file with whoever is building Kaizen.'),
        h('p', {}, 'Sign-in details are never recorded. Emails and fields that look like ' +
          'people’s details are removed. The recording stays on this computer until you share it.'),
        h('div', { class: 'actions' },
          h('button', { class: 'primary', onclick: () => send('recording:start') },
            'Reload and start recording')),
      );

      const showRecording = (count) => {
        const counter = h('p', { class: 'summary', role: 'status' }, `Recording: ${count} calls`);
        box.replaceChildren(
          counter,
          h('ol', {},
            h('li', {}, 'Open room booking and look at two different floors.'),
            h('li', {}, 'Book a room you can cancel, then cancel it.'),
            h('li', {}, 'Open food booking and look at two different days.'),
            h('li', {}, 'Order a meal you want, or one you can cancel.')),
          h('div', { class: 'actions' },
            h('button', {
              class: 'primary',
              onclick: async () => {
                await send('recording:stop');
                show();
              },
            }, 'Stop recording')),
        );
        timer = setInterval(async () => {
          const status = await send('recording:status');
          counter.textContent = `Recording: ${status.count} calls`;
        }, 1000);
      };

      const showResult = (calls) => {
        const text = K.maskIds(JSON.stringify(calls, null, 2));
        box.replaceChildren(
          h('p', { class: 'summary' }, `${calls.length} calls recorded`),
          h('p', {}, 'Read through this before sharing. A name typed into a title or note can ' +
            'still be in it.'),
          h('pre', { class: 'preview', tabindex: 0 }, text),
          h('div', { class: 'actions' },
            h('button', { class: 'primary', onclick: () => download(text) }, 'Save file'),
            h('button', {
              class: 'plain',
              onclick: async () => {
                await send('recording:clear');
                announce('Recording deleted');
                show();
              },
            }, 'Delete recording')),
        );
      };

      await show();
      return () => clearInterval(timer);
    },
  });
})();
