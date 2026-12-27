import { visualCheck } from './visual-check.mjs';

const journal = (p) =>
  p.evaluate(() => {
    const sheet = document.querySelector('#sheet');
    const sb = sheet.getBoundingClientRect();
    const linked = [
      ...sheet.querySelectorAll(
        '.journal-entries li:has(button.journal-project)',
      ),
    ];
    const pairs = linked.map((li) => {
      const date = li.querySelector('time').getBoundingClientRect();
      const link = li.querySelector('button').getBoundingClientRect();
      const wrapped = link.top >= date.bottom - 1;
      return {
        gap:
          Math.round(
            (wrapped ? link.top - date.bottom : link.left - date.right) * 10,
          ) / 10,
        wrapped,
        h: Math.round(link.height),
      };
    });
    const narrow = innerWidth <= 760;
    const reflows = sheet.scrollWidth === sheet.clientWidth;
    const fills = !narrow || Math.round(sb.width) === innerWidth;
    return {
      ok:
        linked.length === 8 &&
        pairs.every((p) => p.gap >= (p.wrapped ? 3.5 : 11.5) && p.h >= 24) &&
        reflows &&
        fills,
      count: linked.length,
      pairs,
      sw: sheet.scrollWidth,
      cw: sheet.clientWidth,
      sheetWidth: sb.width,
      fills,
      reflows,
    };
  });
const figures = (p) =>
  p.evaluate(() => {
    const f = document.querySelector('.sh-vis'),
      svg = f.querySelector('svg');
    return {
      ok:
        f.clientHeight >= f.scrollHeight - 1 &&
        svg.getBoundingClientRect().height > 80,
      visibleHeight: f.clientHeight,
      contentHeight: f.scrollHeight,
      svgHeight: Math.round(svg.getBoundingClientRect().height),
    };
  });
const filter = async (p) => {
  await p.locator('#vFilter').click();
  await p.locator('#fQuery').fill('suricata');
  await p.waitForFunction(
    () => document.querySelector('#fCount').textContent === '2 / 13',
  );
  return p.evaluate(() => {
    const listButton = document.querySelector('#vList');
    const clearButton = document.querySelector('#fClear');
    const list = listButton.getBoundingClientRect();
    const clear = clearButton.getBoundingClientRect();
    const visibleTarget = (el) => {
      const { left, right, top, bottom, width, height } =
        el.getBoundingClientRect();
      return (
        getComputedStyle(el).visibility === 'visible' &&
        left >= 0 &&
        top >= 0 &&
        right <= innerWidth &&
        bottom <= innerHeight &&
        width >= 44 &&
        height >= 44
      );
    };
    const targets = [...document.querySelectorAll('#fStatuses button')].filter(
      visibleTarget,
    ).length;
    return {
      ok:
        visibleTarget(listButton) &&
        list.right <= innerWidth - 2 &&
        visibleTarget(clearButton) &&
        clear.width >= 44 &&
        clear.height >= 44 &&
        targets === 7,
      listRight: Math.round(list.right),
      clear: [Math.round(clear.width), Math.round(clear.height)],
      targets,
    };
  });
};
const home = async (p) => {
  await p.locator('#vBoard').click();
  await p.locator('#zIn').click();
  await p.locator('#zHome').click();
  return p.evaluate(() => {
    const stage = document.querySelector('#stage').getBoundingClientRect();
    const core = document.querySelector('#nameCard').getBoundingClientRect();
    const zoom = document.querySelector('.zoomer').getBoundingClientRect();
    const scale = Number(document.querySelector('#world').style.getPropertyValue('--s'));
    const visible = (r) => r.left >= stage.left && r.right <= stage.right &&
      r.top >= stage.top && r.bottom <= zoom.top;
    const inFrame = [...document.querySelectorAll('#world .mod')]
      .filter(el => visible(el.getBoundingClientRect()))
      .map(el => el.dataset.key);
    const phone = innerWidth <= 760;
    const required = innerWidth < 1060 ? ['ids', 'haunted'] : ['ids', 'aur', 'haunted', 'trading'];
    return {
      ok: visible(core) && core.top - stage.top < 80 &&
        scale >= (phone ? 0.7 : 0.8) &&
        (phone || required.every(key => inFrame.includes(key))),
      spaceAboveCore: Math.round(core.top - stage.top),
      scale,
      inFrame,
    };
  });
};
const resume = (p) =>
  p.evaluate(() => {
    const targets = [
      ...document.querySelectorAll(
        '.toolbar .actions a,.contact a,.copy-email',
      ),
    ].map((el) => {
      const r = el.getBoundingClientRect();
      return [
        el.dataset.copyEmail === undefined
          ? el.textContent.trim()
          : 'Copy email',
        Math.round(r.width),
        Math.round(r.height),
        getComputedStyle(el).visibility === 'visible',
      ];
    });
    return {
      ok:
        document.documentElement.scrollWidth === innerWidth &&
        targets.length === 5 &&
        targets.every(([, w, h, visible]) => visible && w >= 24 && h >= 24),
      overflow: document.documentElement.scrollWidth - innerWidth,
      targets,
    };
  });

for (const [width, height] of [
  [320, 568],
  [390, 844],
  [716, 680],
  [760, 720],
  [761, 720],
  [1280, 720],
  [1440, 900],
]) {
  visualCheck(
    'Journal metadata spacing and reflow',
    { width, height, path: '/#journal' },
    journal,
  );
}
visualCheck(
  'Journal reflows with text spacing overrides',
  {
    width: 320,
    height: 568,
    path: '/#journal',
    spacing: true,
  },
  journal,
);

for (const [width, height] of [
  [390, 844],
  [768, 580],
  [1024, 768],
  [1280, 720],
  [1440, 900],
]) {
  visualCheck(
    'IDS detail diagram and caption fit their frame',
    { width, height, path: '/#ids' },
    figures,
  );
}
for (const [width, height] of [
  [320, 568],
  [390, 844],
  [430, 932],
]) {
  visualCheck(
    'Filter controls and clear target fit',
    { width, height, spacing: width === 320 },
    filter,
  );
}
for (const [width, height] of [
  [390, 844],
  [820, 1180],
  [1366, 768],
  [1920, 1080],
]) {
  visualCheck(
    'Board Home resets to a legible starting view with the top cards in frame',
    { width, height, touch: width <= 820 },
    home,
  );
}
for (const [width, height] of [
  [320, 568],
  [390, 844],
  [1280, 720],
]) {
  visualCheck(
    'Résumé contact targets fit the viewport',
    {
      width,
      height,
      path: '/resume',
      spacing: width === 320,
    },
    resume,
  );
}

visualCheck(
  'Toolkit diagram leaves space between the directory and notebook labels',
  { width: 1366, height: 768, path: '/#toolkit' },
  (page) => page.evaluate(() => {
    const labels = [...document.querySelectorAll('.sh-vis svg text')];
    const directory = labels.find(el => el.textContent.includes('1,103')).getBoundingClientRect();
    const notebook = labels.find(el => el.textContent === 'CASE NOTEBOOK').getBoundingClientRect();
    const gap = notebook.left - directory.right;
    return { ok: gap >= 8, gap };
  }),
);
