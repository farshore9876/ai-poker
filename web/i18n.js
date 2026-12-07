// 中英文切换（web/i18n.js）
// - 中文是原文，写在代码里；英文在 web/i18n-en.js 的 I18N_EN 里，按「中文原文」查。
// - 代码里拼出来要发给 AI 或朗读的文字，用 T('中文 {0}', 值) —— 中文模式原样填值，英文模式换成英文模板再填值。
// - 页面上的字不用改代码：英文模式下，页面每次变化后自动把能查到的中文换成英文（完全一样的句子，
//   或者带 {0} 占位的句子）。AI 自己说的话、玩家打的字不翻（带 data-noi18n 的元素和群聊气泡）。
// - 语言存在 localStorage['ai-poker-lang']，切换后刷新页面。
(function (root) {
  const KEY = 'ai-poker-lang';
  let lang = 'zh';
  try { if (root.localStorage && localStorage.getItem(KEY) === 'en') lang = 'en'; } catch (e) {}
  const HAN = /[一-鿿]/;
  const DICT = Object.create(null), TPL = Object.create(null), PATS = [];
  const fill = (s, a) => String(s).replace(/\{(\d+)\}/g, (m, i) => (a[i] === undefined ? m : a[i]));
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function load(map) {
    for (const k in map) {
      const v = map[k];
      TPL[k.replace(/\s+/g, ' ').trim()] = v;
      if (/\{\d+\}/.test(k)) {
        // 带占位的句子 → 正则：静态部分原样，占位换成 (.+?)
        const idx = []; let src = '^';
        k.split(/(\{\d+\})/).forEach(part => { const m = part.match(/^\{(\d+)\}$/); if (m) { idx.push(+m[1]); src += '([\\s\\S]*?)'; } else src += esc(part.replace(/\s+/g, ' ')).replace(/ /g, '\\s*'); });
        const fixed = k.replace(/\{\d+\}/g, '').length;
        if (fixed >= 2) PATS.push({ re: new RegExp(src + '$'), idx, en: v, fixed });
      } else DICT[k.replace(/\s+/g, ' ').trim()] = v;
    }
    PATS.sort((a, b) => b.fixed - a.fixed);
  }
  if (root.I18N_EN) load(root.I18N_EN);
  // 查一句：完全一样的先查，再按占位句子匹配；占位里的值如果本身也能查到（比如牌型、名字），一起换
  function tr(s) {
    if (lang !== 'en' || !s || !HAN.test(s)) return s;
    const t = s.replace(/\s+/g, ' ').trim();
    let out = DICT[t];
    if (out === undefined) {
      for (const p of PATS) {
        const m = t.match(p.re); if (!m) continue;
        const vals = []; p.idx.forEach((n, j) => { vals[n] = sub(m[j + 1]); });
        out = fill(p.en, vals); break;
      }
    }
    if (out === undefined) return s;
    const lead = s.match(/^\s*/)[0], tail = s.match(/\s*$/)[0];
    return lead + out + tail;
  }
  const sub = v => { if (!v || !HAN.test(v)) return v; const t = v.trim(); return DICT[t] !== undefined ? DICT[t] : tr(v); };
  // 代码里用：T('第 {0} 手开始', n)
  function T(zh, ...args) {
    if (lang !== 'en') return fill(zh, args);
    const k = zh.replace(/\s+/g, ' ').trim();
    const en = TPL[k];
    return fill(en !== undefined ? en : zh, args);
  }
  // 中英两份直接写在代码里时用：L('中文', 'English')
  const L = (zh, en) => (lang === 'en' ? en : zh);

  // ---- 页面自动翻译 ----
  const SKIP = 'script,style,textarea,input,[data-noi18n]';
  const ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
  function trNode(n) {
    if (n.nodeType === 3) { const v = n.nodeValue; if (HAN.test(v)) { const o = tr(v); if (o !== v) n.nodeValue = o; } return; }
    if (n.nodeType !== 1 || n.closest(SKIP)) return;
    for (const a of ATTRS) { const v = n.getAttribute(a); if (v && HAN.test(v)) { const o = tr(v); if (o !== v) n.setAttribute(a, o); } }
    if (n.tagName === 'INPUT' && (n.type === 'button' || n.type === 'submit') && HAN.test(n.value)) n.value = tr(n.value);
    const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
      acceptNode: x => (x.nodeType === 1 ? (x.matches(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP) : NodeFilter.FILTER_ACCEPT)
    });
    let x; while ((x = w.nextNode())) { const v = x.nodeValue; if (HAN.test(v)) { const o = tr(v); if (o !== v) x.nodeValue = o; } }
    n.querySelectorAll('[placeholder],[title],[aria-label],[alt]').forEach(el => {
      if (el.closest('[data-noi18n]')) return;
      for (const a of ATTRS) { const v = el.getAttribute(a); if (v && HAN.test(v)) { const o = tr(v); if (o !== v) el.setAttribute(a, o); } }
    });
  }
  function start() {
    if (lang !== 'en' || !root.document) return;
    document.documentElement.lang = 'en';
    if (HAN.test(document.title)) document.title = tr(document.title);
    trNode(document.body);
    new MutationObserver(ms => {
      for (const m of ms) {
        if (m.type === 'characterData') { const n = m.target; if (n.parentElement && !n.parentElement.closest(SKIP)) trNode(n); }
        else if (m.type === 'attributes') { if (!m.target.closest(SKIP)) trNode(m.target); }
        else m.addedNodes.forEach(n => { if (n.nodeType === 3 ? (n.parentElement && !n.parentElement.closest(SKIP)) : true) trNode(n); });
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  function set(l) { try { localStorage.setItem(KEY, l === 'en' ? 'en' : 'zh'); } catch (e) {} if (root.location) location.reload(); }
  root.I18N = { get lang() { return lang; }, get en() { return lang === 'en'; }, T, L, tr, set, start, load, fill };
  if (root.document) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start(); }
})(typeof window !== 'undefined' ? window : globalThis);
