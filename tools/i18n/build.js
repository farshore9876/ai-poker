// 把 dict/*.txt（中文 ||| 英文）合成 web/i18n-en.js，并核对每条是不是真的出现在代码里
const fs = require('fs'), path = require('path');
process.chdir(__dirname);
const want = new Set();
for (const f of ['index.html', 'engine.js']) for (const x of require(`./${f}.json`)) want.add(x.key);
// T('…') 的第一个参数也算「在代码里」
const tKeys = [];
for (const f of ['../../web/index.html', '../../web/engine.js', '../../web/talk.js', '../../web/lore.js']) {
  if (!fs.existsSync(f)) continue;
  const src = fs.readFileSync(f, 'utf8'), re = /\bT\(\s*'((?:[^'\\]|\\.)*)'/g; let m;
  while ((m = re.exec(src))) { const k = m[1].replace(/\\n/g, '\n').replace(/\\(.)/g, '$1').replace(/\s+/g, ' ').trim(); if (/[一-鿿]/.test(k)) { tKeys.push([path.basename(f), k]); want.add(k); } }
}
const dict = {}; const bad = [];
for (const f of fs.readdirSync('dict').sort()) for (const line of fs.readFileSync('dict/' + f, 'utf8').split('\n')) {
  if (!line.trim()) continue; const i = line.indexOf(' ||| '); if (i < 0) { bad.push(f + ': ' + line.slice(0, 40)); continue; }
  const zh = line.slice(0, i).trim(), en = line.slice(i + 5).replace(/\r$/, ''); // 英文开头的空格保留（比如「（全下）」→「 (all-in)」）
  if (!want.has(zh) && !f.startsWith('x')) bad.push('不在代码里：' + zh.slice(0, 50));
  dict[zh] = en.replace(/\\n/g, '\n'); // 英文里可以写 \\n 换行
}
const miss = [...want].filter(k => !(k in dict));
// T('中文…') 的第一个参数必须和词典的键一字不差，不然英文模式会退回中文
const tMiss = tKeys.filter(([, k]) => !(k in dict)).map(([f, k]) => f + ': ' + k);
fs.writeFileSync(process.argv[2] || path.join(__dirname, '../../web/i18n-en.js'),
  '// 英文词典：中文原文 → 英文。由 tools 生成后手动维护也可以；{0} {1} 是占位，顺序可以换。\n' +
  'var I18N_EN = ' + JSON.stringify(dict, null, 0).replace(/","/g, '",\n"') + ';\nif (typeof module !== "undefined") module.exports = I18N_EN;\n');
console.log('词条', Object.keys(dict).length, '；对不上', bad.length, '；还没翻', miss.length, '；T() 缺键', tMiss.length);
if (bad.length) console.log(bad.slice(0, 30).join('\n'));
if (tMiss.length) console.log('T() 的键词典里没有：\n' + tMiss.join('\n'));
if (process.argv[3]) console.log('还没翻：\n' + miss.filter(k => require('./index.html.json').some(x => x.key === k)).join('\n'));
