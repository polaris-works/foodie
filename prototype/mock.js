// Mockup only: the panel that sets theme, hand, language and window size. Every page loads it.
// The choice is kept in localStorage, so it follows you from page to page and into the frame.
(() => {
  const KEY = 'foodie.mock';
  // One preset per width class of the app: phone < 600, foldable 600-839, tablet 840-1023, desktop >= 1024.
  const VIEWPORTS = {
    phone: { w: 390, h: 844 },
    foldable: { w: 700, h: 900 },
    tablet: { w: 900, h: 1200 },
    desktop: { w: 1440, h: 900 },
  };
  const GROUPS = {
    theme: ['system', 'light', 'dark'],
    hand: ['right', 'left'],
    lang: ['en', 'es'],
    viewport: ['window', ...Object.keys(VIEWPORTS)],
  };
  const read = () => { try { return { theme: 'system', hand: 'right', lang: 'en', viewport: 'window', ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return {}; } };
  const write = (state) => localStorage.setItem(KEY, JSON.stringify(state));

  const apply = () => {
    const state = read();
    for (const name of ['theme', 'hand']) document.documentElement.dataset[name] = state[name];
    return state;
  };
  apply();
  // Inside the frame the outer page owns the panel.
  const framed = window.top !== window;
  import('./i18n.js');
  let shownLang = read().lang;
  addEventListener('storage', (event) => {
    if (event.key !== KEY) return;
    if (read().lang !== shownLang) return location.reload();
    apply();
    if (!framed) render();
  });
  if (framed) return;

  const css = document.createElement('style');
  css.textContent = `
.mock{position:fixed;left:8px;bottom:8px;z-index:1000;font:12px/1.3 ui-monospace,Menlo,Consolas,monospace;color:#eee;background:#1b1b1a;border:1px solid #3d3d3a;border-radius:8px;box-shadow:0 8px 24px rgb(0 0 0/.4);padding:6px 8px;display:grid;gap:4px}
.mock summary{cursor:pointer;color:#aaa;min-height:0}
.mock .mg{display:flex;gap:4px;align-items:center}
.mock .mg>span{width:62px;color:#999}
.mock button{all:unset;font:inherit;color:inherit;background:#2a2a28;border:1px solid #3d3d3a;border-radius:4px;padding:2px 6px;cursor:pointer}
.mock button[aria-pressed=true]{background:#eee;color:#111}
.vp-stage{position:fixed;inset:0;z-index:999;display:grid;place-items:center;background:repeating-conic-gradient(#d8d6d1 0 25%,#ecebe8 0 50%) 0 0/16px 16px}
.vp-box{position:relative;overflow:hidden;box-shadow:0 10px 30px rgb(0 0 0/.35)}
.vp-box iframe{position:absolute;top:0;left:0;border:0;transform-origin:0 0}`;
  document.head.append(css);

  const panel = document.createElement('details');
  panel.className = 'mock';
  panel.open = sessionStorage.getItem(KEY) === "open";
  panel.addEventListener("toggle", () => sessionStorage.setItem(KEY, panel.open ? "open" : ""));
  document.body.append(panel);

  let stage = null;
  const showViewport = (key) => {
    const size = VIEWPORTS[key];
    if (!size) { stage?.remove(); stage = null; return; }
    if (!stage) {
      stage = document.createElement('div');
      stage.className = 'vp-stage';
      stage.innerHTML = '<div class="vp-box"><iframe title="The page at a simulated window size"></iframe></div>';
      document.body.append(stage);
      stage.querySelector('iframe').src = location.href;
    }
    const scale = Math.min(1, (innerWidth - 24) / size.w, (innerHeight - 24) / size.h);
    const box = stage.querySelector('.vp-box');
    const frame = box.querySelector('iframe');
    Object.assign(frame.style, { width: `${size.w}px`, height: `${size.h}px`, transform: `scale(${scale})` });
    Object.assign(box.style, { width: `${Math.round(size.w * scale)}px`, height: `${Math.round(size.h * scale)}px` });
  };
  addEventListener('resize', () => showViewport(read().viewport));

  function render() {
    const state = read();
    panel.innerHTML = '<summary>mockup</summary>' + Object.entries(GROUPS).map(([name, values]) =>
      `<div class="mg"><span>${name}</span>${values.map((v) => `<button type="button" data-g="${name}" data-v="${v}" aria-pressed="${state[name] === v}">${v}</button>`).join('')}</div>`).join('');
    showViewport(state.viewport);
  }
  panel.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-g]');
    if (!button) return;
    write({ ...read(), [button.dataset.g]: button.dataset.v });
    if (read().lang !== shownLang) return location.reload();
    apply();
    render();
  });
  render();
})();
