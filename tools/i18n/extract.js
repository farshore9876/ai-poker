// 从 index.html 抽出所有界面上会显示的中文片段（去掉注释）。模板字符串按 HTML 标签切开，${} 变成 {0} {1}…
// 需要 typescript：npm i -g typescript（或 NODE_PATH 指到全局 node_modules）
const ts = require('typescript');
const fs = require('fs');
const HAN = /[一-鿿]/;
const file = process.argv[2], out = process.argv[3];
const src = fs.readFileSync(file, 'utf8');
const items = new Map(); // key -> {kind, lines:Set}
const add = (key, kind, line) => { key = key.replace(/\s+/g, ' ').trim(); if (!HAN.test(key)) return; const it = items.get(key) || { kind, lines: new Set() }; it.lines.add(line); items.set(key, it); };
// 把一段模板文本（含 \u0001 占位）按标签切开
const splitHTML = (text, kind, line) => {
  text.replace(/<!--[\s\S]*?-->/g, ' ').split(/<[^>]*>/).forEach(seg => {
    // 属性里的中文：title="..." placeholder="..." aria-label="..."
    add(seg.replace(/\u0001/g, '\u0001'), seg.includes('\u0001') ? 'pat' : kind, line);
  });
  const attrRe = /(?:title|placeholder|aria-label|alt|data-tip|label)=["']([^"']*)["']/g; let m;
  while ((m = attrRe.exec(text))) add(m[1], m[1].includes('\u0001') ? 'pat' : 'attr', line);
};
const isJS = /\.js$/.test(file);
let scripts = [];
if (isJS) scripts.push({ code: src, base: 0 });
else {
  const re = /<script(?![^>]*src)[^>]*>([\s\S]*?)<\/script>/g; let m;
  while ((m = re.exec(src))) scripts.push({ code: m[1], base: m.index + m[0].indexOf(m[1]) });
  // HTML 本体（去掉 script 和 style）
  let html = src.replace(/<script[\s\S]*?<\/script>/g, s => s.replace(/[^\n]/g, ' ')).replace(/<style[\s\S]*?<\/style>/g, s => s.replace(/[^\n]/g, ' '));
  html.split('\n').forEach((ln, i) => { if (HAN.test(ln)) splitHTML(ln, 'html', i + 1); });
}
const lineOf = pos => src.slice(0, pos).split('\n').length;
for (const { code, base } of scripts) {
  const sf = ts.createSourceFile('x.js', code, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const visit = n => {
    const ln = lineOf(base + n.getStart(sf));
    const isTArg = n.parent && ts.isCallExpression(n.parent) && n.parent.expression.getText(sf) === 'T' && n.parent.arguments[0] === n;
    if (isTArg) { if (HAN.test(n.text)) add(n.text, 'str', ln); } // T('…') 的键：整句一条，不按标签切
    else if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) { if (HAN.test(n.text)) splitHTML(n.text, /</.test(n.text) ? 'html' : 'str', ln); }
    else if (ts.isTemplateExpression(n)) {
      let t = n.head.text; n.templateSpans.forEach(sp => { t += '\u0001' + sp.literal.text; });
      if (HAN.test(t)) splitHTML(t, 'tpl', ln);
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
}
const list = [...items].map(([k, v]) => {
  let n = 0; const key = k.replace(/\u0001/g, () => `{${n++}}`);
  return { key, kind: v.kind, lines: [...v.lines].slice(0, 4) };
});
fs.writeFileSync(out, JSON.stringify(list, null, 0));
const by = {}; list.forEach(x => by[x.kind] = (by[x.kind] || 0) + 1);
console.log(file, '片段', list.length, JSON.stringify(by), '汉字', list.reduce((s, x) => s + (x.key.match(/[一-鿿]/g) || []).length, 0));
