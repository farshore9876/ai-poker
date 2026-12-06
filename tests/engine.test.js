const E = require('../web/engine.js');
const assert = (c, m) => { if (!c) { throw new Error('FAIL: ' + m); } };
const ev = s => E.best7(s.split(' '));
// evaluator
const cases = [
  ['As Ks Qs Js Ts 2d 3c', '皇家同花顺'], ['5h 4h 3h 2h Ah Kd Kc', '同花顺'], ['9c 9d 9h 9s 2d 3c 4h', '四条'],
  ['Kc Kd Kh 2s 2d 3c 4h', '葫芦'], ['2h 7h 9h Jh Kh Ad Ac', '同花'], ['Ad 2c 3h 4s 5d Kc Kh', '顺子'],
  ['7c 7d 7h As 2d 9c 4h', '三条'], ['7c 7d 9h 9s 2d Jc 4h', '两对'], ['7c 7d 9h Ks 2d Jc 4h', '一对'], ['7c 3d 9h Ks 2d Jc 4h', '高牌']
];
for (const [h, n] of cases) assert(ev(h).name === n, h + ' => ' + ev(h).name);
assert(E.cmp(ev('As Ad Kc 7h 2d 3c 9s').score, ev('As Ad Qc 7h 2d 3c 9s').score) > 0, 'kicker');
assert(E.cmp(ev('6s 5d 4c 3h 2d Kc 9s').score, ev('Ad 5d 4c 3h 2d Kc 9s').score) > 0, 'wheel lower');
assert(E.cmp(ev('Ks Kd 2c 2h Qd 3c 9s').score, ev('Ks Kd 2c 2h Jd 3c 9s').score) > 0, 'two pair kicker');
assert(E.cmp(ev('As Kd Qc Jh 9d 3c 2s').score, ev('As Kd Qc Jh 8d 3c 2s').score) > 0, 'high card');
console.log('evaluator ok');

// 规则：全下不够一次完整加注时，已经行动过的人只能跟或弃；完整加注后才能再加注
{
  const seats = ['A', 'B', 'C'].map(n => ({ id: n, name: n, kind: 'bot' }));
  const g = E.newGame({ seats, stack: 2000 }); E.startHand(g);
  while (g.street === 'preflop') E.act(g, { type: E.legal(g).canCheck ? 'check' : 'call' });
  E.act(g, { type: 'raise', amount: 100 }); E.act(g, { type: 'call' });
  const c = g.players[g.toAct]; c.chips = 150; E.act(g, { type: 'allin' });
  const L1 = E.legal(g); assert(!L1.canRaise && L1.capped, '短全下后先下注的人不能再加注');
  E.act(g, { type: 'raise', amount: 900 }); assert(g.street === 'flop' && g.currentBet === 150, '被限制时加注按跟注处理');
  const g2 = E.newGame({ seats, stack: 2000 }); E.startHand(g2);
  while (g2.street === 'preflop') E.act(g2, { type: E.legal(g2).canCheck ? 'check' : 'call' });
  E.act(g2, { type: 'raise', amount: 100 }); E.act(g2, { type: 'call' }); E.act(g2, { type: 'raise', amount: 300 });
  assert(E.legal(g2).canRaise, '完整加注后可以再加注');
  console.log('short all-in rule ok');
}

// parser
const L = { canCheck: false, callAmt: 40, canRaise: true, minTo: 100, maxTo: 1960, isBet: false };
const p = t => E.parseReply(t, L);
assert(p('动作：加注到 300\n台词：来吧').action.amount === 300, 'raise parse');
assert(p('动作：加注到 300\n台词：来吧').talk === '来吧', 'talk');
assert(p('**动作：** 跟注').action.type === 'call', 'call');
assert(p('动作：弃牌').action.type === 'fold', 'fold');
assert(p('动作：全下').action.type === 'allin', 'allin');
assert(p('ACTION: Raise to 1,500').action.amount === 1500, 'en raise');
assert(!p('动作：过牌').ok, 'illegal check');
assert(p('动作：加注到 50').action.amount === 100, 'min clamp');
assert(p('动作：加注到 5000').action.type === 'allin', 'max -> allin');
const ps = E.parseReply('动作：跟注\n台词：来\n表情：得意', L);
assert(ps.sticker === '得意' && ps.action.type === 'call', 'sticker parse');
console.log('parser ok');

// random simulation: chip conservation, termination
function randomAction(g) {
  const L = E.legal(g); const r = Math.random();
  if (r < 0.12 && !L.canCheck) return { type: 'fold' };
  if (r < 0.2 && L.canRaise) return { type: 'allin' };
  if (r < 0.4 && L.canRaise) return { type: 'raise', amount: L.minTo + Math.floor(Math.random() * (L.maxTo - L.minTo + 1) * 0.3) };
  return { type: L.canCheck ? 'check' : 'call' };
}
let games = 0, hands = 0, showdowns = 0, sidepots = 0;
for (let t = 0; t < 3000; t++) {
  const g = E.newGame({ stack: 300 + Math.floor(Math.random() * 2000), sb: 10, bb: 20 });
  const total = g.players.reduce((s, p) => s + p.chips, 0);
  let guard = 0;
  while (!g.over && guard++ < 400) {
    E.startHand(g); hands++;
    let steps = 0;
    while (g.street !== 'done') {
      assert(g.toAct >= 0, 'toAct valid street=' + g.street);
      const pl = g.players[g.toAct];
      assert(E.canAct(pl), 'actor can act');
      E.act(g, randomAction(g));
      assert(steps++ < 200, 'hand terminates');
    }
    if (g.result.type === 'showdown') { showdowns++; if (g.result.pots.length > 1) sidepots++; assert(g.board.length === 5, 'board 5 at showdown'); }
    const now = g.players.reduce((s, p) => s + p.chips, 0);
    assert(now === total, `chips conserved ${now} vs ${total}`);
    g.players.forEach(p => assert(p.chips >= 0, 'nonneg'));
  }
  if (g.over) games++;
}
console.log({ games, hands, showdowns, sidepots });

// deterministic side-pot check
const g = E.newGame({ stack: 1000 });
g.players[0].total = 100; g.players[1].total = 300; g.players[2].total = 300; g.players[3].total = 50; g.players[3].folded = true;
const pots = E.buildPots(g.players);
assert(pots.length === 2 && pots[0].amount === 350 && pots[0].eligible.join() === '0,1,2' && pots[1].amount === 400 && pots[1].eligible.join() === '1,2', JSON.stringify(pots));
console.log('side pots ok');

// prompt sample
const g2 = E.newGame(); E.startHand(g2);
while (g2.players[g2.toAct].id !== 'gpt') E.act(g2, { type: g2.players[g2.toAct] && E.legal(g2).canCheck ? 'check' : 'call' });
console.log('\n' + E.promptFor(g2, 1, { encode: true }));

// N-seat games (2..6) with custom seats + persona
for (let n = 2; n <= 6; n++) {
  for (let t = 0; t < 300; t++) {
    const seats = Array.from({ length: n }, (_, i) => ({ id: 's' + i, name: 'P' + i, kind: i ? 'ai' : 'human' }));
    const g = E.newGame({ stack: 500, sb: 5, bb: 10, seats });
    const total = n * 500; let guard = 0;
    while (!g.over && guard++ < 300) {
      E.startHand(g);
      let steps = 0;
      while (g.street !== 'done') { E.act(g, randomAction(g)); if (steps++ > 300) throw new Error('loop'); }
      const now = g.players.reduce((s, p) => s + p.chips, 0);
      if (now !== total) throw new Error('chips ' + n);
    }
  }
}
const g6 = E.newGame({ seats: Array.from({ length: 6 }, (_, i) => ({ id: 's' + i, name: 'P' + i, kind: 'ai' })) });
E.startHand(g6);
const pr = E.promptFor(g6, g6.toAct, { style: '很激进，喜欢诈唬', reason: true });
if (!pr.includes('6 人') || !pr.includes('很激进') || !pr.includes('理由：')) throw new Error('prompt n/style');
const prs = E.promptFor(g6, g6.toAct, { stickers: ['得意', '哭哭'] });
if (!prs.includes('表情：<可选') || !prs.includes('得意|哭哭')) throw new Error('prompt stickers');
const pr2 = E.promptFor(g6, g6.toAct, {});
if (pr2.includes('打牌风格') || pr2.includes('理由：') || pr2.includes('\n\n\n')) throw new Error('prompt optional lines');
console.log('N-seat ok\n---\n' + pr);

// built-in computer player (电脑托管)
{
  const eqAA = E.equity(['As', 'Ah'], [], 1, 3000);
  if (eqAA < 0.8 || eqAA > 0.9) throw new Error('equity AA heads-up ' + eqAA);
  const eq72 = E.equity(['7c', '2d'], [], 1, 3000);
  if (eq72 < 0.27 || eq72 > 0.38) throw new Error('equity 72o heads-up ' + eq72);
  const eqNut = E.equity(['As', 'Ks'], ['Qs', 'Js', 'Ts'], 3, 300);
  if (eqNut !== 1) throw new Error('royal flush equity ' + eqNut);
  // 72o 面对全下应该弃牌；AA 面对全下应该跟注
  const seats2 = [{ id: 'a', name: 'A', kind: 'ai' }, { id: 'b', name: 'B', kind: 'ai' }];
  for (const [hole, want] of [[['7c', '2d'], 'fold'], [['As', 'Ah'], 'call']]) {
    const g = E.newGame({ stack: 1000, sb: 10, bb: 20, seats: seats2 });
    E.startHand(g);
    E.act(g, { type: 'allin' });
    const i = g.toAct;
    g.players[i].hole = hole.slice();
    const d = E.botDecide(g, i, { trials: 600 });
    if (d.action.type !== want) throw new Error(`bot ${hole} vs allin -> ${d.action.type}`);
    if (!d.reason.includes('电脑托管')) throw new Error('bot reason');
  }
  // 全电脑对局：动作都合法、筹码守恒、能打完
  let botHands = 0;
  for (let n = 2; n <= 6; n++) {
    for (let t = 0; t < 6; t++) {
      const seats = Array.from({ length: n }, (_, i) => ({ id: 's' + i, name: 'P' + i, kind: 'ai' }));
      const g = E.newGame({ stack: 300 + Math.floor(Math.random() * 1200), sb: 10, bb: 20, seats });
      const total = g.players.reduce((s, p) => s + p.chips, 0);
      let guard = 0;
      while (!g.over && guard++ < 60) {
        E.startHand(g); botHands++;
        let steps = 0;
        while (g.street !== 'done') {
          const i = g.toAct, L = E.legal(g);
          const d = E.botDecide(g, i, { trials: 40, aggr: 0.6 + (i % 5) * 0.25 });
          if (d.action.type === 'check' && !L.canCheck) throw new Error('bot illegal check');
          if (d.action.type === 'raise' && (d.action.amount < L.minTo || d.action.amount > L.maxTo)) throw new Error('bot raise out of range');
          E.act(g, d.action);
          if (steps++ > 300) throw new Error('bot loop');
        }
        const now = g.players.reduce((s, p) => s + p.chips, 0);
        if (now !== total) throw new Error('bot chips ' + now + ' vs ' + total);
      }
    }
  }
  console.log(`bot ok（AA 单挑胜率 ${(eqAA * 100).toFixed(1)}%，72o ${(eq72 * 100).toFixed(1)}%，全电脑模拟 ${botHands} 手）`);
}

// 电脑对手在别人的提示词里标成「电脑程序」
{
  const g = E.newGame({ seats: [{ id: 'a', name: 'GPT', kind: 'ai' }, { id: 'b', name: '赤焰', kind: 'bot' }, { id: 'c', name: '玩家', kind: 'human' }] });
  E.startHand(g);
  const i = g.players.findIndex(p => p.kind === 'ai');
  const pr = E.promptFor(g, i, {});
  if (!pr.includes('赤焰（电脑程序）') || !pr.includes('玩家（人类）')) throw new Error('prompt bot label');
  console.log('bot label ok');
}

// 牌桌记忆（AI 会记仇）
{
  const deck52 = () => { const d = []; for (const r of E.RANKS) for (const s of 'shdc') d.push(r + s); return d; };
  const rig = (g, holes, board) => {
    const used = new Set([].concat(...holes, board));
    const filler = deck52().filter(c => !used.has(c));
    g.players.forEach((p, k) => { p.hole = holes[k].slice(); });
    const burn = () => filler.pop();
    // 发牌顺序（从数组末尾 pop）：烧、翻牌×3、烧、转牌、烧、河牌
    const tail = [board[4], burn(), board[3], burn(), board[2], board[1], board[0], burn()];
    g.deck = filler.concat(tail);
  };
  const runHand = (g, policy) => {
    const outBefore = g.players.filter(p => p.out).map(p => p.idx);
    let guard = 0;
    while (g.street !== 'done') {
      const i = g.toAct, L = E.legal(g), st = g.street, a = policy(g, i, L);
      E.act(g, a); E.trackAct(g, i, a, L, st);
      if (guard++ > 50) throw new Error('loop');
    }
    return E.noteHandEnd(g, outBefore);
  };
  const passive = (g, i, L) => ({ type: L.canCheck ? 'check' : 'call' });
  const two = () => E.newGame({ stack: 2000, sb: 10, bb: 20, seats: [{ id: 'a', name: 'Ann', kind: 'ai' }, { id: 'b', name: 'Bob', kind: 'ai' }] });

  // 1. 诈唬被抓：Ann 拿 7♣2♦ 河牌下注，Bob 用 QQ 跟注抓住
  let g = two(); E.startHand(g); rig(g, [['7c', '2d'], ['Qh', 'Qs']], ['Kd', '9s', '5h', '3c', 'Jd']);
  let ev = runHand(g, (g, i, L) => g.street === 'river' && i === 0 && L.canCheck ? { type: 'raise', amount: 200 } : passive(g, i, L));
  const caught = ev.find(e => e.t === 'caught');
  if (!caught || caught.v !== 0 || caught.a !== 1 || !caught.text.includes('想诈唬')) throw new Error('caught ' + JSON.stringify(ev));
  if (g.stats[0].caught !== 1) throw new Error('caught stat');
  const memA = E.memoryFor(g, 0);
  if (!memA.includes('牌桌往事') || !memA.includes('你最想报仇的人：Bob')) throw new Error('memory A\n' + memA);
  if (E.grudges(g, 1).length) throw new Error('Bob should hold no grudge');
  E.startHand(g);
  if (E.promptFor(g, g.toAct, {}).includes('牌桌往事')) throw new Error('prompt without memory'); // 没传 memory 时提示词不变
  const prm = E.promptFor(g, g.toAct, { memory: E.memoryFor(g, g.toAct) });
  if (!prm.includes('牌桌往事') || !prm.includes('旧账')) throw new Error('prompt with memory');
  console.log('memory: caught ok →', caught.text);

  // 2. 河牌反超：Ann AA 转牌领先，Bob KK 河牌中三条
  g = two(); E.startHand(g); rig(g, [['Ah', 'Ad'], ['Kh', 'Kd']], ['2c', '7d', '9s', 'Jc', 'Kc']);
  ev = runHand(g, (g, i, L) => i === 0 && g.street !== 'turn' && g.street !== 'river' && L.canRaise && g.currentBet < 100 ? { type: 'raise', amount: 100 } : passive(g, i, L));
  const so = ev.find(e => e.t === 'suckout');
  if (!so || so.v !== 0 || so.a !== 1 || !so.text.includes('反超')) throw new Error('suckout ' + JSON.stringify(ev));
  console.log('memory: suckout ok →', so.text);
  g = two(); E.startHand(g); rig(g, [['Ah', 'Ad'], ['Kh', 'Kd']], ['2c', '7d', '9s', 'Jc', 'Kc']);
  if (runHand(g, passive).some(e => e.t === 'suckout')) throw new Error('small pot suckout should be ignored');

  // 3. 吓跑对手后亮牌：Ann 7♣2♦ 翻牌下注，Bob 弃牌，Ann 亮牌嘲讽
  g = two(); E.startHand(g); rig(g, [['7c', '2d'], ['Ah', 'Kh']], ['Qd', '9s', '5h', '3c', 'Jd']);
  runHand(g, (g, i, L) => g.street === 'flop' ? (i === 0 && L.canCheck ? { type: 'raise', amount: 100 } : (L.canCheck ? { type: 'check' } : { type: 'fold' })) : passive(g, i, L));
  if (g.result.type !== 'fold' || g.result.winner !== 0) throw new Error('setup fold');
  const sh = E.showHand(g, 0);
  if (!sh || sh.t !== 'showbluff' || sh.v !== 1 || !sh.text.includes('7♣ 2♦')) throw new Error('showbluff ' + JSON.stringify(sh));
  if (E.showHand(g, 0) !== null) throw new Error('show twice');
  const memB = E.memoryFor(g, 1);
  if (!memB.includes('你最想报仇的人：Ann')) throw new Error('memory B\n' + memB);
  console.log('memory: showbluff ok →', sh.text);

  // 4. 随机整局：记忆和统计不出错，对手印象能出来
  let evCount = {}, reads = 0;
  for (let t = 0; t < 120; t++) {
    const n = 2 + (t % 5);
    const gg = E.newGame({ stack: 400, sb: 10, bb: 20, seats: Array.from({ length: n }, (_, k) => ({ id: 's' + k, name: 'P' + k, kind: 'ai' })) });
    let guard = 0;
    while (!gg.over && guard++ < 80) {
      E.startHand(gg);
      runHand(gg, (g) => randomAction(g)).forEach(e => { evCount[e.t] = (evCount[e.t] || 0) + 1; });
      if (gg.street === 'done' && gg.result.type === 'fold' && Math.random() < 0.3) E.showHand(gg, gg.result.winner);
    }
    gg.players.forEach(p => { if (E.readOf(gg, p.idx)) reads++; E.memoryFor(gg, p.idx); });
    if ((gg.memory || []).length > 30) throw new Error('memory cap');
  }
  if (!evCount.bust || !evCount.caught || !reads) throw new Error('random memory ' + JSON.stringify(evCount));
  console.log('memory: random games ok', JSON.stringify(evCount));
}

// 报仇只会消账，不会让对方反过来记恨（防止两个 AI 来回「报仇」）
{
  const g = E.newGame({ seats: [{ id: 'a', name: 'A', kind: 'ai' }, { id: 'b', name: 'B', kind: 'ai' }] });
  g.handNo = 1; g.memory = [{ t: 'caught', a: 0, v: 1, w: 3, h: 1, text: '第1手 B 诈唬被 A 抓了' }];
  if (E.grudges(g, 1)[0].who !== 0) throw new Error('B should hate A');
  g.memory.push({ t: 'revenge', a: 1, v: 0, w: 2, h: 2, text: '第2手 B 报仇' });
  if (E.grudges(g, 1).length) throw new Error('revenge should settle B');
  if (E.grudges(g, 0).length) throw new Error('A should not start hating B after revenge');
  g.memory = [{ t: 'bigpot', a: 0, v: 1, w: 2, h: 1, text: '' }];
  if (E.grudges(g, 1).length) throw new Error('one big pot alone is not a grudge');
  console.log('grudge settle ok');
}

// 没人跟的全下不算「大底池」；翻牌前亮牌按被吓跑的人数判断牌力
{
  const seats3 = [{ id: 'a', name: 'A', kind: 'human' }, { id: 'b', name: 'B', kind: 'bot' }, { id: 'c', name: 'C', kind: 'bot' }];
  let tries = 0, done = false;
  while (!done && tries++ < 50) {
    const g = E.newGame({ stack: 30000, sb: 10, bb: 20, seats: seats3 });
    E.startHand(g);
    if (g.toAct !== 0) continue;
    const outBefore = [];
    let L = E.legal(g), st = g.street; E.act(g, { type: 'allin' }); E.trackAct(g, 0, { type: 'allin' }, L, st);
    while (g.street !== 'done') { const i = g.toAct; L = E.legal(g); st = g.street; E.act(g, { type: 'fold' }); E.trackAct(g, i, { type: 'fold' }, L, st); }
    if (E.contestedPot(g) !== 50) throw new Error('contested pot ' + E.contestedPot(g));
    const ev = E.noteHandEnd(g, outBefore);
    if (ev.some(e => e.t === 'bigpot')) throw new Error('uncalled shove is not a big pot');
    g.players[0].hole = ['5c', '8c'];
    const sh = E.showHand(g, 0);
    if (sh.t !== 'showbluff' || !sh.text.includes('烂牌偷鸡')) throw new Error('58s vs two folders is a steal: ' + sh.text);
    done = true;
  }
  if (!done) throw new Error('setup');
  console.log('contested pot / preflop show ok');
}

// 网络人设和梗
{
  const { LORE, LEGACY_PERSONALITY } = require('../web/lore.js');
  for (const [k, v] of Object.entries(LORE)) {
    if (!v.who || !v.persona || !Array.isArray(v.memes) || !v.memes.length) throw new Error('lore ' + k);
    for (const r of Object.keys(v.rel || {})) if (!LORE[r]) throw new Error(`lore ${k}.rel.${r} 指向不存在的角色`);
  }
  if (!LORE.deepseek.rel.claude || !LORE.claude.rel.deepseek || !LORE.gpt.rel.deepseek || !LORE.deepseek.rel.gpt) throw new Error('core relations');
  if (LEGACY_PERSONALITY.length !== 9) throw new Error('legacy list');
  const g = E.newGame({ seats: [{ id: 'a', name: 'DeepSeek', kind: 'ai' }, { id: 'b', name: 'Claude', kind: 'ai' }] });
  E.startHand(g);
  const pr = E.promptFor(g, g.toAct, { lore: '你的网络人设（测试）：…' });
  if (!pr.includes('你的网络人设') || !pr.includes('梗偶尔')) throw new Error('prompt lore');
  if (E.promptFor(g, g.toAct, {}).includes('梗偶尔')) throw new Error('prompt without lore');
  { // 玩梗节奏：刚玩过就歇，四句没玩就提醒
    const { memeMode } = require('../web/lore.js');
    for (const [k, v] of Object.entries(LORE)) if (!Array.isArray(v.keys) || !v.keys.length) throw new Error('lore keys ' + k);
    const m = (ls, id) => memeMode(ls, id || 'deepseek').mode;
    if (m([]) !== 'free') throw new Error('meme start');
    if (m(['今晚加一碗白米饭']) !== 'rest' || m(['今晚加一碗白米饭', '跟']) !== 'rest') throw new Error('meme rest');
    if (m(['今晚加一碗白米饭', '跟', '这把我要了']) !== 'free') throw new Error('meme free');
    if (m(['服务器繁忙', '跟', '哼', '别急嘛', '这把我要了']) !== 'nudge') throw new Error('meme nudge');
    if (!memeMode(['今晚加一碗白米饭', '跟'], 'deepseek').used.includes('白米饭')) throw new Error('meme used');
  }
  console.log('lore ok（' + Object.keys(LORE).length + ' 个角色）');
}

// 锦标赛：盲注升级、排名、MVP、奖项
{
  for (const t of [{ every: 8, sb0: 10, bb0: 20 }, { every: 5, sb0: 25, bb0: 50 }, { every: 5, sb0: 1, bb0: 2 }]) {
    for (let l = 1; l < 40; l++) {
      const a = E.blindAt(t, (l - 1) * t.every + 1), b = E.blindAt(t, l * t.every + 1);
      if (!(b.bb > a.bb) || b.sb >= b.bb || b.sb < 1 || b.level !== l + 1) throw new Error(`blind levels ${t.bb0} L${l}`);
    }
  }
  { // 盲注把两个人都逼成全下：这手牌在发牌时就打完了，出局的人也要进排名
    const g = E.newGame({ stack: 1500, sb: 10, bb: 20, seats: [{ id: 'a', name: 'A', kind: 'bot' }, { id: 'b', name: 'B', kind: 'bot' }, { id: 'c', name: 'C', kind: 'bot' }] });
    g.players[0].chips = 10; g.players[1].chips = 15; g.players[2].chips = 0; g.players[2].out = true;
    g.busts = [{ idx: 2, hand: 0, start: 0, by: -1 }];
    let guard = 0;
    while (!g.over && guard++ < 50) {
      E.startHand(g);
      while (g.street !== 'done') { const i = g.toAct; E.act(g, E.botDecide(g, i, { trials: 10 }).action); }
      E.noteHandEnd(g);   // 不传 outBefore：引擎自己记得这手开始前谁已经出局
    }
    const st = E.standings(g);
    if (!g.over || st.length !== 3 || st[0].idx !== g.winner) throw new Error('all-in on blinds standings ' + JSON.stringify(st));
    if (g.busts.filter(b => b.idx !== 2).length !== 1) throw new Error('all-in on blinds bust ' + JSON.stringify(g.busts));
  }
  let finished = 0;
  for (let t = 0; t < 8; t++) {
    const n = 3 + (t % 4);
    const g = E.newGame({ stack: 1500, sb: 10, bb: 20, seats: Array.from({ length: n }, (_, i) => ({ id: 's' + i, name: 'P' + i, kind: 'bot' })) });
    g.opts.tour = { every: 5, sb0: 10, bb0: 20 };
    let ups = 0;
    while (!g.over && g.handNo < 400) {
      if (E.applyBlinds(g)) ups++;
      E.startHand(g);
      if (g.opts.bb !== E.blindAt(g.opts.tour, g.handNo).bb) throw new Error('blinds not applied');
      const outBefore = g.players.filter(p => p.out).map(p => p.idx);
      while (g.street !== 'done') { const i = g.toAct, L = E.legal(g), st = g.street, a = E.botDecide(g, i, { trials: 30, aggr: 0.7 + (i % 4) * 0.3 }).action; E.act(g, a); E.trackAct(g, i, a, L, st); }
      E.noteHandEnd(g, outBefore);
    }
    if (!g.over) continue;
    finished++;
    if (g.handNo > 6 && !ups) throw new Error('blinds never went up');
    const st = E.standings(g);
    if (st.length !== n || st[0].idx !== g.winner || st.map(x => x.place).join() !== Array.from({ length: n }, (_, k) => k + 1).join()) throw new Error('standings ' + JSON.stringify(st));
    if (st.slice(1).some(x => x.hand == null || x.by == null)) throw new Error('bust info');
    const res = E.tourneyResult(g);
    if (!(res.mvp.idx >= 0 && res.mvp.idx < n) || !res.mvp.why) throw new Error('mvp ' + JSON.stringify(res.mvp));
    if (!Array.isArray(res.awards) || res.awards.some(a => !a.title || !a.text || a.idx == null)) throw new Error('awards');
    if (!res.records.length) throw new Error('records');
    if (t === 0) console.log('tournament sample:', `${n} 人 ${g.handNo} 手，第 ${res.level} 级；MVP ${g.players[res.mvp.idx].name}（${res.mvp.why}）；奖项 ${res.awards.map(a => a.title + '=' + g.players[a.idx].name).join(' ')}`);
  }
  if (finished < 6) throw new Error('tournaments should finish');
  // 提示词里带上比赛进度
  const g = E.newGame({ seats: [{ id: 'a', name: 'A', kind: 'ai' }, { id: 'b', name: 'B', kind: 'ai' }] });
  g.opts.tour = { every: 8, sb0: 10, bb0: 20 }; E.applyBlinds(g); E.startHand(g);
  const line = E.tourLine(g);
  if (!line.includes('第 1 级') || !line.includes('还剩 8 手') || !line.includes('15/30')) throw new Error('tourLine ' + line);
  if (!E.promptFor(g, g.toAct, { tour: line }).includes('锦标赛')) throw new Error('prompt tour');
  console.log('tournament ok');
}

// 教练：outs、听牌、胜率、底池赔率、建议、军师提示词
{
  const fd = E.outsOf(['Ah', '5h'], ['Kh', '9h', '2c']);
  if (fd.outs !== 9 || !fd.draws.includes('同花听牌') || Math.abs(fd.next - 9 / 47) > 1e-9 || Math.abs(fd.river - (1 - 38 * 37 / (47 * 46))) > 1e-9) throw new Error('flush draw ' + JSON.stringify(fd));
  const sd = E.outsOf(['8c', '9d'], ['7h', '6s', 'Kc']);
  if (sd.outs !== 8 || !sd.draws.includes('两头顺听牌')) throw new Error('oesd ' + JSON.stringify(sd));
  const gs = E.outsOf(['8c', '9d'], ['Jh', 'Qs', '2c']); // 只差一张 10：卡顺
  if (gs.outs !== 4 || !gs.draws.includes('卡顺听牌')) throw new Error('gutshot ' + JSON.stringify(gs));
  const pr = E.outsOf(['Ac', 'Kd'], ['Ah', '7s', '2c', '9d']); // 一对A，转牌：变两对或三条的 outs = 2 张A + 3 张K + 0 ……
  if (pr.outs !== 5) throw new Error('pair outs ' + JSON.stringify(pr));
  if (E.outsOf(['Ac', 'Kd'], []) !== null) throw new Error('preflop outs');
  if (!E.startHandName(['Qs', 'Qh']).includes('口袋对子 QQ') || !E.startHandName(['Jh', 'Th']).includes('J10 同花连张')) throw new Error('start hand name');
  const seats = [{ id: 'me', name: '玩家', kind: 'human' }, { id: 'a', name: 'GPT', kind: 'ai' }];
  // 面对全下、拿 72o：应该建议弃牌；拿 AA：建议跟注
  for (const [hole, want] of [[['7c', '2d'], 'fold'], [['As', 'Ah'], 'call']]) {
    let done = false;
    for (let t = 0; t < 40 && !done; t++) {
      const g = E.newGame({ stack: 1000, sb: 10, bb: 20, seats });
      E.startHand(g);
      if (g.toAct !== 1) continue;
      E.act(g, { type: 'allin' });
      g.players[0].hole = hole.slice();
      const m = E.coachMath(g, 0, { trials: 600 });
      if (m.advice.act !== want) throw new Error(`coach ${hole} -> ${m.advice.act}`);
      if (!(m.need > 0.4 && m.need < 0.6) || !m.hand) throw new Error('coach numbers ' + JSON.stringify(m));
      const pr = E.coachPrompt(g, 0, m, {});
      if (!pr.includes(hole[0]) || !pr.includes('建议：') || pr.includes(g.players[1].hole[0] + ' ')) throw new Error('coach prompt');
      done = true;
    }
    if (!done) throw new Error('coach setup');
  }
  const c1 = E.parseCoach('建议：跟注\n理由：赔率够了。小知识：底池赔率就是……');
  if (c1.advice !== '跟注' || !c1.why.startsWith('赔率够了')) throw new Error('parseCoach ' + JSON.stringify(c1));
  if (E.parseCoach('随便说点').why !== '随便说点') throw new Error('parseCoach fallback');
  { // 牌型细节
  const N = (h, b) => { const s = E.best7(h.concat(b)).score; return E.pairNote(s, h, b); };
  { const got = N(['Ah', '9d'], ['Kc', '7s', '2h']); assert(got === '（最大是 A，什么都没中）', 'pairNote ' + got); }
  { const got = N(['Kh', 'Qd'], ['Kc', '7s', '2h']); assert(got === '（顶对，踢脚 Q）', 'pairNote ' + got); }
  { const got = N(['2d', 'Qd'], ['Kc', '7s', '2h']); assert(got === '（底对，比较弱）', 'pairNote ' + got); }
  { const got = N(['7d', 'Qd'], ['Kc', '7s', '2h']); assert(got === '（中对）', 'pairNote ' + got); }
  { const got = N(['Ad', 'Ac'], ['Kc', '7s', '2h']); assert(got === '（超对：口袋对子比公共牌都大）', 'pairNote ' + got); }
  { const got = N(['5d', '5c'], ['Kc', '7s', '2h']); assert(got === '（口袋对子，比公共牌最大的小）', 'pairNote ' + got); }
  { const got = N(['Ad', 'Qc'], ['Kc', 'Ks', '2h']); assert(got === '（对子在公共牌上，大家都有，等于你只有高牌）', 'pairNote ' + got); }
}
console.log('coach ok');
}

{ // 电脑对手的性格：稳健型（一般难度）
  const seeded = s => () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x80000000; };
  const B = (extra) => Object.assign({ style: 'solid', level: 'normal', trials: 200, random: seeded(5) }, extra || {});
  // 起手牌名次表
  assert(E.HAND_ORDER.length === 169 && new Set(E.HAND_ORDER).size === 169, '起手牌表要有 169 种');
  assert(E.HAND_ORDER[0] === 'AA' && E.handPct(['Ah', 'Ad']) < 0.01, 'AA 排第一');
  assert(E.handPct(['7c', '2d']) > 0.9, '72o 排在最后面');
  { const c = E.HAND_ORDER[168], cards = [c[0] + 's', c[1] + (c[2] === 's' ? 's' : 'h')]; assert(Math.abs(E.handPct(cards) - 1) < 1e-9, '最后一种排到 100%'); }
  assert(E.handClass(['Kd', 'As']) === 'AKo' && E.handClass(['9h', 'Th']) === 'T9s' && E.handClass(['5c', '5d']) === '55', 'handClass');
  assert(E.handPct(['As', 'Ks']) < E.handPct(['As', 'Kd']) && E.handPct(['Qs', 'Qd']) < E.handPct(['Js', 'Ts']), '起手牌先后');
  // 按范围算胜率：范围不限时 ≈ 对随机牌的胜率；对手只玩大牌时，99 的胜率明显变低
  const free = { top: 1, agg: 0, calls: 0 };
  const eR = E.rangeEquity(['As', 'Ks'], [], [free, free], 3000, seeded(1)), eE = E.equity(['As', 'Ks'], [], 2, 3000, seeded(2));
  assert(Math.abs(eR - eE) < 0.04, `范围不限时胜率应接近 ${eR} vs ${eE}`);
  const e99free = E.rangeEquity(['9c', '9d'], [], [free], 2000, seeded(3)), e99tight = E.rangeEquity(['9c', '9d'], [], [{ top: 0.06, agg: 0, calls: 0 }], 2000, seeded(3));
  assert(e99tight < e99free - 0.1, `对再加注的人 99 胜率应变低 ${e99tight} vs ${e99free}`);
  const air = E.rangeEquity(['7c', '2d'], ['Ad', 'Kc', 'Qh'], [{ top: 0.2, agg: 1, calls: 0 }], 1500, seeded(4));
  assert(air < 0.12, '空气牌对下注的人胜率很低 ' + air);
  assert(E.strengthClass(['Kh', 'Ks'], ['Kd', '7s', '2c']) === 4 && E.strengthClass(['Ah', 'Kh'], ['Kd', '7s', '2c']) === 3 && E.strengthClass(['7h', '6h'], ['Kd', '7s', '2c']) === 2, 'strengthClass 牌力');
  assert(E.strengthClass(['Ah', '9h'], ['Kh', '7h', '2c']) === 1 && E.strengthClass(['Ac', '9d'], ['Kh', '7h', '2c']) === 0, 'strengthClass 听牌');

  const six = () => Array.from({ length: 6 }, (_, k) => ({ id: 's' + k, name: 'P' + k, kind: 'bot' }));
  const table = (chips) => { const g = E.newGame({ stack: 2000, sb: 10, bb: 20, seats: six() }); if (chips) chips(g); E.startHand(g); return g; };
  const foldUntil = (g, want) => { while (g.street === 'preflop' && g.toAct !== want(g)) E.act(g, { type: 'fold' }); return g.toAct; };
  const decide = (g, i, hole, extra) => { g.players[i].hole = hole; return E.botDecide(g, i, B(extra)); };
  // 翻牌前：前位只玩好牌，庄位放宽
  { const g = table(), i = g.toAct; assert(decide(g, i, ['7c', '2d']).action.type === 'fold', '前位 72o 弃牌'); }
  { const g = table(), i = g.toAct, d = decide(g, i, ['As', 'Ah']);
    assert(d.action.type === 'raise' && d.action.amount === 60, '前位 AA 加注到 3 个大盲 ' + JSON.stringify(d.action));
    assert(d.reason.startsWith('（电脑托管）稳健型·一般：') && d.style === 'solid' && d.level === 'normal', '理由里写出性格和难度 ' + d.reason); }
  { const g = table(), i = g.toAct; assert(decide(g, i, ['Th', '9h']).action.type === 'fold', '前位 T9s 弃牌'); }
  { const g = table(); const i = foldUntil(g, x => x.button); const d = decide(g, i, ['Th', '9h']); assert(d.action.type === 'raise', '庄位 T9s 加注 ' + JSON.stringify(d.action)); }
  // 大盲面对加注：AK 再加注，72o 弃
  for (const [hole, want] of [[['Ah', 'Kd'], 'raise'], [['7c', '2d'], 'fold']]) {
    const g = table(); E.act(g, { type: 'raise', amount: 60 }); const i = foldUntil(g, x => x.bbI);
    const d = decide(g, i, hole); assert(d.action.type === want, `大盲 ${hole} 面对加注 -> ${d.action.type}`);
  }
  // 短码：只剩 8 个大盲时，庄位 A5o 直接全下，72o 弃牌
  for (const [hole, want] of [[['Ah', '5d'], 'allin'], [['7c', '2d'], 'fold']]) {
    const g = table(x => x.players.forEach(p => { p.chips = 160; })); const i = foldUntil(g, x => x.button);
    const d = decide(g, i, hole); assert(d.action.type === want, `短码 ${hole} -> ${d.action.type} ${d.reason}`);
  }
  // 翻牌后：前位加注、大盲跟注；大盲下注后，顶三条不会弃，空气牌面对满池下注要弃
  const flop = (board) => {
    const g = table(); const utg = g.toAct; E.act(g, { type: 'raise', amount: 60 });
    foldUntil(g, x => x.bbI); E.act(g, { type: 'call' });
    assert(g.street === 'flop', '到翻牌圈');
    g.board = board.slice();
    E.act(g, { type: 'raise', amount: 120 }); // 大盲先说话，下注满池
    assert(g.toAct === utg, '轮到前位');
    return { g, i: utg };
  };
  { const { g, i } = flop(['Kd', '7s', '2c']); const d = decide(g, i, ['Kh', 'Ks']); assert(d.action.type === 'raise' || d.action.type === 'allin', '顶三条面对下注要加注 ' + JSON.stringify(d.action)); }
  { const { g, i } = flop(['Ad', 'Kc', 'Qh']); const d = decide(g, i, ['7c', '2d']); assert(d.action.type === 'fold', '空气牌面对满池下注弃牌 ' + d.reason); }
  // 公平：别人的底牌和牌堆换成别的，同样的随机数下决定完全一样（证明没偷看）
  { const { g, i } = flop(['Td', '8s', '3c']);
    const opp = g.players.findIndex((p, k) => k !== i && !p.folded && !p.out);
    const mine = ['Jh', 'Jc'];
    const d1 = decide(g, i, mine.slice(), { random: seeded(42) });
    g.players[opp].hole = ['Ts', 'Th']; g.deck = g.deck.slice().reverse();
    g.players.forEach((p, k) => { if (k !== i && k !== opp) p.hole = ['2h', '2s']; });
    const d2 = decide(g, i, mine.slice(), { random: seeded(42) });
    assert(JSON.stringify(d1.action) === JSON.stringify(d2.action) && d1.eq === d2.eq, '换掉别人的底牌后决定变了：说明偷看了');
  }
  // actsOf：从动作记录里读出这手的动作
  { const g = table(); E.act(g, { type: 'raise', amount: 60 }); E.act(g, { type: 'call' }); E.act(g, { type: 'fold' });
    const a = E.actsOf(g); assert(a.length === 3 && a[0].k === 'raise' && a[0].amt === 60 && a[1].k === 'call' && a[2].k === 'fold', 'actsOf ' + JSON.stringify(a)); }
  // 小模拟：稳健型 + 老电脑同桌，动作都合法、筹码守恒；稳健型的入池率要在 8%–40%
  { const rnd = seeded(77), seats = Array.from({ length: 4 }, (_, k) => ({ id: 's' + k, name: 'P' + k, kind: 'bot' }));
    const g = E.newGame({ stack: 2000, sb: 10, bb: 20, seats });
    for (let h = 0; h < 150; h++) {
      g.players.forEach(p => { p.chips = 2000; p.out = false; }); g.over = false;
      E.startHand(g);
      let steps = 0;
      while (g.street !== 'done') {
        const i = g.toAct, L = E.legal(g), st = g.street;
        const d = i % 2 === 0 ? E.botDecide(g, i, { style: 'solid', level: i === 2 ? 'expert' : 'normal', trials: 60, random: rnd }) : i === 3 ? E.botDecide(g, i, { style: 'shark', level: 'normal', trials: 60, random: rnd }) : E.botDecide(g, i, { style: 'lag', level: 'normal', trials: 60, random: rnd });
        if (d.action.type === 'check' && !L.canCheck) throw new Error('稳健型非法过牌');
        if (d.action.type === 'raise' && (d.action.amount < L.minTo || d.action.amount > L.maxTo)) throw new Error('稳健型加注金额越界 ' + JSON.stringify(d.action) + JSON.stringify(L));
        E.act(g, d.action); E.trackAct(g, i, d.action, L, st);
        if (steps++ > 300) throw new Error('稳健型死循环');
      }
      E.noteHandEnd(g, []);
      assert(g.players.reduce((s, p) => s + p.chips, 0) === 8000, '稳健型对局筹码守恒');
    }
    const vN = g.stats[0].vpip / g.stats[0].hands, vX = g.stats[2].vpip / g.stats[2].hands;
    const vS = g.stats[3].vpip / g.stats[3].hands, vL = g.stats[1].vpip / g.stats[1].hands;
    assert(vN > 0.06 && vN < 0.42 && vX > 0.06 && vX < 0.5 && vS > 0.1 && vS < 0.6 && vL > 0.15 && vL < 0.85, `入池率 稳健型一般 ${vN} 稳健型高手 ${vX} 高手型一般 ${vS} 激进型一般 ${vL}`);
    console.log(`style ok（4 人桌入池：稳健型一般 ${Math.round(vN * 100)}%，稳健型高手 ${Math.round(vX * 100)}%，高手型一般 ${Math.round(vS * 100)}%，激进型一般 ${Math.round(vL * 100)}%）`);
  }
  // 没写性格的电脑照旧用老打法
  { const g = table(), i = g.toAct; const d = decide(g, i, ['As', 'Ah'], { style: '' }); assert(d.reason.includes('估算胜率约') && !d.style, '老打法不受影响'); }
}

{ // 稳健型 · 高手难度
  const seeded = s => () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x80000000; };
  const X = (seed) => ({ style: 'solid', level: 'expert', trials: 400, random: seeded(seed || 9) });
  // 单挑：庄位加注、大盲跟，翻牌转牌都过牌，发到河牌。stop = 'bb' 停在大盲先说话；'bet' = 大盲过牌、庄位下满池
  const huRiver = (board, stop) => {
    const g = E.newGame({ stack: 2000, sb: 10, bb: 20, seats: [{ id: 'a', name: 'A', kind: 'bot' }, { id: 'b', name: 'B', kind: 'bot' }] });
    E.startHand(g);
    const sb = g.toAct, bb = 1 - sb;
    E.act(g, { type: 'raise', amount: 60 }); E.act(g, { type: 'call' });
    for (let k = 0; k < 4; k++) E.act(g, { type: 'check' });
    g.board = board.slice();
    if (stop === 'bet') { E.act(g, { type: 'check' }); E.act(g, { type: 'raise', amount: 120 }); }
    return { g, bb, sb };
  };
  const board = ['As', 'Kd', '9c', '5h', '3s'];
  { const r = E.oppRead({ stats: {} }, 0); assert(Math.abs(r.vpip - 0.3) < 1e-9 && Math.abs(r.foldBet - 0.45) < 1e-9 && r.bluffy === 0, '没数据时按普通玩家看'); }
  // 读人：对爱诈唬的人，中对子跟注抓诈唬；对很被动的人，同样的牌弃；一般难度两次都弃
  const BLUFFY = { hands: 30, vpip: 20, pfr: 15, agg: 40, calls: 5, caught: 4, shownBluff: 1, facedBet: 10, foldBet: 5 };
  const PASSIVE = { hands: 30, vpip: 12, pfr: 2, agg: 3, calls: 30, caught: 0, shownBluff: 0, facedBet: 20, foldBet: 4 };
  for (const [st, want] of [[BLUFFY, 'call'], [PASSIVE, 'fold']]) {
    const { g, bb, sb } = huRiver(board, 'bet'); g.stats = { [sb]: Object.assign({}, st) }; g.players[bb].hole = ['9h', '8h'];
    const d = E.botDecide(g, bb, X());
    assert(d.action.type === want, `高手对${st === BLUFFY ? '爱诈唬' : '被动'}的人应该${want}，实际 ${d.action.type}：${d.reason}`);
    assert(d.reason.startsWith('（电脑托管）稳健型·高手：') && d.level === 'expert', '高手的理由前缀 ' + d.reason);
    const n = E.botDecide(g, bb, { style: 'solid', level: 'normal', trials: 400, random: seeded(9) });
    assert(n.action.type === 'fold', '一般难度中对子面对满池弃牌');
  }
  // 下注大小不露马脚：河牌有大牌和诈唬下的一样大；而且高手确实会在河牌诈唬
  { const { g, bb } = huRiver(board, 'bb'); g.players[bb].hole = ['Ah', 'Ad'];
    const v = E.botDecide(g, bb, X()); assert(v.action.type === 'raise', '三条 A 河牌下注 ' + JSON.stringify(v.action));
    const sizes = new Set(); let bluffs = 0;
    for (let seed = 1; seed <= 40; seed++) { g.players[bb].hole = ['7c', '2d']; const b = E.botDecide(g, bb, X(seed)); if (b.action.type === 'raise') { bluffs++; sizes.add(b.action.amount); } }
    assert(bluffs >= 3, '高手河牌会诈唬，40 次里只诈唬了 ' + bluffs);
    assert(sizes.size === 1 && sizes.has(v.action.amount), `诈唬和有牌下注要一样大：有牌 ${v.action.amount}，诈唬 ${[...sizes]}`);
  }
  // 公平：读人时也不能看别人的底牌
  { const { g, bb, sb } = huRiver(board, 'bet'); g.stats = { [sb]: Object.assign({}, BLUFFY) };
    g.players[bb].hole = ['Jh', 'Jc']; const d1 = E.botDecide(g, bb, X(42));
    g.players[sb].hole = ['Ac', 'Ah']; g.deck = g.deck.slice().reverse(); const d2 = E.botDecide(g, bb, X(42));
    assert(JSON.stringify(d1.action) === JSON.stringify(d2.action) && d1.eq === d2.eq, '高手换掉别人底牌后决定变了：说明偷看了');
  }
  // trackAct 记下翻牌后遇到下注时弃没弃（公开数据）
  { const { g, bb, sb } = huRiver(board, 'bet'); g.stats = {}; const L = E.legal(g); E.act(g, { type: 'fold' }); E.trackAct(g, bb, { type: 'fold' }, L, 'river');
    assert(g.stats[bb].facedBet === 1 && g.stats[bb].foldBet === 1, 'facedBet / foldBet ' + JSON.stringify(g.stats[bb])); }
  // 不认识的难度按一般打
  { const { g, bb } = huRiver(board, 'bb'); g.players[bb].hole = ['Ah', 'Ad']; assert(E.botDecide(g, bb, { style: 'solid', level: 'xx', trials: 100 }).level === 'normal', '未知难度按一般'); }
  console.log('expert ok');
}

{ // 高手一定比一般强：一般难度故意留的每个破绽，在同样的局面里高手都补上了（同一个随机数种子，不靠对打）
  const T = require('../web/talk.js');
  const seeded = s => () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x80000000; };
  const dec = (g, i, lv, seed) => E.botDecide(g, i, { style: 'solid', level: lv, trials: 500, random: seeded(seed || 3) });
  const hu = () => { const g = E.newGame({ stack: 2000, sb: 10, bb: 20, seats: [{ id: 'a', name: 'A', kind: 'bot' }, { id: 'b', name: 'B', kind: 'bot' }] }); E.startHand(g); const sb = g.toAct; return { g, sb, bb: 1 - sb }; };
  // 单挑河牌：庄位加注、大盲跟，翻牌转牌都过牌。bet = 河牌大盲过牌后庄位下多少（0 = 停在大盲先说话）
  const river = (board, bet) => { const s = hu(), g = s.g; E.act(g, { type: 'raise', amount: 60 }); E.act(g, { type: 'call' }); for (let k = 0; k < 4; k++) E.act(g, { type: 'check' }); g.board = board.slice(); if (bet) { E.act(g, { type: 'check' }); E.act(g, { type: 'raise', amount: bet }); } return s; };
  const board = ['As', 'Kd', '9c', '5h', '3s'];
  // 破绽 1：中等牌被下大注就弃。河牌 3/4 池下注，JJ 约 34% 胜率、只要 30% 就该跟：一般弃，高手跟
  { const { g, bb } = river(board, 90); g.players[bb].hole = ['Jh', 'Jd'];
    const n = dec(g, bb, 'normal'), x = dec(g, bb, 'expert');
    assert(n.action.type === 'fold' && x.action.type === 'call', `破绽1：一般 ${n.action.type}，高手 ${x.action.type}（胜率 ${n.eq}）`); }
  // 破绽 2：翻牌持续下注后，转牌没中就放弃。一般在转牌一次都不下注，高手会继续施压
  { let nb = 0, xb = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const s = hu(), g = s.g; E.act(g, { type: 'raise', amount: 60 }); E.act(g, { type: 'call' });
      g.board = ['Kd', '9c', '5h']; E.act(g, { type: 'check' }); E.act(g, { type: 'raise', amount: 70 }); E.act(g, { type: 'call' });
      g.board = ['Kd', '9c', '5h', '2s']; E.act(g, { type: 'check' }); g.players[s.sb].hole = ['7c', '3d'];
      if (dec(g, s.sb, 'normal', seed).action.type === 'raise') nb++;
      if (dec(g, s.sb, 'expert', seed).action.type === 'raise') xb++;
    }
    assert(nb === 0 && xb >= 3, `破绽2：转牌空气，一般下注 ${nb} 次，高手 ${xb} 次`); }
  // 破绽 3：下注大小暴露牌力。一般难度大牌和中等牌下的不一样多，高手一样多
  { const pickMid = lv => { for (const h of [['Kh', 'Qh'], ['Kh', '2h'], ['Kc', '6d'], ['Ad', '2c']]) { const { g, bb } = river(board, 0); g.players[bb].hole = h; const d = dec(g, bb, lv); if (d.action.type === 'raise' && d.intent === '') return d.action.amount; } return null; };
    const nuts = lv => { const { g, bb } = river(board, 0); g.players[bb].hole = ['Ah', 'Ad']; const d = dec(g, bb, lv); assert(d.intent === 'strong', '三条 A 算大牌'); return d.action.amount; };
    const nm = pickMid('normal'), xm = pickMid('expert');
    assert(nm && xm, '找到中等牌下注的例子');
    assert(nm !== nuts('normal') && xm === nuts('expert'), `破绽3：一般 大牌 ${nuts('normal')} / 中等 ${nm}；高手 大牌 ${nuts('expert')} / 中等 ${xm}`); }
  // 破绽 4：不看人。高手对跟注站一次都不诈唬，对爱弃牌的人诈唬得比平时多；一般难度不管对手是谁都一样
  { const count = (stats, lv) => { let n = 0; for (let seed = 1; seed <= 40; seed++) { const { g, bb, sb } = river(board, 0); g.stats = stats ? { [sb]: Object.assign({}, stats) } : {}; g.players[bb].hole = ['7c', '2d']; if (dec(g, bb, lv, seed).action.type === 'raise') n++; } return n; };
    const STATION = { hands: 30, vpip: 20, pfr: 3, agg: 5, calls: 40, facedBet: 20, foldBet: 2 };
    const FOLDER = { hands: 30, vpip: 6, pfr: 3, agg: 5, calls: 5, facedBet: 20, foldBet: 16 };
    const xs = count(STATION, 'expert'), x0 = count(null, 'expert'), xf = count(FOLDER, 'expert');
    assert(xs === 0 && xf > x0, `破绽4：高手诈唬次数 对跟注站 ${xs}、没数据 ${x0}、对爱弃牌的人 ${xf}`);
    assert(count(STATION, 'normal') === count(null, 'normal'), '一般难度不看人'); }
  // 破绽 5：台词露馅。一般难度诈唬 / 大牌时会说心虚 / 得意的话，高手从不说
  { const tells = new Set(T.STYLE.solid.tell.bluff.concat(T.STYLE.solid.tell.strong));
    let nt = 0, xt = 0;
    for (let k = 0; k < 300; k++) {
      if (tells.has(T.style('solid', 'normal', { kind: 'raise', intent: k % 2 ? 'bluff' : 'strong', me: 'claude', meme: 'free' }))) nt++;
      if (tells.has(T.style('solid', 'expert', { kind: 'raise', intent: k % 2 ? 'bluff' : 'strong', me: 'claude', meme: 'free' }))) xt++;
    }
    assert(nt > 60 && xt === 0, `破绽5：露馅的台词 一般 ${nt} 次，高手 ${xt} 次`);
    const r = T.style('solid', 'expert', { kind: 'call', read: { to: '玩家', type: 'bluffy' }, me: 'claude', meme: 'free' });
    assert(typeof r === 'string' && r.length > 0 && !r.includes('{to}'), '高手的读人台词 ' + r); }
  console.log('expert > normal ok（5 个破绽高手都补上了）');
}

{ // 高手型（GPT）· 一般难度：会看人，但破绽是看人下结论太快、反着露馅
  const T = require('../web/talk.js');
  const seeded = s => () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x80000000; };
  const dec = (g, i, st, lv, seed) => E.botDecide(g, i, { style: st, level: lv, trials: 500, random: seeded(seed || 3) });
  const hu = () => { const g = E.newGame({ stack: 2000, sb: 10, bb: 20, seats: [{ id: 'a', name: 'A', kind: 'bot' }, { id: 'b', name: 'B', kind: 'bot' }] }); E.startHand(g); const sb = g.toAct; return { g, sb, bb: 1 - sb }; };
  const river = (board, bet) => { const s = hu(), g = s.g; E.act(g, { type: 'raise', amount: 60 }); E.act(g, { type: 'call' }); for (let k = 0; k < 4; k++) E.act(g, { type: 'check' }); g.board = board.slice(); if (bet) { E.act(g, { type: 'check' }); E.act(g, { type: 'raise', amount: bet }); } return s; };
  const board = ['As', 'Kd', '9c', '5h', '3s'];
  // 名字、理由
  { const { g, bb } = river(board, 0); g.players[bb].hole = ['Ah', 'Ad']; const d = dec(g, bb, 'shark', 'normal');
    assert(d.reason.startsWith('（电脑托管）高手型·一般：') && d.style === 'shark' && d.level === 'normal', '高手型理由前缀 ' + d.reason);
    const x = dec(g, bb, 'shark', 'expert'); assert(x.level === 'expert' && x.reason.startsWith('（电脑托管）高手型·高手：'), '高手型的高手难度 ' + x.reason); }
  // 公平：换掉别人的底牌，决定不变
  { const { g, bb, sb } = river(board, 120); g.stats = { [sb]: { hands: 6, vpip: 3, pfr: 2, agg: 4, calls: 2, caught: 1, facedBet: 4, foldBet: 2 } };
    g.players[bb].hole = ['Jh', 'Jc']; const d1 = dec(g, bb, 'shark', 'normal', 42);
    g.players[sb].hole = ['Ac', 'Ah']; g.deck = g.deck.slice().reverse(); const d2 = dec(g, bb, 'shark', 'normal', 42);
    assert(JSON.stringify(d1.action) === JSON.stringify(d2.action) && d1.eq === d2.eq, '高手型换掉别人底牌后决定变了：说明偷看了'); }
  // 破绽 1：看人下结论太快。对手只弃了 4 次下注，高手型就大量诈唬；稳健型高手（看人慢）几乎不变
  { const FOLD4 = { hands: 5, vpip: 1, pfr: 0, agg: 0, calls: 0, facedBet: 4, foldBet: 4 };
    const count = (st, lv, stats) => { let n = 0; for (let seed = 1; seed <= 40; seed++) { const { g, bb, sb } = river(board, 0); g.stats = stats ? { [sb]: Object.assign({}, stats) } : {}; g.players[bb].hole = ['7c', '2d']; if (dec(g, bb, st, lv, seed).action.type === 'raise') n++; } return n; };
    const s0 = count('shark', 'normal'), s4 = count('shark', 'normal', FOLD4), x0 = count('solid', 'expert'), x4 = count('solid', 'expert', FOLD4);
    assert(s4 >= s0 + 5 && x4 - x0 < s4 - s0, `高手型看人太快：诈唬 ${s0} → ${s4}；稳健型高手 ${x0} → ${x4}`); }
  // 破绽 2：被抓过一次诈唬，就一路跟到底。河牌满池下注，JJ：没印象时弃，抓到过对方一次诈唬后跟
  { const { g, bb, sb } = river(board, 120); g.players[bb].hole = ['Jh', 'Jd'];
    const before = dec(g, bb, 'shark', 'normal').action.type;
    g.stats = { [sb]: { hands: 4, vpip: 2, pfr: 1, agg: 2, calls: 1, caught: 1, facedBet: 1, foldBet: 0 } };
    const after = dec(g, bb, 'shark', 'normal').action.type;
    assert(before === 'fold' && after === 'call', `被抓过一次诈唬后：${before} → ${after}`); }
  // 破绽 3：反着露馅。诈唬时说嚣张的话，有大牌时大多不说话
  { const tells = new Set(T.STYLE.shark.tell.bluff); let bluffTell = 0, strongQuiet = 0;
    for (let k = 0; k < 200; k++) {
      if (tells.has(T.style('shark', 'normal', { kind: 'raise', intent: 'bluff', me: 'gpt', meme: 'free' }))) bluffTell++;
      if (T.style('shark', 'normal', { kind: 'raise', intent: 'strong', me: 'gpt', meme: 'free' }) === '') strongQuiet++;
    }
    assert(bluffTell > 50 && strongQuiet > 100, `高手型露馅：诈唬时嚣张 ${bluffTell}/200，大牌时不说话 ${strongQuiet}/200`);
    const r = T.style('shark', 'normal', { kind: 'call', read: { to: '玩家', type: 'bluffy' }, me: 'gpt', meme: 'free' });
    assert(typeof r === 'string' && !r.includes('{to}'), '高手型读人台词 ' + r); }
  console.log('shark ok');
}

{ // 高手型 · 高手难度一定比一般强：一般难度的 3 个破绽，同样的局面、同一个随机数种子下高手都补上了
  const T = require('../web/talk.js');
  const seeded = s => () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x80000000; };
  const dec = (g, i, lv, seed) => E.botDecide(g, i, { style: 'shark', level: lv, trials: 500, random: seeded(seed || 3) });
  const hu = () => { const g = E.newGame({ stack: 2000, sb: 10, bb: 20, seats: [{ id: 'a', name: 'A', kind: 'bot' }, { id: 'b', name: 'B', kind: 'bot' }] }); E.startHand(g); const sb = g.toAct; return { g, sb, bb: 1 - sb }; };
  const river = (board, bet) => { const s = hu(), g = s.g; E.act(g, { type: 'raise', amount: 60 }); E.act(g, { type: 'call' }); for (let k = 0; k < 4; k++) E.act(g, { type: 'check' }); g.board = board.slice(); if (bet) { E.act(g, { type: 'check' }); E.act(g, { type: 'raise', amount: bet }); } return s; };
  const board = ['As', 'Kd', '9c', '5h', '3s'];
  // 破绽 1：你故意弃 4 次牌，一般难度就拼命诈唬你；高手几乎不受影响
  { const FOLD4 = { hands: 5, vpip: 3, pfr: 1, agg: 0, calls: 0, facedBet: 4, foldBet: 4 };
    const count = (lv, stats) => { let n = 0; for (let seed = 1; seed <= 40; seed++) { const { g, bb, sb } = river(board, 0); g.stats = stats ? { [sb]: Object.assign({}, stats) } : {}; g.players[bb].hole = ['7c', '2d']; if (dec(g, bb, lv, seed).action.type === 'raise') n++; } return n; };
    const n0 = count('normal'), n4 = count('normal', FOLD4), x0 = count('expert'), x4 = count('expert', FOLD4);
    const est = lv => E.oppRead({ players: [{}, {}], stats: { 1: FOLD4 } }, 1, E.STYLES.shark[lv]).foldBet;
    assert(est('normal') >= 0.7 && est('expert') <= 0.62, `破绽1：弃 4 次后估计「被下注就弃」一般 ${est('normal')}，高手 ${est('expert')}`);
    assert(n4 - n0 >= 5 && x4 - x0 < n4 - n0, `破绽1：故意弃 4 次后诈唬次数 一般 ${n0} → ${n4}，高手 ${x0} → ${x4}`); }
  // 破绽 2：只被抓过一次诈唬，一般难度就从弃牌变成一路跟；高手的判断一点不变
  { const base = { hands: 4, vpip: 2, pfr: 1, agg: 1, calls: 1, facedBet: 1, foldBet: 0 };
    const run = (lv, caught) => { const { g, bb, sb } = river(board, 120); g.stats = { [sb]: Object.assign({}, base, { caught }) }; g.players[bb].hole = ['Jh', 'Jd']; return dec(g, bb, lv); };
    const n0 = run('normal', 0), n1 = run('normal', 1), x0 = run('expert', 0), x1 = run('expert', 1);
    assert(n0.action.type === 'fold' && n1.action.type === 'call' && x0.eq === x1.eq && x0.action.type === x1.action.type, `破绽2：一般 ${n0.action.type} → ${n1.action.type}；高手 ${x0.action.type}(${x0.eq}) → ${x1.action.type}(${x1.eq})`);
    // 真的爱诈唬（20 手里被抓 3 次），高手照样会抓
    const { g, bb, sb } = river(board, 120); g.stats = { [sb]: { hands: 20, vpip: 12, pfr: 7, agg: 20, calls: 6, caught: 3, facedBet: 8, foldBet: 3 } }; g.players[bb].hole = ['Jh', 'Jd'];
    assert(dec(g, bb, 'expert').action.type === 'call', '高手抓真正爱诈唬的人'); }
  // 破绽 3：一般难度诈唬时嚣张、大牌时不说话；高手都不会
  { const tells = new Set(T.STYLE.shark.tell.bluff); let tell = 0, quiet = 0;
    for (let k = 0; k < 200; k++) {
      if (tells.has(T.style('shark', 'expert', { kind: 'raise', intent: 'bluff', me: 'gpt', meme: 'free' }))) tell++;
      if (T.style('shark', 'expert', { kind: 'raise', intent: 'strong', me: 'gpt', meme: 'free' }) === '') quiet++;
    }
    assert(tell === 0 && quiet === 0, `破绽3：高手露馅台词 ${tell} 次，大牌不说话 ${quiet} 次`); }
  // 公平
  { const { g, bb, sb } = river(board, 120); g.stats = { [sb]: { hands: 20, vpip: 12, pfr: 7, agg: 20, calls: 6, caught: 3, facedBet: 8, foldBet: 3 } };
    g.players[bb].hole = ['Jh', 'Jc']; const d1 = dec(g, bb, 'expert', 42); g.players[sb].hole = ['Ac', 'Ah']; g.deck = g.deck.slice().reverse(); const d2 = dec(g, bb, 'expert', 42);
    assert(JSON.stringify(d1.action) === JSON.stringify(d2.action) && d1.eq === d2.eq, '高手型高手换掉别人底牌后决定变了'); }
  console.log('shark expert > normal ok（3 个破绽高手都补上了）');
}

{ // 激进型（Gemini、智谱）· 一般难度：玩得多、一直施压；破绽是不看人、被反加就怂、从不慢打
  const T = require('../web/talk.js');
  const seeded = s => () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x80000000; };
  const dec = (g, i, st, seed) => E.botDecide(g, i, { style: st || 'lag', level: 'normal', trials: 500, random: seeded(seed || 3) });
  const hu = () => { const g = E.newGame({ stack: 2000, sb: 10, bb: 20, seats: [{ id: 'a', name: 'A', kind: 'bot' }, { id: 'b', name: 'B', kind: 'bot' }] }); E.startHand(g); const sb = g.toAct; return { g, sb, bb: 1 - sb }; };
  const river = (board) => { const s = hu(), g = s.g; E.act(g, { type: 'raise', amount: 60 }); E.act(g, { type: 'call' }); for (let k = 0; k < 4; k++) E.act(g, { type: 'check' }); g.board = board.slice(); return s; };
  const board = ['As', 'Kd', '9c', '5h', '3s'];
  { const { g, bb } = river(board); g.players[bb].hole = ['Ah', 'Ad']; const d = dec(g, bb);
    assert(d.reason.startsWith('（电脑托管）激进型·一般：') && d.style === 'lag', '激进型理由前缀 ' + d.reason); }
  // 公平
  { const { g, bb, sb } = river(board); g.players[bb].hole = ['Jh', 'Jc']; const d1 = dec(g, bb, 'lag', 42);
    g.players[sb].hole = ['Ac', 'Ah']; g.deck = g.deck.slice().reverse(); const d2 = dec(g, bb, 'lag', 42);
    assert(JSON.stringify(d1.action) === JSON.stringify(d2.action) && d1.eq === d2.eq, '激进型换掉别人底牌后决定变了'); }
  // 破绽 1：不看人。对爱跟注的人照样诈唬，次数和没数据时一样，而且很多
  { const STATION = { hands: 30, vpip: 20, pfr: 3, agg: 5, calls: 40, facedBet: 20, foldBet: 2 };
    const count = stats => { let n = 0; for (let seed = 1; seed <= 40; seed++) { const { g, bb, sb } = river(board); g.stats = stats ? { [sb]: Object.assign({}, stats) } : {}; g.players[bb].hole = ['7c', '2d']; if (dec(g, bb, 'lag', seed).action.type === 'raise') n++; } return n; };
    const a = count(null), b = count(STATION);
    assert(a === b && a >= 10, `破绽1：激进型河牌诈唬 没数据 ${a} 次，对跟注站 ${b} 次`); }
  // 破绽 2：被反加就怂。翻牌她下注、被过牌加注，QJ 胜率够跟（≥ 底池赔率 + 5%）她也弃
  { const { g, sb } = hu(); E.act(g, { type: 'raise', amount: 60 }); E.act(g, { type: 'call' }); g.board = ['Kd', '9c', '4s'];
    E.act(g, { type: 'check' }); E.act(g, { type: 'raise', amount: 80 }); E.act(g, { type: 'raise', amount: 240 });
    g.players[sb].hole = ['Qh', 'Jh']; const L = E.legal(g), odds = L.callAmt / (L.pot + L.callAmt), d = dec(g, sb);
    assert(d.action.type === 'fold' && d.eq >= odds + 0.05, `破绽2：被反加 QJ ${d.action.type}，胜率 ${d.eq} vs 赔率 ${odds}`); }
  // 破绽 3：从不慢打。翻牌拿到三条，30 次每次都下注（稳健型偶尔会先过牌）
  { let bets = 0;
    for (let seed = 1; seed <= 30; seed++) { const { g, bb } = hu(); E.act(g, { type: 'raise', amount: 60 }); E.act(g, { type: 'call' }); g.board = ['Kd', '9c', '4s']; g.players[bb].hole = ['Kh', 'Ks']; if (dec(g, bb, 'lag', seed).action.type !== 'check') bets++; }
    assert(bets === 30, `破绽3：激进型拿三条下注 ${bets}/30 次`); }
  // 台词：有牌没牌一样吵，不露馅
  { let n = 0; for (let k = 0; k < 100; k++) if (T.style('lag', 'normal', { kind: 'raise', intent: k % 2 ? 'bluff' : 'strong', me: 'gemini', meme: 'free' })) n++;
    assert(n === 100, '激进型下注时总有话说 ' + n); }
  // 玩得最宽：6 人桌同一个座位（前位 / 庄位）把 169 种起手牌全试一遍，激进型开局的牌比稳健型、高手型都多
  { const R = 'AKQJT98765432', classes = [];
    for (let a = 0; a < 13; a++) for (let b = a; b < 13; b++) { if (a === b) classes.push([R[a] + 's', R[b] + 'h']); else { classes.push([R[a] + 's', R[b] + 's']); classes.push([R[a] + 's', R[b] + 'h']); } }
    const opens = (st, seat) => { let n = 0; for (const h of classes) { const g = E.newGame({ stack: 2000, sb: 10, bb: 20, seats: Array.from({ length: 6 }, (_, k) => ({ id: 's' + k, name: 'P' + k, kind: 'bot' })) }); E.startHand(g);
      while (g.toAct !== (seat === 'btn' ? g.button : g.toAct)) E.act(g, { type: 'fold' }); if (seat === 'btn') while (g.toAct !== g.button) E.act(g, { type: 'fold' });
      const i = g.toAct; g.players[i].hole = h.slice(); if (E.botDecide(g, i, { style: st, level: 'normal', random: seeded(1) }).action.type === 'raise') n++; } return n; };
    for (const seat of ['utg', 'btn']) { const l = opens('lag', seat), s1 = opens('solid', seat), s2 = opens('shark', seat);
      assert(l > s2 && s2 > s1, `${seat} 开局的起手牌种类：激进型 ${l}、高手型 ${s2}、稳健型 ${s1}`); } }
  console.log('lag ok');
}

{ // 激进型 · 高手难度一定比一般强：一般难度的 3 个破绽，同样的局面、同一个随机数种子下高手都补上了
  const seeded = s => () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x80000000; };
  const dec = (g, i, lv, seed) => E.botDecide(g, i, { style: 'lag', level: lv, trials: 500, random: seeded(seed || 3) });
  const hu = () => { const g = E.newGame({ stack: 2000, sb: 10, bb: 20, seats: [{ id: 'a', name: 'A', kind: 'bot' }, { id: 'b', name: 'B', kind: 'bot' }] }); E.startHand(g); const sb = g.toAct; return { g, sb, bb: 1 - sb }; };
  const river = (board) => { const s = hu(), g = s.g; E.act(g, { type: 'raise', amount: 60 }); E.act(g, { type: 'call' }); for (let k = 0; k < 4; k++) E.act(g, { type: 'check' }); g.board = board.slice(); return s; };
  const board = ['As', 'Kd', '9c', '5h', '3s'];
  { const { g, bb } = river(board); g.players[bb].hole = ['Ah', 'Ad']; const d = dec(g, bb, 'expert');
    assert(d.level === 'expert' && d.reason.startsWith('（电脑托管）激进型·高手：'), '激进型高手理由前缀 ' + d.reason); }
  // 破绽 1：不看人。对跟注站：一般照样诈唬，高手一次不诈唬；没数据时高手照样敢诈唬
  { const STATION = { hands: 30, vpip: 20, pfr: 3, agg: 5, calls: 40, facedBet: 20, foldBet: 2 };
    const count = (lv, stats) => { let n = 0; for (let seed = 1; seed <= 40; seed++) { const { g, bb, sb } = river(board); g.stats = stats ? { [sb]: Object.assign({}, stats) } : {}; g.players[bb].hole = ['7c', '2d']; if (dec(g, bb, lv, seed).action.type === 'raise') n++; } return n; };
    const ns = count('normal', STATION), xs = count('expert', STATION), x0 = count('expert');
    assert(ns >= 10 && xs === 0 && x0 >= 5, `破绽1：对跟注站诈唬 一般 ${ns} 次、高手 ${xs} 次；高手没数据时 ${x0} 次`); }
  // 破绽 2：被反加就怂。同一手 QJ 被过牌加注：一般弃，高手按胜率继续
  { const { g, sb } = hu(); E.act(g, { type: 'raise', amount: 60 }); E.act(g, { type: 'call' }); g.board = ['Kd', '9c', '4s'];
    E.act(g, { type: 'check' }); E.act(g, { type: 'raise', amount: 80 }); E.act(g, { type: 'raise', amount: 240 });
    g.players[sb].hole = ['Qh', 'Jh']; const n = dec(g, sb, 'normal'), x = dec(g, sb, 'expert');
    assert(n.action.type === 'fold' && x.action.type !== 'fold', `破绽2：被反加 QJ 一般 ${n.action.type}，高手 ${x.action.type}`); }
  // 破绽 3：从不慢打。翻牌三条：一般 30 次都下注，高手有几次先过牌
  { let nc = 0, xc = 0;
    for (let seed = 1; seed <= 30; seed++) { const { g, bb } = hu(); E.act(g, { type: 'raise', amount: 60 }); E.act(g, { type: 'call' }); g.board = ['Kd', '9c', '4s']; g.players[bb].hole = ['Kh', 'Ks'];
      if (dec(g, bb, 'normal', seed).action.type === 'check') nc++; if (dec(g, bb, 'expert', seed).action.type === 'check') xc++; }
    assert(nc === 0 && xc >= 2, `破绽3：三条先过牌 一般 ${nc} 次，高手 ${xc} 次`); }
  // 公平
  { const { g, bb, sb } = river(board); g.stats = { [sb]: { hands: 20, vpip: 12, pfr: 7, agg: 20, calls: 6, caught: 3, facedBet: 8, foldBet: 3 } };
    g.players[bb].hole = ['Jh', 'Jc']; const d1 = dec(g, bb, 'expert', 42); g.players[sb].hole = ['Ac', 'Ah']; g.deck = g.deck.slice().reverse(); const d2 = dec(g, bb, 'expert', 42);
    assert(JSON.stringify(d1.action) === JSON.stringify(d2.action) && d1.eq === d2.eq, '激进型高手换掉别人底牌后决定变了'); }
  console.log('lag expert > normal ok（3 个破绽高手都补上了）');
}

{ // 胆小型（Kimi、豆包）· 一般难度：只玩大牌；破绽是盲注好偷、一被下注就跑、出手就是真货
  const T = require('../web/talk.js');
  const seeded = s => () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x80000000; };
  const dec = (g, i, st, seed) => E.botDecide(g, i, { style: st || 'timid', level: 'normal', trials: 500, random: seeded(seed || 3) });
  const hu = () => { const g = E.newGame({ stack: 2000, sb: 10, bb: 20, seats: [{ id: 'a', name: 'A', kind: 'bot' }, { id: 'b', name: 'B', kind: 'bot' }] }); E.startHand(g); const sb = g.toAct; return { g, sb, bb: 1 - sb }; };
  const six = () => { const g = E.newGame({ stack: 2000, sb: 10, bb: 20, seats: Array.from({ length: 6 }, (_, k) => ({ id: 's' + k, name: 'P' + k, kind: 'bot' })) }); E.startHand(g); return g; };
  const R = 'AKQJT98765432', classes = [];
  for (let a = 0; a < 13; a++) for (let b = a; b < 13; b++) { if (a === b) classes.push([R[a] + 's', R[b] + 'h']); else { classes.push([R[a] + 's', R[b] + 's']); classes.push([R[a] + 's', R[b] + 'h']); } }
  { const { g, sb } = hu(); E.act(g, { type: 'raise', amount: 60 }); E.act(g, { type: 'call' }); for (let k = 0; k < 4; k++) E.act(g, { type: 'check' }); g.board = ['As', 'Kd', '9c', '5h', '3s'];
    const bb = 1 - sb; g.players[bb].hole = ['Ah', 'Ad']; const d = dec(g, bb);
    assert(d.reason.startsWith('（电脑托管）胆小型·一般：') && d.style === 'timid', '胆小型理由前缀 ' + d.reason);
    g.players[bb].hole = ['Jh', 'Jc']; const d1 = dec(g, bb, 'timid', 42); g.players[sb].hole = ['Ac', 'Ah']; g.deck = g.deck.slice().reverse(); const d2 = dec(g, bb, 'timid', 42);
    assert(JSON.stringify(d1.action) === JSON.stringify(d2.action) && d1.eq === d2.eq, '胆小型换掉别人底牌后决定变了'); }
  // 玩得最紧：同一个座位 169 种起手牌逐个试，胆小型开局的牌比稳健型少
  for (const seat of ['utg', 'btn']) {
    const opens = st => { let n = 0; for (const h of classes) { const g = six(); if (seat === 'btn') while (g.toAct !== g.button) E.act(g, { type: 'fold' }); const i = g.toAct; g.players[i].hole = h.slice(); if (dec(g, i, st, 1).action.type === 'raise') n++; } return n; };
    const t = opens('timid'), s = opens('solid'); assert(t < s, `${seat} 开局的起手牌种类：胆小型 ${t}、稳健型 ${s}`); }
  // 破绽 1：盲注好偷。庄位加注，大盲 169 种牌里胆小型继续玩的很少，比稳健型少一大截
  { const defend = st => { let n = 0; for (const h of classes) { const g = six(); while (g.toAct !== g.button) E.act(g, { type: 'fold' }); E.act(g, { type: 'raise', amount: 60 }); E.act(g, { type: 'fold' }); const i = g.toAct; g.players[i].hole = h.slice(); if (dec(g, i, st, 1).action.type !== 'fold') n++; } return n; };
    const t = defend('timid'), s = defend('solid'); assert(t <= 22 && t < s * 0.6, `破绽1：大盲防守的起手牌种类 胆小型 ${t}、稳健型 ${s}`); }
  // 破绽 2：一被下注就跑。翻牌被下满池，QQ 胜率约一半（只要 33%）：稳健型跟，胆小型弃
  { const { g, bb } = hu(); E.act(g, { type: 'raise', amount: 60 }); E.act(g, { type: 'call' }); g.board = ['Kd', '9c', '4s']; E.act(g, { type: 'check' }); E.act(g, { type: 'raise', amount: 120 });
    g.players[bb].hole = ['Qd', 'Qc']; const L = E.legal(g), odds = L.callAmt / (L.pot + L.callAmt), t = dec(g, bb), s = dec(g, bb, 'solid');
    assert(t.action.type === 'fold' && s.action.type === 'call' && t.eq >= odds + 0.1, `破绽2：QQ 被下满池 胆小型 ${t.action.type}、稳健型 ${s.action.type}，胜率 ${t.eq} vs 赔率 ${odds}`); }
  // 破绽 3：出手就是真货。河牌空气 40 次一次都不诈唬；有大牌下注时一半以上会忍不住说出来
  { let bluffs = 0;
    for (let seed = 1; seed <= 40; seed++) { const { g, sb } = hu(); E.act(g, { type: 'raise', amount: 60 }); E.act(g, { type: 'call' }); for (let k = 0; k < 4; k++) E.act(g, { type: 'check' }); g.board = ['As', 'Kd', '9c', '5h', '3s']; const bb = 1 - sb; g.players[bb].hole = ['7c', '2d']; if (dec(g, bb, 'timid', seed).action.type === 'raise') bluffs++; }
    const tells = new Set(T.STYLE.timid.tell.strong); let said = 0;
    for (let k = 0; k < 200; k++) if (tells.has(T.style('timid', 'normal', { kind: 'raise', intent: 'strong', me: 'kimi', meme: 'free' }))) said++;
    assert(bluffs === 0 && said > 60, `破绽3：河牌空气诈唬 ${bluffs}/40 次；大牌时说漏嘴 ${said}/200 次`); }
  console.log('timid ok');
}

{ // 胆小型 · 高手难度一定比一般强：一般难度的 3 个破绽，同样的局面、同一个随机数种子下高手都补上了；而且还是最紧
  const T = require('../web/talk.js');
  const seeded = s => () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x80000000; };
  const dec = (g, i, lv, seed, st) => E.botDecide(g, i, { style: st || 'timid', level: lv, trials: 500, random: seeded(seed || 3) });
  const hu = () => { const g = E.newGame({ stack: 2000, sb: 10, bb: 20, seats: [{ id: 'a', name: 'A', kind: 'bot' }, { id: 'b', name: 'B', kind: 'bot' }] }); E.startHand(g); const sb = g.toAct; return { g, sb, bb: 1 - sb }; };
  const six = () => { const g = E.newGame({ stack: 2000, sb: 10, bb: 20, seats: Array.from({ length: 6 }, (_, k) => ({ id: 's' + k, name: 'P' + k, kind: 'bot' })) }); E.startHand(g); return g; };
  const R = 'AKQJT98765432', classes = [];
  for (let a = 0; a < 13; a++) for (let b = a; b < 13; b++) { if (a === b) classes.push([R[a] + 's', R[b] + 'h']); else { classes.push([R[a] + 's', R[b] + 's']); classes.push([R[a] + 's', R[b] + 'h']); } }
  { const { g, sb } = hu(); E.act(g, { type: 'raise', amount: 60 }); E.act(g, { type: 'call' }); for (let k = 0; k < 4; k++) E.act(g, { type: 'check' }); g.board = ['As', 'Kd', '9c', '5h', '3s'];
    const bb = 1 - sb; g.players[bb].hole = ['Ah', 'Ad']; const d = dec(g, bb, 'expert');
    assert(d.level === 'expert' && d.reason.startsWith('（电脑托管）胆小型·高手：'), '胆小型高手理由前缀 ' + d.reason);
    g.players[bb].hole = ['Jh', 'Jc']; const d1 = dec(g, bb, 'expert', 42); g.players[sb].hole = ['Ac', 'Ah']; g.deck = g.deck.slice().reverse(); const d2 = dec(g, bb, 'expert', 42);
    assert(JSON.stringify(d1.action) === JSON.stringify(d2.action) && d1.eq === d2.eq, '胆小型高手换掉别人底牌后决定变了'); }
  // 还是最紧：开局的牌比稳健型（一般）少
  for (const seat of ['utg', 'btn']) {
    const opens = (st, lv) => { let n = 0; for (const h of classes) { const g = six(); if (seat === 'btn') while (g.toAct !== g.button) E.act(g, { type: 'fold' }); const i = g.toAct; g.players[i].hole = h.slice(); if (dec(g, i, lv, 1, st).action.type === 'raise') n++; } return n; };
    const t = opens('timid', 'expert'), s = opens('solid', 'normal'); assert(t < s, `${seat} 开局的起手牌种类：胆小型高手 ${t}、稳健型 ${s}`); }
  // 破绽 1：盲注好偷。庄位偷盲时，高手大盲防守的牌比一般多一半以上
  { const defend = lv => { let n = 0; for (const h of classes) { const g = six(); while (g.toAct !== g.button) E.act(g, { type: 'fold' }); E.act(g, { type: 'raise', amount: 60 }); E.act(g, { type: 'fold' }); const i = g.toAct; g.players[i].hole = h.slice(); if (dec(g, i, lv, 1).action.type !== 'fold') n++; } return n; };
    const n = defend('normal'), x = defend('expert'); assert(x >= n * 1.5, `破绽1：大盲防守的起手牌种类 一般 ${n}、高手 ${x}`); }
  // 破绽 2：一被下注就跑。QQ 被下满池：一般弃，高手跟
  { const { g, bb } = hu(); E.act(g, { type: 'raise', amount: 60 }); E.act(g, { type: 'call' }); g.board = ['Kd', '9c', '4s']; E.act(g, { type: 'check' }); E.act(g, { type: 'raise', amount: 120 });
    g.players[bb].hole = ['Qd', 'Qc']; const n = dec(g, bb, 'normal'), x = dec(g, bb, 'expert');
    assert(n.action.type === 'fold' && x.action.type !== 'fold', `破绽2：QQ 被下满池 一般 ${n.action.type}、高手 ${x.action.type}`); }
  // 破绽 3：出手就是真货。河牌空气：一般从不诈唬，高手有时诈唬；高手有大牌时不说漏嘴
  { const count = lv => { let n = 0; for (let seed = 1; seed <= 40; seed++) { const { g, sb } = hu(); E.act(g, { type: 'raise', amount: 60 }); E.act(g, { type: 'call' }); for (let k = 0; k < 4; k++) E.act(g, { type: 'check' }); g.board = ['As', 'Kd', '9c', '5h', '3s']; const bb = 1 - sb; g.players[bb].hole = ['7c', '2d']; if (dec(g, bb, lv, seed).action.type === 'raise') n++; } return n; };
    const n = count('normal'), x = count('expert');
    const tells = new Set(T.STYLE.timid.tell.strong.concat(T.STYLE.timid.tell.bluff)); let said = 0;
    for (let k = 0; k < 200; k++) if (tells.has(T.style('timid', 'expert', { kind: 'raise', intent: k % 2 ? 'strong' : 'bluff', me: 'kimi', meme: 'free' }))) said++;
    assert(n === 0 && x >= 3 && said === 0, `破绽3：河牌空气诈唬 一般 ${n}、高手 ${x}；高手说漏嘴 ${said} 次`); }
  console.log('timid expert > normal ok（3 个破绽高手都补上了）');
}

{ // 爱跟型（DeepSeek、千问）· 一般难度：玩得多、很少加注；破绽是什么都跟、一出手就是大牌、中等牌只会过牌
  const T = require('../web/talk.js');
  const seeded = s => () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x80000000; };
  const dec = (g, i, st, seed) => E.botDecide(g, i, { style: st || 'station', level: 'normal', trials: 500, random: seeded(seed || 3) });
  const hu = () => { const g = E.newGame({ stack: 2000, sb: 10, bb: 20, seats: [{ id: 'a', name: 'A', kind: 'bot' }, { id: 'b', name: 'B', kind: 'bot' }] }); E.startHand(g); const sb = g.toAct; return { g, sb, bb: 1 - sb }; };
  const six = () => { const g = E.newGame({ stack: 2000, sb: 10, bb: 20, seats: Array.from({ length: 6 }, (_, k) => ({ id: 's' + k, name: 'P' + k, kind: 'bot' })) }); E.startHand(g); return g; };
  const R = 'AKQJT98765432', classes = [];
  for (let a = 0; a < 13; a++) for (let b = a; b < 13; b++) { if (a === b) classes.push([R[a] + 's', R[b] + 'h']); else { classes.push([R[a] + 's', R[b] + 's']); classes.push([R[a] + 's', R[b] + 'h']); } }
  const riverBet = bet => { const s = hu(), g = s.g; E.act(g, { type: 'raise', amount: 60 }); E.act(g, { type: 'call' }); for (let k = 0; k < 4; k++) E.act(g, { type: 'check' }); g.board = ['As', 'Kd', '9c', '5h', '3s']; E.act(g, { type: 'check' }); E.act(g, { type: 'raise', amount: bet }); return s; };
  { const { g, bb, sb } = riverBet(90); g.players[bb].hole = ['Jh', 'Jc']; const d1 = dec(g, bb, 'station', 42);
    assert(d1.reason.startsWith('（电脑托管）爱跟型·一般：') && d1.style === 'station', '爱跟型理由前缀 ' + d1.reason);
    g.players[sb].hole = ['Ac', 'Ah']; g.deck = g.deck.slice().reverse(); const d2 = dec(g, bb, 'station', 42);
    assert(JSON.stringify(d1.action) === JSON.stringify(d2.action) && d1.eq === d2.eq, '爱跟型换掉别人底牌后决定变了'); }
  // 玩得多、加注少：同一个座位 169 种起手牌逐个试，爱跟型入池（加注 + 溜进去）的牌比稳健型多，主动加注的牌比稳健型少
  for (const seat of ['utg', 'btn']) {
    const tally = st => { let play = 0, raise = 0; for (const h of classes) { const g = six(); if (seat === 'btn') while (g.toAct !== g.button) E.act(g, { type: 'fold' }); const i = g.toAct; g.players[i].hole = h.slice(); const t = dec(g, i, st, 1).action.type; if (t !== 'fold') play++; if (t === 'raise' || t === 'allin') raise++; } return { play, raise }; };
    const a = tally('station'), s = tally('solid');
    assert(a.play > s.play && a.raise < s.raise, `${seat}：爱跟型 入池 ${a.play} 种、加注 ${a.raise} 种；稳健型 入池 ${s.play}、加注 ${s.raise}`); }
  // 破绽 1：什么都跟。河牌被下 3/4 池，中对子 98：稳健型弃，爱跟型跟
  { const { g, bb } = riverBet(90); g.players[bb].hole = ['9h', '8h']; const a = dec(g, bb), s = dec(g, bb, 'solid');
    assert(a.action.type === 'call' && s.action.type === 'fold', `破绽1：中对子被下 3/4 池 爱跟型 ${a.action.type}、稳健型 ${s.action.type}（胜率 ${a.eq}）`); }
  // 破绽 2：一出手就是大牌。翻牌被下注：顶对好踢脚只跟不加，三条才加注；难得加注时一半以上会说漏嘴
  { const flopBet = hole => { const { g, bb } = hu(); E.act(g, { type: 'raise', amount: 60 }); E.act(g, { type: 'call' }); g.board = ['Kd', '9c', '4s']; E.act(g, { type: 'check' }); E.act(g, { type: 'raise', amount: 80 }); g.players[bb].hole = hole; return dec(g, bb).action.type; };
    const tp = flopBet(['Kh', 'Qc']), set = flopBet(['9h', '9s']);
    const tells = new Set(T.STYLE.station.tell.strong); let said = 0;
    for (let k = 0; k < 200; k++) if (tells.has(T.style('station', 'normal', { kind: 'raise', intent: 'strong', me: 'deepseek', meme: 'free' }))) said++;
    assert(tp === 'call' && (set === 'raise' || set === 'allin') && said > 60, `破绽2：顶对 ${tp}、三条 ${set}；加注时说漏嘴 ${said}/200`); }
  // 破绽 3：中等牌只会过牌。翻牌先说话、拿中对子：稳健型多半下注保护，爱跟型多半过牌（让你免费看牌）
  { let a = 0, s = 0;
    for (let seed = 1; seed <= 30; seed++) { const { g, bb } = hu(); E.act(g, { type: 'raise', amount: 60 }); E.act(g, { type: 'call' }); g.board = ['Kd', '9c', '4s']; g.players[bb].hole = ['Qh', '9h'];
      if (dec(g, bb, 'station', seed).action.type === 'raise') a++; if (dec(g, bb, 'solid', seed).action.type === 'raise') s++; }
    assert(a <= 5 && s >= 20, `破绽3：中对子先说话时下注 爱跟型 ${a}/30、稳健型 ${s}/30`); }
  console.log('station ok');
}

{ // 爱跟型 · 高手难度一定比一般强：一般难度的 3 个破绽，同样的局面、同一个随机数种子下高手都补上了；翻牌前还是爱跟
  const T = require('../web/talk.js');
  const seeded = s => () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x80000000; };
  const dec = (g, i, lv, seed, st) => E.botDecide(g, i, { style: st || 'station', level: lv, trials: 500, random: seeded(seed || 3) });
  const hu = () => { const g = E.newGame({ stack: 2000, sb: 10, bb: 20, seats: [{ id: 'a', name: 'A', kind: 'bot' }, { id: 'b', name: 'B', kind: 'bot' }] }); E.startHand(g); const sb = g.toAct; return { g, sb, bb: 1 - sb }; };
  const six = () => { const g = E.newGame({ stack: 2000, sb: 10, bb: 20, seats: Array.from({ length: 6 }, (_, k) => ({ id: 's' + k, name: 'P' + k, kind: 'bot' })) }); E.startHand(g); return g; };
  const R = 'AKQJT98765432', classes = [];
  for (let a = 0; a < 13; a++) for (let b = a; b < 13; b++) { if (a === b) classes.push([R[a] + 's', R[b] + 'h']); else { classes.push([R[a] + 's', R[b] + 's']); classes.push([R[a] + 's', R[b] + 'h']); } }
  const riverBet = bet => { const s = hu(), g = s.g; E.act(g, { type: 'raise', amount: 60 }); E.act(g, { type: 'call' }); for (let k = 0; k < 4; k++) E.act(g, { type: 'check' }); g.board = ['As', 'Kd', '9c', '5h', '3s']; E.act(g, { type: 'check' }); E.act(g, { type: 'raise', amount: bet }); return s; };
  { const { g, bb, sb } = riverBet(90); g.players[bb].hole = ['Jh', 'Jc']; const d1 = dec(g, bb, 'expert', 42);
    assert(d1.level === 'expert' && d1.reason.startsWith('（电脑托管）爱跟型·高手：'), '爱跟型高手理由前缀 ' + d1.reason);
    g.players[sb].hole = ['Ac', 'Ah']; g.deck = g.deck.slice().reverse(); const d2 = dec(g, bb, 'expert', 42);
    assert(JSON.stringify(d1.action) === JSON.stringify(d2.action) && d1.eq === d2.eq, '爱跟型高手换掉别人底牌后决定变了'); }
  // 翻牌前还是爱跟：入池的牌比稳健型多、加注的比稳健型少
  for (const seat of ['utg', 'btn']) {
    const tally = (st, lv) => { let play = 0, raise = 0; for (const h of classes) { const g = six(); if (seat === 'btn') while (g.toAct !== g.button) E.act(g, { type: 'fold' }); const i = g.toAct; g.players[i].hole = h.slice(); const t = dec(g, i, lv, 1, st).action.type; if (t !== 'fold') play++; if (t === 'raise' || t === 'allin') raise++; } return { play, raise }; };
    const a = tally('station', 'expert'), s = tally('solid', 'normal');
    assert(a.play > s.play && a.raise < s.raise, `${seat}：爱跟型高手 入池 ${a.play}、加注 ${a.raise}；稳健型 入池 ${s.play}、加注 ${s.raise}`); }
  // 破绽 1：什么都跟。中对子被下 3/4 池：一般跟、高手弃；对爱诈唬的人高手照样跟
  { const { g, bb, sb } = riverBet(90); g.players[bb].hole = ['9h', '8h']; const n = dec(g, bb, 'normal'), x = dec(g, bb, 'expert');
    g.stats = { [sb]: { hands: 20, vpip: 12, pfr: 7, agg: 20, calls: 6, caught: 3, facedBet: 8, foldBet: 3 } }; const xb = dec(g, bb, 'expert');
    assert(n.action.type === 'call' && x.action.type === 'fold' && xb.action.type === 'call', `破绽1：中对子 一般 ${n.action.type}、高手 ${x.action.type}、高手对爱诈唬的人 ${xb.action.type}`); }
  // 破绽 2：一出手就是大牌。翻牌被下注、拿同花听牌：一般从不加注，高手有时加注半诈唬；高手难得加注时也不说漏嘴
  { let n = 0, x = 0;
    for (let seed = 1; seed <= 30; seed++) { const { g, bb } = hu(); E.act(g, { type: 'raise', amount: 60 }); E.act(g, { type: 'call' }); g.board = ['Kd', '9d', '4s']; E.act(g, { type: 'check' }); E.act(g, { type: 'raise', amount: 80 }); g.players[bb].hole = ['Ad', '5d'];
      if (dec(g, bb, 'normal', seed).action.type === 'raise') n++; if (dec(g, bb, 'expert', seed).action.type === 'raise') x++; }
    const tells = new Set(T.STYLE.station.tell.strong); let said = 0;
    for (let k = 0; k < 200; k++) if (tells.has(T.style('station', 'expert', { kind: 'raise', intent: 'strong', me: 'deepseek', meme: 'free' }))) said++;
    assert(n === 0 && x >= 3 && said === 0, `破绽2：听牌加注 一般 ${n}/30、高手 ${x}/30；高手说漏嘴 ${said}`); }
  // 破绽 3：中等牌只会过牌。中对子先说话：一般几乎不下注，高手多半下注保护
  { let n = 0, x = 0;
    for (let seed = 1; seed <= 30; seed++) { const { g, bb } = hu(); E.act(g, { type: 'raise', amount: 60 }); E.act(g, { type: 'call' }); g.board = ['Kd', '9c', '4s']; g.players[bb].hole = ['Qh', '9h'];
      if (dec(g, bb, 'normal', seed).action.type === 'raise') n++; if (dec(g, bb, 'expert', seed).action.type === 'raise') x++; }
    assert(n <= 5 && x >= 15, `破绽3：中对子先说话时下注 一般 ${n}/30、高手 ${x}/30`); }
  console.log('station expert > normal ok（3 个破绽高手都补上了）');
}

{ // 疯子型（Grok）· 一般难度：全桌最疯；破绽是乱诈唬不看人、动不动全下、输了大底池就上头
  const T = require('../web/talk.js');
  const seeded = s => () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x80000000; };
  const dec = (g, i, st, seed) => E.botDecide(g, i, { style: st || 'maniac', level: 'normal', trials: 500, random: seeded(seed || 3) });
  const hu = () => { const g = E.newGame({ stack: 2000, sb: 10, bb: 20, seats: [{ id: 'a', name: 'A', kind: 'bot' }, { id: 'b', name: 'B', kind: 'bot' }] }); E.startHand(g); const sb = g.toAct; return { g, sb, bb: 1 - sb }; };
  const six = () => { const g = E.newGame({ stack: 2000, sb: 10, bb: 20, seats: Array.from({ length: 6 }, (_, k) => ({ id: 's' + k, name: 'P' + k, kind: 'bot' })) }); E.startHand(g); return g; };
  const R = 'AKQJT98765432', classes = [];
  for (let a = 0; a < 13; a++) for (let b = a; b < 13; b++) { if (a === b) classes.push([R[a] + 's', R[b] + 'h']); else { classes.push([R[a] + 's', R[b] + 's']); classes.push([R[a] + 's', R[b] + 'h']); } }
  const river = () => { const s = hu(), g = s.g; E.act(g, { type: 'raise', amount: 60 }); E.act(g, { type: 'call' }); for (let k = 0; k < 4; k++) E.act(g, { type: 'check' }); g.board = ['As', 'Kd', '9c', '5h', '3s']; return s; };
  const TILT = i => [{ t: 'bigpot', a: 1 - i, v: i, w: 2, h: 0, text: '输了大底池' }]; // 上一手（第 0 手 = 这手的前一手）
  { const { g, bb, sb } = river(); g.players[bb].hole = ['Jh', 'Jc']; const d1 = dec(g, bb, 'maniac', 42);
    assert(d1.reason.startsWith('（电脑托管）疯子型·一般：') && d1.style === 'maniac', '疯子型理由前缀 ' + d1.reason);
    g.players[sb].hole = ['Ac', 'Ah']; g.deck = g.deck.slice().reverse(); const d2 = dec(g, bb, 'maniac', 42);
    assert(JSON.stringify(d1.action) === JSON.stringify(d2.action) && d1.eq === d2.eq, '疯子型换掉别人底牌后决定变了'); }
  // 全桌最疯：同一个座位 169 种起手牌逐个试，疯子型开局（加注或全下）的牌比激进型还多
  const opens = (st, seat, mem) => { let n = 0, jams = 0, weakJam = 0; classes.forEach((h, k) => { const g = six(); if (seat === 'btn') while (g.toAct !== g.button) E.act(g, { type: 'fold' }); const i = g.toAct; if (mem) g.memory = mem(i); g.players[i].hole = h.slice(); const t = dec(g, i, st, k + 1).action.type; if (t === 'raise' || t === 'allin') n++; if (t === 'allin') { jams++; if (E.handPct(h) > 0.4) weakJam++; } }); return { n, jams, weakJam }; };
  for (const seat of ['utg', 'btn']) { const m = opens('maniac', seat), l = opens('lag', seat); assert(m.n > l.n, `${seat} 开局的起手牌种类：疯子型 ${m.n}、激进型 ${l.n}`); }
  // 破绽 1：乱诈唬、不看人。河牌空气：对跟注站和没数据时一样多，而且很多
  { const STATION = { hands: 30, vpip: 20, pfr: 3, agg: 5, calls: 40, facedBet: 20, foldBet: 2 };
    const count = stats => { let n = 0; for (let seed = 1; seed <= 40; seed++) { const { g, bb, sb } = river(); g.stats = stats ? { [sb]: Object.assign({}, stats) } : {}; g.players[bb].hole = ['7c', '2d']; if (dec(g, bb, 'maniac', seed).action.type === 'raise') n++; } return n; };
    const a = count(null), b = count(STATION); assert(a === b && a >= 15, `破绽1：河牌空气诈唬 没数据 ${a}/40、对跟注站 ${b}/40`); }
  // 破绽 2：动不动全下。庄位 169 种牌里有不少直接全下，其中有烂牌
  { const b = opens('maniac', 'btn'); assert(b.jams >= 5 && b.weakJam >= 1, `破绽2：庄位直接全下 ${b.jams} 种，其中烂牌（排在 40% 以后）${b.weakJam} 种`); }
  // 破绽 3：输了大底池就上头。上一手输了大底池：开局更宽、全下更多、河牌诈唬更多，理由里写「上头了」，嘴上会骂
  { const calm = opens('maniac', 'utg'), mad = opens('maniac', 'utg', TILT);
    const bluffs = mem => { let n = 0, why = ''; for (let seed = 1; seed <= 40; seed++) { const { g, bb } = river(); g.handNo = 1; if (mem) g.memory = mem(bb); g.players[bb].hole = ['7c', '2d']; const d = dec(g, bb, 'maniac', seed); why = d.reason; if (d.action.type === 'raise') n++; } return { n, why }; };
    const b0 = bluffs(null), b1 = bluffs(TILT);
    let cursed = 0; const lines = new Set(T.STYLE.maniac.tiltLines);
    for (let k = 0; k < 200; k++) if (lines.has(T.style('maniac', 'normal', { kind: 'raise', tilt: true, me: 'grok', meme: 'free' }))) cursed++;
    assert(mad.n > calm.n && mad.jams > calm.jams && b1.n > b0.n && b1.why.includes('上头了') && cursed > 60,
      `破绽3：前位开局 ${calm.n} → ${mad.n}、全下 ${calm.jams} → ${mad.jams}；河牌诈唬 ${b0.n} → ${b1.n}；上头时骂人 ${cursed}/200`); }
  console.log('maniac ok');
}

{ // 疯子型 · 高手难度一定比一般强：一般难度的 3 个破绽，同样的局面、同一个随机数种子下高手都补上了；还是最疯
  const T = require('../web/talk.js');
  const seeded = s => () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x80000000; };
  const dec = (g, i, lv, seed, st) => E.botDecide(g, i, { style: st || 'maniac', level: lv, trials: 500, random: seeded(seed || 3) });
  const hu = () => { const g = E.newGame({ stack: 2000, sb: 10, bb: 20, seats: [{ id: 'a', name: 'A', kind: 'bot' }, { id: 'b', name: 'B', kind: 'bot' }] }); E.startHand(g); const sb = g.toAct; return { g, sb, bb: 1 - sb }; };
  const six = () => { const g = E.newGame({ stack: 2000, sb: 10, bb: 20, seats: Array.from({ length: 6 }, (_, k) => ({ id: 's' + k, name: 'P' + k, kind: 'bot' })) }); E.startHand(g); return g; };
  const R = 'AKQJT98765432', classes = [];
  for (let a = 0; a < 13; a++) for (let b = a; b < 13; b++) { if (a === b) classes.push([R[a] + 's', R[b] + 'h']); else { classes.push([R[a] + 's', R[b] + 's']); classes.push([R[a] + 's', R[b] + 'h']); } }
  const river = () => { const s = hu(), g = s.g; E.act(g, { type: 'raise', amount: 60 }); E.act(g, { type: 'call' }); for (let k = 0; k < 4; k++) E.act(g, { type: 'check' }); g.board = ['As', 'Kd', '9c', '5h', '3s']; return s; };
  const TILT = i => [{ t: 'bigpot', a: 1 - i, v: i, w: 2, h: 0, text: '输了大底池' }];
  const opens = (lv, seat, mem, st) => { let n = 0, jams = 0, weakJam = 0; classes.forEach((h, k) => { const g = six(); if (seat === 'btn') while (g.toAct !== g.button) E.act(g, { type: 'fold' }); const i = g.toAct; if (mem) g.memory = mem(i); g.players[i].hole = h.slice(); const t = dec(g, i, lv, k + 1, st).action.type; if (t === 'raise' || t === 'allin') n++; if (t === 'allin') { jams++; if (E.handPct(h) > 0.4) weakJam++; } }); return { n, jams, weakJam }; };
  { const { g, bb, sb } = river(); g.players[bb].hole = ['Jh', 'Jc']; const d1 = dec(g, bb, 'expert', 42);
    assert(d1.level === 'expert' && d1.reason.startsWith('（电脑托管）疯子型·高手：'), '疯子型高手理由前缀 ' + d1.reason);
    g.players[sb].hole = ['Ac', 'Ah']; g.deck = g.deck.slice().reverse(); const d2 = dec(g, bb, 'expert', 42);
    assert(JSON.stringify(d1.action) === JSON.stringify(d2.action) && d1.eq === d2.eq, '疯子型高手换掉别人底牌后决定变了'); }
  // 还是最疯：开局的牌比激进型高手还多
  for (const seat of ['utg', 'btn']) { const m = opens('expert', seat), l = opens('expert', seat, null, 'lag'); assert(m.n > l.n, `${seat} 开局：疯子型高手 ${m.n}、激进型高手 ${l.n}`); }
  // 破绽 1：乱诈唬、不看人。对跟注站：一般照样诈唬，高手一次不诈唬；对陌生人高手照样敢诈唬
  { const STATION = { hands: 30, vpip: 20, pfr: 3, agg: 5, calls: 40, facedBet: 20, foldBet: 2 };
    const count = (lv, stats) => { let n = 0; for (let seed = 1; seed <= 40; seed++) { const { g, bb, sb } = river(); g.stats = stats ? { [sb]: Object.assign({}, stats) } : {}; g.players[bb].hole = ['7c', '2d']; if (dec(g, bb, lv, seed).action.type === 'raise') n++; } return n; };
    const ns = count('normal', STATION), xs = count('expert', STATION), x0 = count('expert');
    assert(ns >= 15 && xs === 0 && x0 >= 5, `破绽1：对跟注站诈唬 一般 ${ns}、高手 ${xs}；高手对陌生人 ${x0}`); }
  // 破绽 2：动不动全下（包括烂牌）。庄位 169 种牌：一般有烂牌直接全下，高手直接全下的都是前 12% 的好牌
  { const n = opens('normal', 'btn'), x = opens('expert', 'btn');
    let bad = 0; classes.forEach((h, k) => { const g = six(); while (g.toAct !== g.button) E.act(g, { type: 'fold' }); const i = g.toAct; g.players[i].hole = h.slice(); if (dec(g, i, 'expert', k + 1).action.type === 'allin' && E.handPct(h) > 0.12) bad++; });
    assert(n.weakJam >= 1 && x.weakJam === 0 && bad === 0, `破绽2：烂牌直接全下 一般 ${n.weakJam} 种、高手 ${x.weakJam} 种（高手全下里不是好牌的 ${bad} 种）`); }
  // 破绽 3：上头。上一手输了大底池：一般开局变宽，高手一模一样、理由里也没有「上头」；高手嘴上也不骂
  { const n0 = opens('normal', 'utg'), n1 = opens('normal', 'utg', TILT), x0 = opens('expert', 'utg'), x1 = opens('expert', 'utg', TILT);
    const g = six(); const i = g.toAct; g.memory = TILT(i); g.players[i].hole = ['7c', '2d']; const why = dec(g, i, 'expert').reason;
    const lines = new Set(T.STYLE.maniac.tiltLines); let cursed = 0;
    for (let k = 0; k < 200; k++) if (lines.has(T.style('maniac', 'expert', { kind: 'raise', tilt: true, me: 'grok', meme: 'free' }))) cursed++;
    assert(n1.n > n0.n && x1.n === x0.n && x1.jams === x0.jams && !why.includes('上头') && cursed === 0, `破绽3：输大底池后开局 一般 ${n0.n} → ${n1.n}、高手 ${x0.n} → ${x1.n}；高手骂人 ${cursed}`); }
  console.log('maniac expert > normal ok（3 个破绽高手都补上了）');
}
