(() => {
  const K = (globalThis.Kaizen ??= {});
  const { h } = K;

  K.registerFeature({
    id: 'connect',
    title: 'Diagnostics',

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
        h('p', {}, 'Developer diagnostics records the Power App requests needed to build and troubleshoot Kaizen integrations. ' +
          'It is not required for normal use. Record only the specific flow requested by the developer.'),
        h('p', {}, 'Authentication headers and sign-in calls are excluded, and personal-looking fields are masked. ' +
          'However, typed names or notes may remain. Inspect the recording carefully before sharing; it stays on this computer until you export or delete it.'),
        h('div', { class: 'actions' },
          h('button', { class: 'primary', onclick: () => send('recording:start') },
            'Start diagnostic recording')),
      );

      const showRecording = (count) => {
        const counter = h('p', { class: 'summary', role: 'status' }, `Recording: ${count} calls`);
        box.replaceChildren(
          counter,
          h('ol', {},
            h('li', {}, 'Open room booking and inspect at least two floors.'),
            h('li', {}, 'Do not create a real booking unless the developer explicitly asks; read-only browsing is enough for this capture.'),
            h('li', {}, 'Open food booking and inspect two different days.'),
            h('li', {}, 'Do not place or cancel a real meal order for diagnostics unless an approved test process is provided.')),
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
