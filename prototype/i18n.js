// Mockup only: shows a page in another language. The pages are written in English; this swaps each text and label
// for the same entry of src/locales/<lang>.js, the catalogs the app uses (serve.mjs serves them as i18n/). Text with no catalog entry stays English
// and is listed in the console: a new wording needs its keys when it is ported.
const lang = (() => { try { return JSON.parse(localStorage.getItem('foodie.mock'))?.lang ?? 'en'; } catch { return 'en'; } })();

if (lang !== 'en') {
  const [{ default: en }, { default: target }] = await Promise.all([import('./i18n/en.js'), import(`./i18n/${lang}.js`)]);
  const plural = new Intl.PluralRules(lang);
  const exact = new Map();
  const templates = [];
  const escape = (text) => text.replace(/[.*+?^$()|[\]\\]/g, '\\$&');

  for (const [key, source] of Object.entries(en)) {
    const wanted = target[key] ?? source;
    for (const form of typeof source === 'string' ? [source] : [source.one, source.other]) {
      if (!form.includes('{')) { if (!exact.has(form)) exact.set(form, typeof wanted === 'string' ? wanted : wanted.other); continue; }
      // A form of placeholders only (`{name}`) would match every text and hide the missing ones.
      if (!/[A-Za-z]/.test(form.replace(/\{\w+\}/g, ''))) continue;
      const pattern = new RegExp(`^${escape(form).replace(/\\?\{(\w+)\\?\}/g, '(?<$1>.+?)')}$`);
      templates.push({ pattern, wanted });
    }
  }

  const fill = (wanted, params) => {
    const text = typeof wanted === 'string' ? wanted : wanted[plural.select(Number(params.count))] ?? wanted.other;
    return text.replace(/\{(\w+)\}/g, (_, name) => params[name] ?? `{${name}}`);
  };


  const missing = new Set();
  const translate = (text) => {
    const core = text.trim();
    if (!core || !/[A-Za-z]/.test(core)) return text;
    // A separator the app puts before a text (` · 0 bought`) is kept as it is.
    const [, lead, body] = /^([·•\s]*)(.*)$/s.exec(core);
    let out = exact.get(body);
    if (out === undefined) {
      for (const { pattern, wanted } of templates) {
        const match = pattern.exec(body);
        if (!match) continue;
        const params = Object.fromEntries(Object.entries(match.groups ?? {}).map(([k, v]) => [k, exact.get(v) ?? v]));
        out = fill(wanted, params);
        break;
      }
    }
    if (out === undefined) { missing.add(body); return text; }
    return text.replace(core, lead + out);
  };

  // A route of app.js swaps parts of the page and fires `mock:render` on each new part.
  const localize = (root) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (node) => (node.parentElement.closest('.mock, script, style') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    for (let node = walker.nextNode(); node; node = walker.nextNode()) node.nodeValue = translate(node.nodeValue);
    const labelled = '[aria-label], [placeholder], [title], [alt]';
    for (const element of [root, ...root.querySelectorAll(labelled)].filter((el) => el.matches(labelled))) {
      if (element.closest('.mock')) continue;
      for (const name of ['aria-label', 'placeholder', 'title', 'alt']) {
        const value = element.getAttribute(name);
        if (value) element.setAttribute(name, translate(value));
      }
    }
  };
  localize(document.body);
  document.dispatchEvent(new Event('mock:localized'));
  document.addEventListener('mock:render', (event) => localize(event.target));
  document.documentElement.lang = lang;
  if (missing.size > 0) console.info(`prototype i18n: ${missing.size} text(s) with no catalog entry in ${lang}:`, [...missing]);
}
