/* ===== Texas Hold'em engine (pure, serializable state) ===== */
// 中英切换：浏览器里有 I18N（web/i18n.js）就按语言出文字；Node 测试里没有，就是中文
const T = (typeof I18N !== 'undefined' && I18N.T) || ((zh, ...a) => String(zh).replace(/\{(\d+)\}/g, (m, i) => (a[i] === undefined ? m : a[i])));
const EN = typeof I18N !== 'undefined' && I18N.en;
const SEP = EN ? ', ' : '、', COMMA = EN ? ', ' : '，', SEMI = EN ? '; ' : '；';
const RANKS = '23456789TJQKA';
const SUITS = 'shdc';
const SUIT_SYM = { s: '♠', h: '♥', d: '♦', c: '♣' };
const HAND_NAMES = [T('高牌'), T('一对'), T('两对'), T('三条'), T('顺子'), T('同花'), T('葫芦'), T('四条'), T('同花顺')];
const STREET_NAMES = { preflop: T('翻牌前'), flop: T('翻牌圈'), turn: T('转牌圈'), river: T('河牌圈'), showdown: T('摊牌'), done: T('本手结束') };
const SEATS = [
  { id: 'me', name: T('玩家'), kind: 'human' },
  { id: 'gpt', name: 'GPT', kind: 'relay' },
  { id: 'claude', name: 'Claude', kind: 'claude' },
  { id: 'gemini', name: 'Gemini', kind: 'relay' }
];

function rand(n) {
  const c = globalThis.crypto;
  if (c && c.getRandomValues) {
    const a = new Uint32Array(1);
    const lim = Math.floor(0x100000000 / n) * n;
    do { c.getRandomValues(a); } while (a[0] >= lim);
    return a[0] % n;
  }
  return Math.floor(Math.random() * n);
}
function newDeck() { const d = []; for (const r of RANKS) for (const s of SUITS) d.push(r + s); return d; }
function shuffle(d) { for (let i = d.length - 1; i > 0; i--) { const j = rand(i + 1); [d[i], d[j]] = [d[j], d[i]]; } return d; }
function cardText(c) { return (c[0] === 'T' ? '10' : c[0]) + SUIT_SYM[c[1]]; }

/* ---- hand evaluation ---- */
function eval5(cs) {
  const v = cs.map(c => RANKS.indexOf(c[0]) + 2).sort((a, b) => b - a);
  const flush = cs.every(c => c[1] === cs[0][1]);
  const cnt = {};
  v.forEach(x => { cnt[x] = (cnt[x] || 0) + 1; });
  const g = Object.entries(cnt).map(([r, c]) => [c, +r]).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  const u = [...new Set(v)];
  let sh = 0;
  if (u.length === 5) {
    if (u[0] - u[4] === 4) sh = u[0];
    else if (u.join() === '14,5,4,3,2') sh = 5;
  }
  if (sh && flush) return [8, sh];
  if (g[0][0] === 4) return [7, g[0][1], g[1][1]];
  if (g[0][0] === 3 && g[1][0] === 2) return [6, g[0][1], g[1][1]];
  if (flush) return [5, ...v];
  if (sh) return [4, sh];
  if (g[0][0] === 3) return [3, g[0][1], ...g.slice(1).map(x => x[1])];
  if (g[0][0] === 2 && g[1][0] === 2) return [2, g[0][1], g[1][1], g[2][1]];
  if (g[0][0] === 2) return [1, g[0][1], ...g.slice(1).map(x => x[1])];
  return [0, ...v];
}
function cmp(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] || 0) - (b[i] || 0);
    if (d) return d;
  }
  return 0;
}
function best7(cards) {
  let best = null, bestCards = null;
  const n = cards.length;
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++)
    for (let d = c + 1; d < n; d++) for (let e = d + 1; e < n; e++) {
      const five = [cards[a], cards[b], cards[c], cards[d], cards[e]];
      const s = eval5(five);
      if (!best || cmp(s, best) > 0) { best = s; bestCards = five; }
    }
  return { score: best, cards: bestCards, name: handName(best) };
}
function handName(s) { return s[0] === 8 && s[1] === 14 ? T('皇家同花顺') : HAND_NAMES[s[0]]; }

/* ---- game state ---- */
function newGame(opts) {
  const o = Object.assign({ stack: 2000, sb: 10, bb: 20 }, opts || {});
  if (o.seats && (o.seats.length < 2 || o.seats.length > 9)) throw new Error(T('座位数要在 2–9 之间'));
  return {
    opts: o,
    players: (o.seats || SEATS).map((s, i) => ({ ...s, idx: i, chips: o.stack, hole: [], folded: false, allIn: false, bet: 0, total: 0, acted: false, out: false, talk: '' })),
    button: null, handNo: 0, street: 'idle', board: [], deck: [],
    currentBet: 0, minRaise: o.bb, toAct: -1, log: [], result: null,
    history: [], over: false, winner: null, reasons: []
  };
}
const canAct = p => !p.out && !p.folded && !p.allIn;
const inHand = p => !p.out && !p.folded;
function nextLive(g, i) { const n = g.players.length; for (let k = 1; k <= n; k++) { const j = (i + k) % n; if (!g.players[j].out) return j; } return i; }
function potTotal(g) { return g.players.reduce((s, p) => s + p.total, 0); }
function put(p, amt) { amt = Math.max(0, Math.min(amt, p.chips)); p.chips -= amt; p.bet += amt; p.total += amt; if (p.chips === 0) p.allIn = true; return amt; }
function addLog(g, text, extra) { g.log.push(Object.assign({ street: g.street, text }, extra || {})); }

function startHand(g) {
  if (g.over) return g;
  const live = g.players.filter(p => !p.out);
  // 这手开始前谁已经出局：盲注把剩下的人都逼成全下时，这手牌在发牌时就打完了，出局记录要靠它
  g.outAtStart = g.players.filter(p => p.out).map(p => p.idx);
  g.handNo++; g.board = []; g.result = null; g.log = []; g.deck = shuffle(newDeck());
  g.players.forEach(p => { p.hole = []; p.folded = p.out; p.allIn = false; p.bet = 0; p.total = 0; p.acted = false; p.capped = false; p.talk = ''; });
  g.button = g.button === null ? live[rand(live.length)].idx : nextLive(g, g.button);
  if (g.players[g.button].out) g.button = nextLive(g, g.button);
  const hu = live.length === 2;
  const sbI = hu ? g.button : nextLive(g, g.button);
  const bbI = nextLive(g, sbI);
  g.sbI = sbI; g.bbI = bbI;
  for (let r = 0; r < 2; r++) { let i = g.button; for (let k = 0; k < live.length; k++) { i = nextLive(g, i); g.players[i].hole.push(g.deck.pop()); } }
  g.street = 'preflop';
  const s = put(g.players[sbI], g.opts.sb); addLog(g, T('{0} 小盲 {1}{2}', g.players[sbI].name, s, g.players[sbI].allIn ? T('（全下）') : ''));
  const b = put(g.players[bbI], g.opts.bb); addLog(g, T('{0} 大盲 {1}{2}', g.players[bbI].name, b, g.players[bbI].allIn ? T('（全下）') : ''));
  g.currentBet = g.opts.bb; g.minRaise = g.opts.bb;
  const first = hu ? sbI : nextLive(g, bbI);
  g.toAct = -1;
  if (roundComplete(g)) { nextStreet(g); return g; }
  g.toAct = canAct(g.players[first]) && needsAct(g, g.players[first]) ? first : nextActor(g, first);
  return g;
}
function needsAct(g, p) { return canAct(p) && (!p.acted || p.bet < g.currentBet); }
function nextActor(g, i) { const n = g.players.length; for (let k = 1; k <= n; k++) { const j = (i + k) % n; if (needsAct(g, g.players[j])) return j; } return -1; }
function roundComplete(g) {
  const ih = g.players.filter(inHand);
  if (ih.length <= 1) return true;
  const actors = ih.filter(p => !p.allIn);
  if (actors.length === 0) return true;
  if (actors.length === 1 && actors[0].bet >= g.currentBet) return true;
  return actors.every(p => p.acted && p.bet === g.currentBet);
}
function legal(g) {
  const p = g.players[g.toAct];
  const toCall = Math.max(0, g.currentBet - p.bet);
  const callAmt = Math.min(toCall, p.chips);
  const maxTo = p.bet + p.chips;
  const opp = g.players.filter(q => q !== p && canAct(q));
  const rawMin = g.currentBet === 0 ? g.opts.bb : g.currentBet + g.minRaise;
  // capped：自己已经行动过，后面有人全下但不够一次完整加注 → 按规则这轮只能跟注或弃牌，不能再加注
  const canRaise = maxTo > g.currentBet && opp.length > 0 && !p.capped;
  return { toCall, callAmt, canCheck: toCall === 0, canRaise, capped: !!p.capped && maxTo > g.currentBet && opp.length > 0, minTo: Math.min(rawMin, maxTo), maxTo, isBet: g.currentBet === 0, pot: potTotal(g), chips: p.chips };
}
function act(g, a, meta) {
  const p = g.players[g.toAct];
  const L = legal(g);
  let type = a.type;
  if (type === 'check' && !L.canCheck) throw new Error(T('现在不能过牌，需要跟注 {0}', L.callAmt));
  if (type === 'call' && L.toCall === 0) type = 'check';
  if (type === 'raise' && !L.canRaise) type = L.canCheck ? 'check' : 'call';
  if (type === 'allin') {
    if (L.canRaise) { type = 'raise'; a = { amount: L.maxTo }; }
    else type = L.canCheck ? 'check' : 'call';
  }
  const talk = meta && meta.talk ? meta.talk : '';
  if (talk) p.talk = talk;
  let text, amt = 0, k = type;
  if (type === 'fold') { p.folded = true; text = T('{0} 弃牌', p.name); }
  else if (type === 'check') { text = T('{0} 过牌', p.name); }
  else if (type === 'call') { amt = put(p, L.callAmt); text = T('{0} 跟注 {1}{2}', p.name, amt, p.allIn ? T('（全下）') : ''); }
  else if (type === 'raise') {
    let to = Math.round(Number(a.amount) || 0);
    to = Math.min(Math.max(to, L.minTo), L.maxTo);
    const before = g.currentBet;
    put(p, to - p.bet);
    const size = to - before, full = size >= g.minRaise;
    if (full) g.minRaise = size;
    g.currentBet = Math.max(g.currentBet, to);
    // 完整加注：所有人都能再加注；全下不够一次完整加注：已经行动过的人只能跟或弃
    g.players.forEach(q => { if (q !== p && canAct(q)) { if (full) q.capped = false; else if (q.acted) q.capped = true; q.acted = false; } });
    amt = to; k = before === 0 ? 'bet' : 'raise';
    text = before === 0 ? T('{0} 下注 {1}{2}', p.name, to, p.allIn ? T('（全下）') : '') : T('{0} 加注到 {1}{2}', p.name, to, p.allIn ? T('（全下）') : '');
  } else throw new Error(T('未知动作'));
  p.acted = true; p.capped = false;
  addLog(g, text, { who: p.idx, talk, act: k, amt, allIn: p.allIn }); // act / amt / allIn：给电脑对手读（不用解析文字，中英文都一样）
  progress(g);
  return g;
}
function progress(g) {
  const ih = g.players.filter(inHand);
  if (ih.length === 1) return winByFold(g, ih[0]);
  if (roundComplete(g)) return nextStreet(g);
  g.toAct = nextActor(g, g.toAct);
}
function nextStreet(g) {
  g.players.forEach(p => { p.bet = 0; p.acted = false; p.capped = false; });
  g.currentBet = 0; g.minRaise = g.opts.bb;
  if (g.street === 'river') return showdown(g);
  g.deck.pop();
  if (g.street === 'preflop') { g.board.push(g.deck.pop(), g.deck.pop(), g.deck.pop()); g.street = 'flop'; }
  else if (g.street === 'flop') { g.board.push(g.deck.pop()); g.street = 'turn'; }
  else if (g.street === 'turn') { g.board.push(g.deck.pop()); g.street = 'river'; }
  addLog(g, `— ${STREET_NAMES[g.street]}${EN ? ': ' : '：'}${g.board.map(cardText).join(' ')} —`, { header: true });
  if (g.players.filter(canAct).length <= 1) return nextStreet(g);
  g.toAct = -1;
  const first = nextActor(g, g.button);
  g.toAct = first;
}
function buildPots(players) {
  const levels = [...new Set(players.filter(p => p.total > 0).map(p => p.total))].sort((a, b) => a - b);
  const pots = [];
  let prev = 0;
  for (const L of levels) {
    const amount = players.reduce((s, p) => s + Math.max(0, Math.min(p.total, L) - prev), 0);
    let elig = players.filter(p => inHand(p) && p.total >= L).map(p => p.idx);
    if (!elig.length) elig = players.filter(inHand).map(p => p.idx);
    const last = pots[pots.length - 1];
    if (amount > 0) {
      if (last && last.eligible.join() === elig.join()) last.amount += amount;
      else pots.push({ amount, eligible: elig });
    }
    prev = L;
  }
  return pots;
}
function showdown(g) {
  g.street = 'showdown';
  const ih = g.players.filter(inHand);
  const evals = {};
  ih.forEach(p => { evals[p.idx] = best7(p.hole.concat(g.board)); });
  const pots = buildPots(g.players);
  const won = {};
  const out = pots.map((pot, k) => {
    let best = null, winners = [];
    pot.eligible.forEach(i => {
      const s = evals[i].score;
      const c = best ? cmp(s, best) : 1;
      if (c > 0) { best = s; winners = [i]; } else if (c === 0) winners.push(i);
    });
    const share = Math.floor(pot.amount / winners.length);
    let rem = pot.amount - share * winners.length;
    const order = [];
    let i = g.button;
    for (let n = 0; n < g.players.length; n++) { i = (i + 1) % g.players.length; if (winners.includes(i)) order.push(i); }
    order.forEach(w => { const amt = share + (rem > 0 ? 1 : 0); if (rem > 0) rem--; g.players[w].chips += amt; won[w] = (won[w] || 0) + amt; });
    return { amount: pot.amount, winners, returned: pot.eligible.length === 1, hand: handName(best), main: k === 0 };
  });
  g.result = { type: 'showdown', pots: out, evals: Object.fromEntries(Object.entries(evals).map(([k, v]) => [k, { name: v.name, cards: v.cards }])), won, shown: ih.map(p => p.idx) };
  const parts = Object.entries(won).map(([i, a]) => `${g.players[i].name} +${a}`);
  finishHand(g, T('第{0}手摊牌：{1}', g.handNo, out.filter(o => !o.returned).map(o => T('{0} 以{1}赢得 {2}', o.winners.map(w => g.players[w].name).join(SEP), o.hand, o.amount)).join(SEMI) + (parts.length ? (EN ? ` (${parts.join(COMMA)})` : `（${parts.join(COMMA)}）`) : '')));
}
function winByFold(g, w) {
  const amt = potTotal(g);
  w.chips += amt;
  g.result = { type: 'fold', winner: w.idx, amount: amt, won: { [w.idx]: amt } };
  finishHand(g, T('第{0}手：其他人都弃牌，{1} 拿下 {2}', g.handNo, w.name, amt));
}
function finishHand(g, summary) {
  g.street = 'done'; g.toAct = -1;
  g.players.forEach(p => { p.bet = 0; });
  g.lastSummary = summary;
  g.history.unshift(summary);
  if (g.history.length > 30) g.history.length = 30;
  g.players.forEach(p => { if (!p.out && p.chips === 0) { p.out = true; g.history.unshift(T('{0} 筹码输光，出局', p.name)); } });
  const live = g.players.filter(p => !p.out);
  if (live.length === 1) { g.over = true; g.winner = live[0].idx; }
}

/* ---- prompts & parsing for AI seats ---- */
function b64(s) { return typeof btoa === 'function' ? btoa(s) : Buffer.from(s).toString('base64'); }
function promptFor(g, i, o) {
  o = o || {};
  const p = g.players[i];
  const L = legal(g);
  const others = g.players.filter(q => q.idx !== i).map(q => q.kind === 'human' ? T('{0}（人类）', q.name) : q.kind === 'bot' ? T('{0}（电脑程序）', q.name) : q.name).join(SEP);
  const n = g.players.length;
  const seatLines = [];
  for (let k = 1; k <= n; k++) {
    const q = g.players[(g.button + k) % n];
    let st = q.out ? T('已出局') : q.folded ? T('已弃牌') : q.allIn ? T('已全下') : T('在局中');
    const tag = [q.idx === g.button ? T('庄家D') : '', q.idx === g.sbI ? T('小盲') : '', q.idx === g.bbI ? T('大盲') : ''].filter(Boolean).join('/');
    seatLines.push(T('- {0}{1}{2}：剩余筹码 {3}，本轮已下 {4}，本手共投入 {5}，{6}', q.name, q.idx === i ? T('（你）') : '', tag ? (EN ? ` [${tag}]` : '［' + tag + '］') : '', q.chips, q.bet, q.total, st));
  }
  const hist = g.log.map(e => e.header ? e.text : '  ' + e.text + (e.talk ? T('（说：「{0}」）', e.talk) : '')).join('\n');
  const hole = p.hole.join(' ');
  const opts = [];
  if (L.canCheck) opts.push(T('过牌')); else { opts.push(T('弃牌')); opts.push(T('跟注（{0}{1}）', L.callAmt, L.callAmt >= L.chips ? T('，会全下') : '')); }
  if (L.canRaise) opts.push(T('{0} X（X = 你本轮总共下到的金额，范围 {1}–{2}；{3} 即全下）', L.isBet ? T('下注') : T('加注到'), L.minTo, L.maxTo, L.maxTo));
  if (L.canRaise) opts.push(T('全下'));
  const lines = [
    T('【德州扑克 · 第{0}手 · 轮到你（{1}）行动】', g.handNo, p.name),
    T('你是「{0}」，正在和 {1} 打一桌 {2} 人无限注德州扑克，起始筹码各 {3}。我是荷官程序，只负责转述。认真打，目标是赢走所有人的筹码。', p.name, others, n, g.opts.stack),
    o.style ? T('你的打牌风格设定：{0}', o.style) : null,
    o.lore ? o.lore : null,
    o.tour ? o.tour : null,
    '',
    o.encode
      ? T('你的底牌（Base64 编码，防止人类玩家偷看；请自己解码，解码后形如 "As Kd"）：{0}', b64(hole))
      : T('你的底牌：{0}（{1}）', hole, p.hole.map(cardText).join(' ')),
    T('牌面写法：A K Q J T(=10) 9…2；s=♠黑桃 h=♥红心 d=♦方块 c=♣梅花'),
    T('公共牌：{0}', g.board.length ? g.board.map(cardText).join(' ') : T('还没发')),
    T('当前阶段：{0}　盲注：{1}/{2}　底池：{3}', STREET_NAMES[g.street], g.opts.sb, g.opts.bb, L.pot),
    '',
    T('座位（按行动顺序）：'),
    ...seatLines,
    '',
    T('本手动作记录：'),
    hist || T('  （暂无）'),
    o.chat && o.chat.length ? T('\n最近的牌桌闲聊（可以参考，也可以无视）：\n') + o.chat.map(l => '  ' + l).join('\n') : null,
    o.memory ? '\n' + o.memory : null,
    g.lastSummary && g.handNo > 1 ? T('\n上一手：{0}', g.lastSummary) : null,
    '',
    T('你现在{0}，剩余筹码 {1}。可选动作：{2}{3}', L.canCheck ? T('不需要跟注') : T('需要跟注 {0}', L.callAmt), L.chips, opts.join(' / '), L.capped ? T('（有人全下但不够一次完整加注，你这轮已经行动过，按规则只能跟注或弃牌）') : ''),
    '',
    T('请严格按下面格式回复，每项一行，台词里不要透露你的底牌：'),
    T('动作：<{0}{1}>', L.canCheck ? T('过牌') : T('弃牌|跟注'), L.canRaise ? (L.isBet ? T('|下注 X') : T('|加注到 X')) + T('|全下') : ''),
    T('台词：<一句对牌桌上其他人说的话，像真人随口说的口语短句，可以嘴炮、诈唬、套话{0}{1}；真在生气或得意时，可以在最前面加【生气】或【得意】，表情和语气会跟着变>', o.lore ? T('；梗偶尔玩一下就好（看上面关于玩梗的提示），多数时候正常说话') : '', o.memory ? T('；跟谁有旧账可以翻出来说，但别每次都提') : ''),
    o.reason ? T('理由：<一句话说明你为什么这么打（本手结束后才公开）>') : null,
    o.stickers && o.stickers.length ? T('表情：<可选，发一个表情包：{0}；只在真的很合适时发，大多数时候写 无>', o.stickers.join('|')) : null
  ];
  const kept = lines.filter(l => l !== null);
  return kept.filter((l, k) => !(l === '' && kept[k - 1] === '')).join('\n').trim();
}
function parseReply(text, L) {
  const raw = String(text || '');
  const m = raw.match(/(?:动作|\baction)\s*[:：]\s*([^\n]+)/i);
  const line = (m ? m[1] : raw).replace(/\*/g, '');
  const talk = ((raw.match(/(?:台词|\btalk|\bline)\s*[:：]\s*([^\n]+)/i) || [])[1] || '').replace(/\*/g, '').trim();
  const reason = ((raw.match(/(?:理由|\breason)\s*[:：]\s*([^\n]+)/i) || [])[1] || '').replace(/\*/g, '').trim();
  const sticker = ((raw.match(/(?:表情|\bsticker)\s*[:：]\s*([^\n]+)/i) || [])[1] || '').replace(/[*<>]/g, '').trim();
  const t = line.toLowerCase();
  const num = (() => { const x = line.replace(/,/g, '').match(/\d+(?:\.\d+)?/); return x ? Math.round(+x[0]) : null; })();
  let action = null, note = '';
  if (/全下|梭哈|all[\s-]?in|shove/.test(t)) action = { type: 'allin' };
  else if (/弃牌|fold|盖牌/.test(t)) action = { type: 'fold' };
  else if (/加注|raise|下注|\bbet\b|加到|再加/.test(t)) action = { type: 'raise', amount: num != null ? num : L.minTo };
  else if (/跟注|call|跟/.test(t)) action = { type: 'call' };
  else if (/过牌|check|让牌|看牌/.test(t)) action = { type: 'check' };
  if (!action) return { ok: false, talk, reason, sticker, note: T('没认出动作，请手动点选') };
  if (action.type === 'check' && !L.canCheck) return { ok: false, talk, reason, sticker, action, note: T('它说过牌，但现在需要跟注 {0}，请手动选择', L.callAmt) };
  if (action.type === 'call' && L.canCheck) { action = { type: 'check' }; note = T('无需跟注，按过牌处理'); }
  if (action.type === 'raise') {
    if (!L.canRaise) { action = { type: L.canCheck ? 'check' : 'call' }; note = T('现在不能加注，按{0}处理', L.canCheck ? T('过牌') : T('跟注')); }
    else {
      if (action.amount < L.minTo) { note = T('金额低于最小 {0}，已调整', L.minTo); action.amount = L.minTo; }
      if (action.amount >= L.maxTo) { action = { type: 'allin' }; note = T('金额达到全部筹码，按全下处理'); }
    }
  }
  return { ok: true, action, talk, reason, sticker, note };
}
/* ---- built-in computer player（API 出错时接手的「电脑托管」） ---- */
// 蒙特卡洛估算胜率：把没见过的牌随机发给 nOpp 个对手，补齐公共牌，数一数赢了几次（平分算一部分）
function equity(hole, board, nOpp, trials, random) {
  const rnd = random || Math.random;
  const known = new Set(hole.concat(board));
  const deck = newDeck().filter(c => !known.has(c));
  const need = 2 * nOpp + 5 - board.length;
  let score = 0;
  for (let t = 0; t < trials; t++) {
    for (let k = 0; k < need; k++) { const j = k + Math.floor(rnd() * (deck.length - k)); const x = deck[k]; deck[k] = deck[j]; deck[j] = x; }
    const full = board.concat(deck.slice(2 * nOpp, need));
    const mine = best7(hole.concat(full)).score;
    let lost = false, ties = 0;
    for (let o = 0; o < nOpp && !lost; o++) {
      const c = cmp(mine, best7([deck[2 * o], deck[2 * o + 1]].concat(full)).score);
      if (c < 0) lost = true; else if (c === 0) ties++;
    }
    if (!lost) score += 1 / (ties + 1);
  }
  return score / trials;
}
// 按对手人数（1–5）划的线：胜率超过 STRONG 算大牌，超过 GOOD 算好牌
const BOT_STRONG = [0.80, 0.62, 0.50, 0.42, 0.37], BOT_GOOD = [0.62, 0.45, 0.35, 0.29, 0.25];
// o.aggr：打法松紧，1 = 标准；大于 1 更爱加注、诈唬、跟注（最多 1.6），小于 1 更紧（最少 0.6）
function botDecide(g, i, o) {
  o = o || {};
  if (o.style && STYLES[o.style]) return styleDecide(g, i, o); // 有性格的电脑对手（稳健型等）走新的打法
  const p = g.players[i], L = legal(g), rnd = o.random || Math.random;
  const aggr = Math.min(1.6, Math.max(0.6, +o.aggr || 1));
  const nOpp = Math.max(1, Math.min(5, g.players.filter(q => q.idx !== i && inHand(q)).length));
  const eq = o.eq != null ? o.eq : equity(p.hole, g.board, nOpp, o.trials || (g.board.length ? 400 : 260), rnd);
  const strong = BOT_STRONG[nOpp - 1], good = BOT_GOOD[nOpp - 1] * (1 + 0.15 * (1 - aggr));
  const pre = g.street === 'preflop', facing = L.callAmt > 0;
  const odds = facing ? L.callAmt / (L.pot + L.callAmt) : 0;
  const eqAdj = facing ? eq * 0.85 : eq; // 有人下注时，对手的牌通常比随机牌好
  const unit = g.opts.sb >= 5 ? g.opts.sb : 1;
  const sizeTo = f => {
    const base = L.isBet ? L.pot * f : g.currentBet + (L.pot + L.toCall) * f;
    return Math.min(L.maxTo, Math.max(L.minTo, Math.round(base / unit) * unit));
  };
  const raise = (f, why) => {
    const amt = sizeTo(f);
    return amt >= L.maxTo * 0.9 ? { a: { type: 'allin' }, why: why + T('，直接全下') } : { a: { type: 'raise', amount: amt }, why };
  };
  let d;
  if (L.canRaise && eq >= strong) d = !pre && L.canCheck && rnd() < 0.15 ? { a: { type: 'check' }, why: T('牌很大，先慢打') } : raise((0.65 + rnd() * 0.35) * (aggr > 1.2 ? 1.25 : 1), T('牌很强，加注'));
  else if (L.canRaise && eq >= good && rnd() < Math.min(0.9, (facing ? 0.3 : 0.55) * aggr) && L.callAmt <= L.chips * 0.3) d = raise(0.5 * (aggr > 1.2 ? 1.3 : 1), T('牌不错，加注'));
  else if (!facing) d = L.canRaise && nOpp <= (aggr >= 1.3 ? 3 : 2) && !pre && rnd() < 0.12 * aggr ? raise(0.5, T('诈唬一下')) : { a: { type: 'check' }, why: T('过牌看看') };
  else {
    const allInCall = L.callAmt >= L.chips;
    const cheap = pre && L.callAmt <= g.opts.bb && eq >= good * 0.75;
    const playable = pre && eq >= good * 0.9 && L.callAmt <= L.chips * 0.15;
    if (eqAdj >= odds + (allInCall ? 0.04 : 0.02) - 0.03 * (aggr - 1) || cheap || playable) d = { a: { type: 'call' }, why: T('赔率合适，跟注') };
    else d = { a: { type: 'fold' }, why: T('不划算，弃牌') };
  }
  return { action: d.a, eq, reason: T('（电脑托管）估算胜率约 {0}%{1}，{2}', Math.round(eq * 100), facing ? T('，跟注要占底池 {0}%', Math.round(odds * 100)) : '', d.why) };
}

/* ---- 电脑对手的性格（打法）：稳健型……；难度分 一般 / 高手 ----
   只用自己的底牌和大家都看得到的东西（动作记录、公共牌、筹码），绝不看别人的底牌。
   每种性格是一组参数，共用下面这一套出牌逻辑。 */
const LEVELS = { normal: T('一般'), expert: T('高手') };
const STYLES = {
  solid: {
    label: T('稳健型'), tip: T('有好牌才玩，不乱来，比较难对付'),
    // 一般难度的破绽（写给教练和说明书）：翻牌常持续下注、转牌没中就放弃；河牌几乎不诈唬；面对大注时中等牌容易弃；不会针对你调整
    weak: [T('翻牌常下注，转牌过牌多半是没中'), T('河牌下大注多半真有牌'), T('中等牌被下大注容易弃')],
    strongPts: [T('转牌、河牌都会继续施压，也会诈唬'), T('有没有牌都下一样大'), T('会过牌加注'), T('看你的打法调整：你爱诈唬她就多抓，你爱跟注她就不诈唬你')],
    normal: {
      open: [0.15, 0.30, 0.33, 0.22, 0.15, 0.12, 0.10], // 下标 = 后面还有几个人没说话：0 大盲（有人溜进来时加注）、1 小盲、2 庄位、3 庄位上家、4、5、6+ 前位
      openHU: 0.55, iso: 0.7,                             // 单挑时庄位开局范围；前面有人溜进来时范围打几折
      threeBet: 'AA KK QQ JJ AKs AKo', threeBetHU: 0.09,  // 再加注：JJ 以上和 AK；单挑时前 9%
      call: { ip: 0.09, oop: 0.06, bb: 0.16, hu: 0.45 },  // 跟注别人加注的范围（大盲已经下了钱，可以宽一点）
      fourBet: 'AA KK QQ AKs AKo', fiveBet: 'AA KK',      // 被再加注：QQ 以上和 AK 继续加；再被加就只剩 AA、KK
      callThree: 'JJ TT AQs', coldCall3: 'QQ AKs',        // 自己加注后被再加注时跟；别人互相加注时冷跟
      value: [0.58, 0.45, 0.36, 0.30, 0.26],              // 按对手人数：胜率超过多少就下注拿价值
      strong: [0.75, 0.62, 0.52, 0.45, 0.40],             // 超过多少算大牌，可以加注
      cbet: [0.7, 0.4], semi: 0.4, riverBluff: 0.04, slow: 0.15, overfold: 0.05
    },
    // 高手：补上一般难度的破绽，再加上读人。read = 看对手的公开数据调整；size = 每条街不管有没有牌都下一样大（不露马脚）
    expert: {
      open: [0.15, 0.34, 0.40, 0.26, 0.18, 0.14, 0.11], openHU: 0.65, iso: 0.75,
      threeBet: 'AA KK QQ JJ TT AKs AKo AQs', threeBetHU: 0.12,
      bluff3: 'A5s A4s A3s A2s KTs QTs JTs T9s', bluff3Freq: 0.35, // 偶尔拿同花小 A、同花连张再加注施压
      call: { ip: 0.12, oop: 0.07, bb: 0.22, hu: 0.55 },
      fourBet: 'AA KK QQ AKs AKo', bluff4: 'A5s A4s', bluff4Freq: 0.25, fiveBet: 'AA KK',
      callThree: 'JJ TT 99 AQs AJs KQs AQo', coldCall3: 'QQ JJ AKs AKo',
      value: [0.55, 0.43, 0.35, 0.29, 0.25], strong: [0.72, 0.60, 0.50, 0.44, 0.39],
      cbet: [0.65, 0.35], barrel: 0.5, semi: 0.55, riverBluff: 0.3, slow: 0.12, overfold: 0,
      size: { flop: 0.55, turn: 0.7, river: 0.75 }, read: true
    }
  },
  // 高手型：主动、玩得宽、会看人，专挑你的弱点打
  shark: {
    label: T('高手型'), tip: T('会观察你的打法，专挑你的弱点打，最难对付'),
    weak: [T('看人下结论太快：你故意弃几次牌，她就以为你胆小、拼命诈唬你'), T('你被抓过一次诈唬，她就老觉得你在骗，会一路跟到底'), T('她越嚣张、话越多，越可能是空的；真有大牌反而安静')],
    strongPts: [T('看人更稳：要看够几手才下结论，故意演几次骗不到她'), T('抓到你诈唬不止一次，才会一路跟你'), T('有牌没牌说话都一样，不露马脚')],
    normal: {
      open: [0.15, 0.38, 0.45, 0.30, 0.20, 0.16, 0.13], openHU: 0.7, iso: 0.8,
      threeBet: 'AA KK QQ JJ TT AKs AKo AQs AJs KQs', threeBetHU: 0.15,
      bluff3: 'A5s A4s A3s A2s K9s QTs JTs T9s 98s 87s', bluff3Freq: 0.4,
      call: { ip: 0.14, oop: 0.07, bb: 0.25, hu: 0.6 },
      fourBet: 'AA KK QQ AKs AKo', bluff4: 'A5s A4s', bluff4Freq: 0.2, fiveBet: 'AA KK',
      callThree: 'JJ TT 99 88 AQs AJs KQs AQo', coldCall3: 'QQ JJ TT AKs AKo AQs',
      value: [0.55, 0.43, 0.35, 0.29, 0.25], strong: [0.72, 0.60, 0.50, 0.44, 0.39],
      cbet: [0.75, 0.45], barrel: 0.55, semi: 0.6, riverBluff: 0.35, slow: 0.15, overfold: 0,
      size: { flop: 0.6, turn: 0.75, river: 0.8 }, read: true,
      // 一般难度的破绽：看人下结论太快（几手就当真）——readW / readWf 越小越快，bluffW = 被抓一次诈唬算多「爱诈唬」，readMin = 几手后就开口说你
      readW: 4, readWf: 3, bluffW: 0.4, readMin: 4
    }
  }
};
// 激进型：玩得多、下注凶，一直给你压力，不怎么看人
STYLES.lag = {
  label: T('激进型'), tip: T('玩得多、下注凶，一直给你压力'),
  weak: [T('不看人：你爱跟注她也照样诈唬，中等牌就跟她'), T('被反加就怂：她下注后你再加注，多半弃牌'), T('有牌一定下注、从不慢打：她一过牌就是没牌，你下注就能偷')],
  strongPts: [T('会看人：对爱跟注的人不诈唬，对爱弃牌的人多施压，诈唬前先算划不划算'), T('被反加不怂：按胜率决定跟不跟'), T('有大牌偶尔先过牌、等你下注再加注，她过牌不一定是没牌')],
  normal: {
    open: [0.2, 0.55, 0.6, 0.42, 0.32, 0.25, 0.2], openHU: 0.8, iso: 1,
    threeBet: 'AA KK QQ JJ TT 99 AKs AKo AQs AQo AJs KQs', threeBetHU: 0.2,
    bluff3: 'A5s A4s A3s A2s K9s Q9s J9s T9s 98s 87s 76s 65s KTs QTs JTs ATo KJo', bluff3Freq: 0.7,
    call: { ip: 0.2, oop: 0.1, bb: 0.35, hu: 0.65 },
    fourBet: 'AA KK QQ AKs AKo', bluff4: 'A5s A4s', bluff4Freq: 0.15, fiveBet: 'AA KK',
    callThree: 'JJ TT AQs', coldCall3: 'QQ JJ AKs AKo', // 开得宽、被再加注却只跟很少的牌（也是破绽）
    value: [0.52, 0.40, 0.33, 0.27, 0.23], strong: [0.72, 0.60, 0.50, 0.44, 0.39],
    cbet: [0.9, 0.6], barrel: 0.7, semi: 0.8, riverBluff: 0.45, slow: 0, overfold: 0,
    size: { flop: 0.66, turn: 0.8, river: 1 },
    foldToRaise: 0.12 // 一般难度的破绽：自己下注后被加注，牌不够大就跑（跟注要多 12% 胜率）
  }
};
// 胆小型：玩得很少、只玩大牌，被下注就心虚，一出手就是真有好牌
STYLES.timid = {
  label: T('胆小型'), tip: T('只玩大牌，被下注就心虚，一出手多半是真有好牌'),
  weak: [T('盲注好偷：她在大盲、小盲时你加注，她几乎都弃'), T('一被下注就跑：翻牌后你下注，她没有很强的牌就弃'), T('出手就是真货：她几乎不诈唬，一下注就是有大牌，嘴上还会说出来')],
  strongPts: [T('盲注不好偷：你从后位加注偷盲，她会按你可能的牌放宽防守'), T('被下注不心虚：按胜率决定跟不跟'), T('偶尔也诈唬（算下来划算才诈），下注大小有牌没牌一样，嘴上不露馅')],
  normal: {
    open: [0.08, 0.15, 0.18, 0.12, 0.09, 0.07, 0.06], openHU: 0.35, iso: 0.6, sbLimp: 0.1,
    threeBet: 'AA KK QQ AKs', threeBetHU: 0.05,
    call: { ip: 0.05, oop: 0.03, bb: 0.06, hu: 0.25 },    // 破绽：大盲几乎不防守
    fourBet: 'AA KK', fiveBet: 'AA KK', callThree: 'QQ AKs AKo', coldCall3: 'KK QQ',
    value: [0.68, 0.55, 0.45, 0.38, 0.33], strong: [0.80, 0.68, 0.58, 0.50, 0.45],
    cbet: [0.25, 0.1], semi: 0.1, riverBluff: 0, slow: 0.1,
    overfold: 0.12, fear: 0.06                            // 破绽：被下注就多要胜率才敢跟，下大注更怕
  }
};
// 爱跟型：玩得多、很少加注，有一点牌就一路跟，很少主动下注，从不诈唬
STYLES.station = {
  label: T('爱跟型'), tip: T('什么牌都想看看，有一点牌就一路跟，很少主动下注'),
  weak: [T('什么都跟：小对子、听牌都跟到底，别诈唬她，有好牌就一直下注'), T('很少主动出手：她一下注、一加注就是大牌，中等牌就弃'), T('中等牌只会过牌：不会下注保护，你有听牌常能免费看下一张')],
  strongPts: [T('跟不跟看胜率：对爱诈唬的人跟到底，对很少下注的人一下注就弃'), T('出手不全是大牌：偶尔拿听牌加注、河牌诈唬（算下来划算才诈），嘴上不露馅'), T('中等牌也会下注保护，不让你免费看牌')],
  normal: {
    open: [0.1, 0.06, 0.08, 0.06, 0.05, 0.04, 0.04], openHU: 0.15, iso: 1, // 只有大牌才主动加注
    limp: 0.55, sbLimp: 0.7,                                          // 前 55% 的牌便宜溜进去看看
    threeBet: 'AA KK', threeBetHU: 0.03,
    call: { ip: 0.4, oop: 0.3, bb: 0.55, hu: 0.7 },                    // 别人加注也跟得很宽
    fourBet: 'AA KK', fiveBet: 'AA', callThree: 'QQ JJ TT 99 AKs AKo AQs AQo KQs', coldCall3: 'QQ JJ TT AKs AKo AQs',
    value: [0.8, 0.66, 0.55, 0.47, 0.42], strong: [0.88, 0.78, 0.68, 0.6, 0.54], // 很大的牌才下注 / 加注（中对子单挑胜率也有 70%，她照样只过牌）
    cbet: [0.2, 0.1], semi: 0, semiRaise: 0, riverBluff: 0, slow: 0.3, overfold: 0,
    stick: 0.1                                                         // 破绽：跟注时胜率差 10% 也跟（什么都想看看）
  }
};
// 疯子型：全桌最疯，动不动加注、超池下注、翻牌前直接全下；一输大底池就上头
STYLES.maniac = {
  label: T('疯子型'), tip: T('动不动加注、超池下注、直接全下，一输大底池就上头'),
  weak: [T('乱诈唬、不看人：什么牌都敢下大注，拿顶对以上就跟她'), T('动不动全下：翻牌前常拿烂牌直接全下，拿大对子、AK 就跟'), T('一输大底池就上头：接下来几手更疯，嘴上还会骂，看到她生气就拿好牌等她')],
  strongPts: [T('会看人：只在算下来划算时诈唬，对爱跟注的人不诈唬'), T('不乱全下：翻牌前直接全下都是好牌'), T('不上头：输了大底池照常打')],
  normal: {
    open: [0.35, 0.75, 0.8, 0.6, 0.5, 0.42, 0.35], openHU: 0.9, iso: 1,
    threeBet: 'AA KK QQ JJ TT 99 88 AKs AKo AQs AQo AJs AJo KQs KQo', threeBetHU: 0.35,
    bluff3: 'A9s A8s A7s A6s A5s A4s A3s A2s K9s K8s Q9s J9s T9s 98s 87s 76s 65s 54s KTs QTs JTs ATo KJo QJo', bluff3Freq: 0.85,
    call: { ip: 0.3, oop: 0.15, bb: 0.45, hu: 0.75 },
    fourBet: 'AA KK QQ JJ AKs AKo AQs', bluff4: 'A5s A4s A3s KQs KJs', bluff4Freq: 0.5, fiveBet: 'AA KK QQ AKs',
    callThree: 'TT 99 88 AJs KQs AQo', coldCall3: 'QQ JJ TT AKs AKo AQs',
    value: [0.5, 0.38, 0.31, 0.26, 0.22], strong: [0.7, 0.58, 0.49, 0.43, 0.38],
    cbet: [1, 0.8], barrel: 0.85, semi: 0.9, riverBluff: 0.6, slow: 0, overfold: 0, stick: 0.04,
    size: { flop: 0.9, turn: 1.1, river: 1.3 },  // 超池下注，有牌没牌都这么大
    jam: 0.15,                                   // 破绽：翻牌前加注时 15% 直接全下（不管牌）
    tilt: { hands: 3, mul: 1.6 }                 // 破绽：3 手内输过大底池 / 被反超 / 被抓诈唬，就上头：开局更宽、诈唬和全下更多
  }
};
// 疯子型 · 高手难度：还是最疯、玩得最宽，只把三个破绽补上——会看人（read，诈唬要过 pays）、不乱全下（jamTop：只拿前 12% 的牌直接全下）、不上头（没有 tilt）。
// 下注从超池改成接近满池：超池诈唬要对手弃一半以上才划算，对陌生人（默认弃 45%）会一次都不诈唬
STYLES.maniac.expert = Object.assign({}, STYLES.maniac.normal, { read: true, stick: 0, jam: 0.08, jamTop: 0.12, tilt: null, size: { flop: 0.8, turn: 0.85, river: 0.8 } });
// 爱跟型 · 高手难度：还是爱跟、爱溜进去看牌（翻前不变），只把三个破绽补上——跟注看胜率和读人（stick 0 + read）、出手不全是大牌（听牌加注、河牌诈唬）、中等牌也下注
STYLES.station.expert = Object.assign({}, STYLES.station.normal, { read: true, stick: 0, value: [0.6, 0.48, 0.4, 0.33, 0.28], strong: [0.78, 0.66, 0.56, 0.48, 0.42], semi: 0.3, riverBluff: 0.15, cbet: [0.4, 0.2], size: { flop: 0.6, turn: 0.7, river: 0.75 } });
// 胆小型 · 高手难度：还是只玩大牌（开局范围不变），只把三个破绽补上——会防守盲注（read + 大盲范围放宽）、被下注不心虚（fear / overfold 0）、偶尔诈唬、下注一样大
STYLES.timid.expert = Object.assign({}, STYLES.timid.normal, { read: true, call: { ip: 0.07, oop: 0.04, bb: 0.1, hu: 0.4 }, fear: 0, overfold: 0, riverBluff: 0.2, cbet: [0.5, 0.25], semi: 0.35, slow: 0.12, size: { flop: 0.6, turn: 0.7, river: 0.75 } });
// 激进型 · 高手难度：一样凶，只把三个破绽补上——会看人（read，诈唬要过 pays）、被反加不怂（foldToRaise 0）、偶尔慢打（slow）
STYLES.lag.expert = Object.assign({}, STYLES.lag.normal, { read: true, foldToRaise: 0, slow: 0.15, size: { flop: 0.66, turn: 0.75, river: 0.75 } }); // 河牌 3/4 池：诈唬只要对手弃 43% 就划算（满池要 50%）
// 高手型 · 高手难度：打法和一般一样，只把三个破绽补上——看人要看够才下结论（readW / readWf / readMin 回到正常）、抓到两次以上诈唬才当你爱诈唬（bluffMin）、台词和表情包不露馅（talk.js / 网页按难度处理）
STYLES.shark.expert = Object.assign({}, STYLES.shark.normal, { readW: 12, readWf: 12, bluffW: 0.25, readMin: 8, bluffMin: 2, value: [0.53, 0.42, 0.34, 0.28, 0.24], riverBluff: 0.33, bluff3Freq: 0.35 });
// 起手牌名次（从强到弱）：对 1 个、2 个随机对手的胜率（离线模拟）和 Chen 打分（看同花、连张、对子好不好打）各占一半排出来的
const HAND_ORDER = 'AA KK QQ JJ TT AKs AQs 99 AJs AKo 88 KQs AQo ATs KJs AJo 77 KTs QJs KQo A9s A8s QTs JTs A7s KJo A6s 66 A5s ATo QJo A4s J9s K9s Q9s KTo A3s T9s JTo A2s QTo 98s A9o A8o 55 K8s Q8s J8s T8s A7o J9o K7s K6s A4o A6o A5o 44 T9o 87s K5s 97s A3o K9o Q9o K4s A2o K3s 98o 33 76s Q7s T7s K2s K8o Q6s 86s J7s T8o Q4s K7o 75s Q3s 65s J8o Q5s 22 Q8o 96s K6o 54s K5o Q2s K4o 97o J6s 87o K3o J5s K2o T6s 76o J4s Q6o 85s 64s Q7o J3s T7o J7o 53s Q5o J2s 43s 86o 95s Q4o 74s T5s Q3o 75o 96o T4s 32s J6o Q2o 65o 54o T3s T2s 63s T6o 42s 94s J5o 93s 84s J4o 52s J3o 92s 64o 73s 53o J2o T5o 43o 85o 95o T4o 74o 32o 82s 83s T3o 62s T2o 94o 72s 42o 93o 84o 63o 92o 52o 73o 83o 82o 72o 62o'.split(' ');
const HAND_PCT = (() => { const m = {}; let n = 0; HAND_ORDER.forEach(c => { n += c.length === 2 ? 6 : c[2] === 's' ? 4 : 12; m[c] = n / 1326; }); return m; })();
// 起手牌写法：AA、AKs（同花）、AKo（不同花）
function handClass(hole) {
  const [a, b] = hole.slice().sort((x, y) => RANKS.indexOf(y[0]) - RANKS.indexOf(x[0]));
  return a[0] === b[0] ? a[0] + b[0] : a[0] + b[0] + (a[1] === b[1] ? 's' : 'o');
}
const handPct = hole => HAND_PCT[handClass(hole)] || 1; // 排在前百分之几（越小越好，AA ≈ 0.5%）
const inList = (list, cls) => (' ' + list + ' ').includes(' ' + cls + ' ');
// 这一手到现在的动作，从 g.log 读（大家都看得到）：{st, who, k: fold/check/call/bet/raise, amt, allIn}
const ACT_WORD = { 弃牌: 'fold', 过牌: 'check', 跟注: 'call', 下注: 'bet', 加注到: 'raise' };
function actsOf(g) {
  const out = [];
  (g.log || []).forEach(e => {
    if (e.who == null || !g.players[e.who]) return;
    if (e.act) { out.push({ st: e.street, who: e.who, k: e.act, amt: e.amt || 0, allIn: !!e.allIn }); return; }
    const m = /^\s*(弃牌|过牌|跟注|下注|加注到)\s*(\d+)?/.exec(e.text.slice(g.players[e.who].name.length));
    if (m) out.push({ st: e.street, who: e.who, k: ACT_WORD[m[1]], amt: +m[2] || 0, allIn: /（全下）/.test(e.text) });
  });
  return out;
}
// 翻牌前的行动顺序（大盲下家先说，大盲最后；单挑时庄位 = 小盲先说）
function preOrder(g) {
  const live = g.players.filter(p => !p.out).length, order = [];
  let k = live === 2 ? g.sbI : nextLive(g, g.bbI);
  for (let n = 0; n < live; n++) { order.push(k); k = nextLive(g, k); }
  return order;
}
// 翻牌后是不是最后一个说话（有位置优势）
function lastToAct(g, i) { const n = g.players.length; for (let k = 0; k < n; k++) { const j = (g.button - k + n) % n; if (inHand(g.players[j])) return j === i; } return false; }
// 听牌（同花差一张、顺子差一张），自己手里至少有一张参与
function hasDraw(h, board) {
  const cs = h.concat(board), su = {};
  cs.forEach(c => { su[c[1]] = (su[c[1]] || 0) + 1; });
  if (h.some(c => su[c[1]] === 4)) return true;
  const rv = c => RANKS.indexOf(c[0]) + 2, rs = new Set(cs.map(rv)), hr = new Set(h.map(rv));
  if (rs.has(14)) rs.add(1); if (hr.has(14)) hr.add(1);
  for (let lo = 1; lo <= 10; lo++) { let n = 0, mine = false; for (let r = lo; r < lo + 5; r++) if (rs.has(r)) { n++; if (hr.has(r)) mine = true; } if (n === 4 && mine) return true; }
  return false;
}
// 一手牌在这个牌面上有多大：0 什么都没有、1 听牌、2 小对子、3 顶对或超对、4 两对以上（靠自己的牌）
function strengthClass(h, board) {
  const s = best7(h.concat(board)).score, k = s[0];
  const bk = board.length >= 5 ? best7(board).score[0] : catOf(board);
  if (k >= 2 && k > bk) return 4;
  if (k === 1 && bk === 0) return s[1] >= Math.max(...board.map(c => RANKS.indexOf(c[0]) + 2)) ? 3 : 2;
  if (board.length < 5 && hasDraw(h, board)) return 1;
  return 0;
}
// 对手的打法印象（高手难度用）：只看大家都看得到的动作统计（g.stats），不看底牌。手数少时往普通玩家靠
// P = 性格参数：readW / readWf（越小下结论越快）、bluffW（被抓一次诈唬算多「爱诈唬」）、readMin（打满几手才算有印象）
function oppRead(g, j, P) {
  P = P && typeof P === 'object' ? P : {};
  const s = (g.stats || {})[j] || {}, n = s.hands || 0, w = n / (n + (P.readW || 12)), fb = s.facedBet || 0, wf = fb / (fb + (P.readWf || 8)), min = P.readMin || 8;
  // 普通玩家的样子：多人桌入池 30%、翻前加注 12%；单挑时大家都玩得宽，入池 60%、加注 35%
  const hu = (g.players || []).filter(p => !p.out).length === 2, V0 = hu ? 0.6 : 0.3, R0 = hu ? 0.35 : 0.12;
  const vpip = V0 + ((n ? s.vpip / n : V0) - V0) * w, pfr = R0 + ((n ? s.pfr / n : R0) - R0) * w;
  const foldBet = 0.45 + ((fb ? (s.foldBet || 0) / fb : 0.45) - 0.45) * wf; // 翻牌后遇到下注时弃牌的比例
  const af = (s.agg || 0) / Math.max(1, s.calls || 0);
  const caughtN = (s.caught || 0) + (s.shownBluff || 0); // 被抓 / 亮出来的诈唬次数，至少 bluffMin 次才算数
  const bluffy = Math.min(1, (caughtN >= (P.bluffMin || 1) ? caughtN * (P.bluffW || 0.25) : 0) + (n >= min && af > 1.5 ? 0.2 : 0));
  return { n, vpip, pfr, foldBet, bluffy, passive: n >= min && af < 0.6 && !bluffy, known: n >= min, loose: vpip > V0 + 0.2, tight: vpip < V0 - 0.1, lo: vpip / V0, ag: pfr / R0 };
}
// 对手可能拿什么牌：按她这手公开的动作估。top = 翻牌前大概玩前百分之几的牌；agg / calls = 翻牌后下注加注、跟注的次数
// read = 高手难度：再按她的位置和打法印象调宽 / 调窄，并记下她爱不爱诈唬
function rangeOf(g, j, acts, read) {
  const hu = g.players.filter(p => !p.out).length === 2, bb = g.opts.bb;
  let raised = 0, open = false, three = false, called = false, limped = false, shove = false;
  acts.filter(a => a.st === 'preflop').forEach(a => {
    if (a.who === j) {
      if (a.k === 'raise' || a.k === 'bet') { if (raised) three = true; else open = true; if (a.allIn && a.amt <= 15 * bb) shove = true; }
      else if (a.k === 'call') { if (raised) called = true; else limped = true; }
    }
    if (a.k === 'raise' || a.k === 'bet') raised++;
  });
  let top = three ? 0.06 : shove ? 0.35 : open ? (hu ? 0.5 : 0.2) : called ? (hu ? 0.6 : 0.3) : limped ? 0.6 : 1;
  const r = read ? oppRead(g, j, read) : null;
  if (r) {
    const lo = r.lo, ag = r.ag, cl = (x, a, b) => Math.min(b, Math.max(a, x)); // 比普通玩家松 / 爱加注多少倍
    if (three) top = 0.06 * cl(ag, 0.6, 2.5);
    else if (shove) top = 0.35 * cl(lo, 0.7, 1.8);
    else if (open && !hu) { const order = preOrder(g), b = order.length - 1 - order.indexOf(j); top = [0.25, 0.35, 0.42, 0.3, 0.22, 0.17, 0.14][Math.min(6, Math.max(0, b))] * cl(ag, 0.5, 2.5); }
    else if (open) top = 0.5 * cl(ag, 0.6, 1.6);
    else if (called) top = 0.3 * cl(lo, 0.6, 2.2);
    else if (limped) top = 0.6 * cl(lo, 0.6, 1.6);
    top = Math.min(1, top);
  }
  const post = acts.filter(a => a.st !== 'preflop' && a.who === j);
  return { top, agg: post.filter(a => a.k === 'bet' || a.k === 'raise').length, calls: post.filter(a => a.k === 'call').length, bluffy: r ? r.bluffy : 0, passive: r ? r.passive : false };
}
// 按她的动作决定这两张牌「像不像她会拿的」
const KEEP = { agg2: [0.1, 0.4, 0.35, 1, 1], agg1: [0.25, 0.6, 0.6, 1, 1], call: [0.3, 1, 0.9, 1, 1], check: [1, 1, 1, 0.8, 0.6] };
function keepHand(o, h, board, rnd) {
  const pc = handPct(h), pre = pc <= o.top ? 1 : pc <= o.top * 1.5 ? 0.3 : 0.03;
  if (pre < 1 && rnd() >= pre) return false;
  if (board.length < 3) return true;
  const tab = o.agg >= 2 ? KEEP.agg2 : o.agg === 1 ? KEEP.agg1 : o.calls ? KEEP.call : KEEP.check, cls = strengthClass(h, board);
  let k = tab[cls];
  // 高手读人：爱诈唬的人下注时，范围里空气多；很被动的人一下注，多半真有牌
  if (o.agg && cls <= 2 && (o.bluffy || o.passive)) k = Math.min(1, k * (1 + 1.5 * (o.bluffy || 0)) * (o.passive ? 0.5 : 1));
  return rnd() < k;
}
// 按「她们可能拿的牌」估算胜率：从没见过的牌里随机给每个对手发两张，像她会拿的才留下（最多试 40 次），补齐公共牌比大小
function rangeEquity(hole, board, opps, trials, random) {
  const rnd = random || Math.random, known = new Set(hole.concat(board));
  const deck = newDeck().filter(c => !known.has(c)), D = deck.length, need = 5 - board.length;
  let score = 0;
  for (let t = 0; t < trials; t++) {
    const used = new Set();
    const take = () => { let c; do { c = deck[Math.floor(rnd() * D)]; } while (used.has(c)); used.add(c); return c; };
    const hands = opps.map(o => {
      for (let tries = 0; ; tries++) {
        const h = [take(), take()];
        if (tries >= 40 || keepHand(o, h, board, rnd)) return h;
        used.delete(h[0]); used.delete(h[1]);
      }
    });
    const full = board.slice(); for (let k = 0; k < need; k++) full.push(take());
    const mine = best7(hole.concat(full)).score;
    let lost = false, ties = 0;
    for (const h of hands) { const c = cmp(mine, best7(h.concat(full)).score); if (c < 0) { lost = true; break; } if (c === 0) ties++; }
    if (!lost) score += 1 / (ties + 1);
  }
  return score / trials;
}
const pctTxt = x => Math.round(x * 100) + '%';
// 翻牌面干不干（高手决定持续下注多频繁）：干燥 1.2，又同花又连 0.75
function boardTexture(b) {
  const su = {}; b.forEach(c => { su[c[1]] = (su[c[1]] || 0) + 1; });
  const rs = [...new Set(b.map(c => RANKS.indexOf(c[0])))].sort((x, y) => x - y), paired = rs.length < b.length;
  const conn = rs.length >= 3 && rs[rs.length - 1] - rs[0] <= 4, two = Math.max(...Object.values(su)) >= 2;
  return paired || (!two && !conn) ? 1.2 : two && conn ? 0.75 : 1;
}
// 转牌是不是吓人的牌：比翻牌都大的 Q/K/A，或者凑出三张同花
function scareCard(b) {
  const t = b[3], r = RANKS.indexOf(t[0]), top = Math.max(...b.slice(0, 3).map(c => RANKS.indexOf(c[0])));
  return (r >= RANKS.indexOf('Q') && r > top) || b.filter(c => c[1] === t[1]).length >= 3;
}
// 有性格的电脑对手出牌。o = {style, level, random, trials}
// X = 高手难度：会读人、下注大小不露马脚、转牌河牌继续施压、会诈唬和过牌加注；一般难度走原来的逻辑
function styleDecide(g, i, o) {
  const S = STYLES[o.style], lv = S[o.level] ? o.level : 'normal', P = S[lv], lvName = LEVELS[lv], X = !!P.read;
  const p = g.players[i], L = legal(g), rnd = o.random || Math.random, bb = g.opts.bb;
  const unit = g.opts.sb >= 5 ? g.opts.sb : 1, acts = actsOf(g);
  const opps = g.players.filter(q => q.idx !== i && inHand(q));
  const nOpp = Math.max(1, Math.min(5, opps.length)), hu = g.players.filter(q => !q.out).length === 2;
  const facing = L.callAmt > 0, odds = facing ? L.callAmt / (L.pot + L.callAmt) : 0;
  const eff = Math.min(p.chips + p.bet, Math.max(0, ...opps.map(q => q.chips + q.bet))) / bb; // 有效筹码（几个大盲）
  const clampTo = to => Math.min(L.maxTo, Math.max(L.minTo, Math.round(to / unit) * unit));
  const check = why => ({ a: { type: 'check' }, why }), fold = why => ({ a: { type: 'fold' }, why }), call = why => ({ a: { type: 'call' }, why });
  const giveUp = why => L.canCheck ? check(why) : fold(why);
  // 下注 / 加注到 to。要投进去的超过剩下筹码的 45%，有牌就直接全下；诈唬就不送了
  const raiseTo = (to, why, bluff) => {
    if (!L.canRaise) return null;
    to = clampTo(to);
    if (to >= L.maxTo || to - p.bet >= p.chips * 0.45) return bluff ? null : { a: { type: 'allin' }, why: why + T('，筹码不多，直接全下'), bluff: false };
    return { a: { type: 'raise', amount: to }, why, bluff: !!bluff };
  };
  const betPot = (f, why, bluff) => raiseTo(L.isBet ? L.pot * f : g.currentBet + (L.pot + L.toCall) * f, why, bluff);
  const ranges = opps.map(q => rangeOf(g, q.idx, acts, X ? P : null));
  const reads = X ? opps.map(q => oppRead(g, q.idx, P)) : [];
  // 诈唬能让对手弃牌的机会：按她们遇到下注时弃牌的比例（一般难度不看，当 1）
  const ff = X && reads.length ? Math.min(1.8, Math.max(0.3, Math.min(...reads.map(r => r.foldBet)) / 0.45)) : 1;
  const station = X && reads.some(r => r.known && (r.foldBet < 0.3 || r.loose));
  const readTxt = X && nOpp === 1 && reads[0].known ? T('；{0} 入池约 {1}、被下注时弃牌约 {2}{3}', opps[0].name, pctTxt(reads[0].vpip), pctTxt(reads[0].foldBet), reads[0].bluffy >= 0.25 ? T('、爱诈唬') : '') : '';
  // 上头（疯子型一般难度）：最近几手在大家都看到的牌桌往事里吃了大亏（输大底池、被反超、被抓诈唬）
  const tilted = !!(P.tilt && (g.memory || []).some(e => !e.prev && e.h >= g.handNo - P.tilt.hands && e.a !== i && e.w >= 2 && (e.vs || [e.v]).includes(i)));
  const tm = tilted ? P.tilt.mul : 1;
  let d = null, eq = null, info = '', big = false; // big = 这手牌很大（给台词和表情包用：一般难度会露馅）

  if (g.street === 'preflop') {
    const pct = handPct(p.hole), pre = acts.filter(a => a.st === 'preflop'), cls = handClass(p.hole);
    const raises = pre.filter(a => a.k === 'raise' || a.k === 'bet'), lastR = raises[raises.length - 1];
    const limpers = pre.filter((a, k) => a.k === 'call' && !pre.slice(0, k).some(x => x.k === 'raise')).length;
    const iRaised = raises.some(a => a.who === i), order = preOrder(g), behind = order.length - 1 - order.indexOf(i);
    const pos = hu ? (i === g.bbI ? T('大盲位') : T('庄位')) : i === g.bbI ? T('大盲位') : i === g.sbI ? T('小盲位') : behind >= 4 ? T('前位') : behind === 3 ? T('中位') : T('后位');
    info = T('{0}（排在前 {1}%），{2}', startHandName(p.hole), Math.max(1, Math.round(pct * 100)), pos);
    eq = Math.max(0.15, 0.85 - 0.6 * pct); big = pct <= 0.05; // 粗略的胜率，只给表情包用
    const bigCall = facing && L.callAmt >= p.chips * 0.3;
    if (eff <= 12 || bigCall) {
      // 筹码短 / 要跟的钱很多：按对手可能的牌算胜率，够了就全下或跟，不够就弃
      if (!raises.length) {
        const push = Math.min(0.85, (hu ? P.openHU : P.open[Math.min(behind, P.open.length - 1)]) * (1 + (12 - eff) / 8));
        if (L.canCheck && pct > push) d = check(T('筹码短，牌不够好，过牌'));
        else d = pct <= push ? { a: { type: 'allin' }, why: T('筹码只剩 {0} 个大盲，这手够全下', Math.round(eff)) } : fold(T('筹码只剩 {0} 个大盲，这手不值得全下', Math.round(eff)));
      } else {
        eq = rangeEquity(p.hole, [], ranges, o.trials || 300, rnd);
        const need = odds + 0.03;
        info += T('，按她们可能的牌估算胜率约 {0}，要跟 {1}', pctTxt(eq), pctTxt(odds));
        if (eq >= need) d = L.canRaise && (eff <= 12 || eq >= need + 0.1) ? { a: { type: 'allin' }, why: T('胜率够，全下') } : call(T('胜率够，跟'));
        else d = fold(T('胜率不够，弃牌'));
      }
    } else if (!raises.length) {
      let thr = (hu ? (i === g.bbI ? 0.25 : P.openHU) : P.open[Math.min(behind, P.open.length - 1)]) * (limpers ? P.iso : 1);
      if (X && !limpers && !hu && behind >= 1 && behind <= 2) { // 高手：后面的人打得紧就多偷盲，打得松就收一点
        const rest = order.slice(order.indexOf(i) + 1).map(j => oppRead(g, j, P)), v = rest.reduce((s, r) => s + r.vpip, 0) / rest.length;
        thr *= v < 0.22 ? 1.25 : v > 0.45 ? 0.85 : 1;
      }
      const to = (hu ? (limpers ? 3 : 2.5) : 3 + limpers) * bb;
      thr = Math.min(0.95, thr * tm);
      if (pct <= thr) d = P.jam && L.canRaise && pct <= (P.jamTop ?? 1) && rnd() < P.jam * tm ? { a: { type: 'allin' }, why: T('不想等了，直接全下！'), bluff: pct > 0.3 } : raiseTo(to, limpers ? T('有人溜进来，好牌加注把她们赶走') : T('牌够好，加注入池'));
      if (!d && P.limp && L.callAmt > 0 && L.callAmt <= bb && pct <= P.limp) d = call(T('便宜，溜进去看看'));
      if (!d && L.canCheck) d = check(T('牌一般，大盲位免费看翻牌'));
      if (!d && i === g.sbI && !hu && !limpers && pct <= (P.sbLimp ?? 0.45)) d = call(T('小盲位补半个盲注看看'));
      if (!d && limpers && L.callAmt <= bb && pct <= thr * 1.6 && (p.hole[0][0] === p.hole[1][0] || p.hole[0][1] === p.hole[1][1])) d = call(T('便宜，跟着溜进去看翻牌'));
      if (!d) d = fold(T('牌不够好，不玩'));
    } else if (raises.length === 1 && !iRaised) {
      const ip = lastToAct(g, i), size = g.currentBet / bb, callers = pre.filter(a => a.k === 'call' && pre.indexOf(a) > pre.indexOf(lastR)).length;
      const tb = hu ? pct <= P.threeBetHU : inList(P.threeBet, cls);
      let cp = hu && i === g.bbI ? P.call.hu : i === g.bbI ? P.call.bb : ip ? P.call.ip : P.call.oop;
      if (size > 4) cp *= 4 / size;
      const rTop = X ? ranges[opps.findIndex(q => q.idx === lastR.who)].top : 0.2; // 高手：加注的人范围宽（后位、爱加注），就跟得宽一点
      if (X) cp *= Math.min(1.8, Math.max(0.7, rTop / 0.2));
      const pair = p.hole[0][0] === p.hole[1][0], setMine = pair && L.callAmt <= p.chips / 15, to3 = g.currentBet * (ip ? 3 : 3.5) + callers * g.currentBet;
      if (tb) d = P.jam && L.canRaise && pct <= (P.jamTop ?? 1) && rnd() < P.jam * tm ? { a: { type: 'allin' }, why: T('再加注？不如直接全下！') } : raiseTo(to3, T('大牌，再加注'));
      if (!d && P.bluff3 && !hu && inList(P.bluff3, cls) && rnd() < P.bluff3Freq * (rTop > 0.25 ? 1.3 : 1) * tm) d = raiseTo(to3, T('再加注施压，被跟了这手牌也能打'), true);
      if (!d && (pct <= cp || setMine) && L.callAmt <= p.chips * 0.15) d = call(setMine && pct > cp ? T('小对子，便宜跟一下，等翻出三条') : T('牌还行，跟注看翻牌'));
      if (!d) d = fold(lastR ? T('{0} 加注了，牌不够好，弃牌', g.players[lastR.who].name) : T('牌不够好，弃牌'));
    } else {
      // 被再加注（或者更多）
      const deep = raises.length >= 3;
      if (inList(deep ? P.fiveBet : P.fourBet, cls)) d = raiseTo(g.currentBet * 2.3, T('顶级大牌，继续加注'));
      if (!d && P.bluff4 && iRaised && !deep && inList(P.bluff4, cls) && rnd() < P.bluff4Freq) d = raiseTo(g.currentBet * 2.3, T('再加回去施压'), true);
      if (!d && iRaised && inList(P.callThree, cls) && L.callAmt <= p.chips * 0.2) d = call(T('牌不错，跟一下再说'));
      if (!d && !iRaised && inList(P.coldCall3, cls) && L.callAmt <= p.chips * 0.2) d = call(T('大牌，跟注'));
      if (!d) d = fold(T('别人再加注，这手牌不值得硬碰'));
    }
  } else {
    eq = rangeEquity(p.hole, g.board, ranges, o.trials || 300, rnd);
    const strong = P.strong[nOpp - 1], river = g.street === 'river', val = P.value[nOpp - 1] - (station ? 0.04 : 0); // 对爱跟注的人，牌没那么大也下注要钱
    const pre = acts.filter(a => a.st === 'preflop' && (a.k === 'raise' || a.k === 'bet')), aggressor = pre.length && pre[pre.length - 1].who === i;
    const outs = river ? 0 : (outsOf(p.hole, g.board) || { outs: 0 }).outs, myClass = strengthClass(p.hole, g.board);
    const sz = f => (P.size ? P.size[g.street] : 0) || f; // 高手每条街下注一样大，一般难度牌越大下得越多
    const tex = X && g.street === 'flop' ? boardTexture(g.board) : 1, scare = X && g.street === 'turn' && scareCard(g.board);
    const betFlop = acts.some(a => a.st === 'flop' && a.who === i && (a.k === 'bet' || a.k === 'raise'));
    big = eq >= strong;
    // 高手的诈唬要划算：对手（几个人就要都）弃牌的机会 ≥ 下注 ÷ (底池 + 下注)，还有翻身机会的可以放宽一点（extra）。一般难度不算这个
    const foldEst = X ? reads.reduce((m, r) => m * r.foldBet, 1) : 1;
    const pays = (f, extra) => !X || foldEst >= f / (1 + f) - (extra || 0);
    info = T('按她们可能拿的牌估算胜率约 {0}{1}', pctTxt(eq), facing ? T('，跟注要 {0}', pctTxt(odds)) : '');
    if (!facing) {
      if (eq >= strong) d = !river && (!aggressor || X) && rnd() < P.slow ? check(X ? T('牌很大，先过牌，等她们下注再加注') : T('牌很大，先慢打')) : betPot(sz(river ? 0.75 : 0.66), T('牌很大，下注让她们付钱'));
      else if (eq >= val) d = betPot(sz(river ? 0.6 : 0.5), station ? T('她爱跟注，牌领先就下注要钱') : T('牌领先，下注拿价值'));
      else if (aggressor && g.street === 'flop' && nOpp <= 2 && pays(sz(0.45), 0.08) && rnd() < P.cbet[nOpp - 1] * ff * tex * tm) d = betPot(sz(0.45), T('翻牌前是我加注的，继续下注'), true);
      else if (P.barrel && aggressor && betFlop && g.street === 'turn' && nOpp === 1 && pays(sz(0.6), outs >= 4 ? 0.1 : 0.03) && rnd() < P.barrel * ff * (outs >= 4 || scare ? 1.3 : 0.6) * tm) d = betPot(sz(0.6), scare ? T('转牌这张对我有利，继续施压') : T('转牌继续施压'), true);
      else if (outs >= 8 && pays(sz(0.5), 0.15) && rnd() < P.semi * (aggressor ? 1.5 : 1) * ff * tm) d = betPot(sz(0.5), T('听牌（{0} 张能变大），半诈唬下注', outs), true);
      else if (river && nOpp === 1 && eq < 0.2 && pays(sz(0.6)) && rnd() < P.riverBluff * ff * tm) d = betPot(sz(0.6), X ? T('没中，但我这一路打得像有大牌，河牌诈唬') : T('没中，河牌偷一把'), true);
      if (!d) d = check(X ? T('过牌') : aggressor && g.street === 'turn' ? T('转牌没中，不追了，过牌') : T('没什么牌，过牌'));
    } else {
      const betFrac = L.callAmt / Math.max(1, L.pot - L.callAmt);
      let margin = X ? (river ? 0.01 : 0.02) : (river ? 0.02 : 0.03);
      if (L.callAmt >= L.chips) margin += 0.03;
      if (P.stick) margin -= P.stick; // 爱跟型：什么都想看看
      if (betFrac >= 0.75 && myClass <= 3 && eq < strong) margin += P.overfold; // 一般难度的破绽：中等牌被下大注就容易跑
      if (P.fear && eq < strong) margin += P.fear; // 胆小型：被下注就心虚
      if (P.foldToRaise && eq < strong && acts.some(a => a.st === g.street && a.who === i && (a.k === 'bet' || a.k === 'raise'))) margin += P.foldToRaise; // 激进型一般难度：自己下注后被加注就怂
      if (eq >= strong && (!river || eq >= 0.85)) d = X && !river && rnd() < 0.2 ? call(T('牌很大，先跟着，后面再加')) : raiseTo(g.currentBet * 3, T('牌很大，加注'));
      if (!d && !river && (X ? outs >= 8 : g.street === 'flop' && outs >= 12) && rnd() < (X ? 0.3 * ff : P.semiRaise ?? 0.25) && L.callAmt <= p.chips * 0.15) d = raiseTo(g.currentBet * 3, T('{0}（{1} 张能变大），加注半诈唬', X ? T('听牌') : T('大听牌'), outs), true);
      if (!d && eq >= odds + margin) d = call(X && nOpp === 1 && reads[0].bluffy >= 0.25 ? T('她爱诈唬，跟注抓一下') : betFrac >= 0.75 ? T('下注挺大，但胜率够，跟') : T('胜率够，跟注'));
      if (!d) d = fold(X && ranges.some(r => r.passive) ? T('她很少下注，一下注多半有牌，弃') : betFrac >= 0.75 ? T('下注太大，牌不够硬，弃牌') : T('胜率不够，弃牌'));
    }
  }
  if (!d) d = giveUp(T('过牌'));
  if (d.a.type === 'fold' && L.canCheck) d = check(T('不用花钱，过牌'));
  // 给台词和表情包用：intent = 这一下是诈唬还是大牌（一般难度的台词会露馅，高手不会）；read = 高手对单个对手的印象（公开数据）
  const bet = d.a.type === 'raise' || d.a.type === 'allin';
  const intent = bet ? (d.bluff ? 'bluff' : big ? 'strong' : '') : '';
  const r0 = X && nOpp === 1 && reads[0].known ? reads[0] : null;
  const read = r0 ? { to: opps[0].name, type: r0.bluffy >= 0.25 ? 'bluffy' : r0.foldBet < 0.3 || r0.loose ? 'station' : r0.foldBet > 0.6 ? 'folder' : r0.passive || r0.tight ? 'tight' : '' } : null;
  return { action: d.a, eq, style: o.style, level: lv, intent, tilt: tilted, read: read && read.type ? read : null, reason: T('（电脑托管）{0}·{1}：{2}{3}{4}，{5}', S.label, lvName, tilted ? T('（上头了）') : '', info, readTxt, d.why) };
}

/* ---- 牌桌记忆（AI 会记仇）：只记大家都看得到的事——动作、摊牌亮出的牌、主动亮的牌 ---- */
const rankVal = c => RANKS.indexOf(c[0]) + 2;
const RANK_TXT = r => r === 14 ? 'A' : r === 13 ? 'K' : r === 12 ? 'Q' : r === 11 ? 'J' : String(r);
// 牌型说得具体一点：「一对Q」「两对K和9」「三条7」
function handDesc(score) {
  const n = handName(score);
  if (score[0] === 1) return T('一对{0}', RANK_TXT(score[1]));
  if (score[0] === 3) return T('三条{0}', RANK_TXT(score[1]));
  if (score[0] === 7) return T('四条{0}', RANK_TXT(score[1]));
  if (score[0] === 2) return T('两对{0}和{1}', RANK_TXT(score[1]), RANK_TXT(score[2]));
  if (score[0] === 6) return T('葫芦（三条{0}）', RANK_TXT(score[1]));
  return n;
}
const actVerb = a => EN ? `${a.k === 'bet' ? 'bet' : 'raised to'} ${a.amt} ${a.st === 'preflop' ? 'preflop' : 'on the ' + STREET_NAMES[a.st].toLowerCase()}` : `${STREET_NAMES[a.st]}${a.k === 'bet' ? '下注' : '加注到'} ${a.amt}`;
// 把动作统一成 fold/check/call/bet/raise，和 act() 的处理方式一致
function normAct(a, L) {
  let k = a.type, amt = 0;
  if (k === 'allin') k = L.canRaise ? 'raise' : (L.canCheck ? 'check' : 'call');
  if (k === 'raise' && !L.canRaise) k = L.canCheck ? 'check' : 'call';
  if (k === 'call' && L.canCheck) k = 'check';
  if (k === 'raise') { amt = a.type === 'allin' ? L.maxTo : Math.min(L.maxTo, Math.max(L.minTo, Math.round(+a.amount || 0))); if (L.isBet) k = 'bet'; }
  if (k === 'call') amt = L.callAmt;
  return { k, amt };
}
function statOf(g, i) {
  g.stats = g.stats || {};
  return g.stats[i] || (g.stats[i] = { hands: 0, vpip: 0, pfr: 0, agg: 0, calls: 0, folds: 0, sd: 0, caught: 0, shownBluff: 0, catches: 0, suckouts: 0, suckedOut: 0, steals: 0, potsWon: 0, ko: 0 });
}
// act() 成功之后调用；L 和 st 是动作之前的 legal(g) 和街
function trackAct(g, i, a, L, st) {
  const n = normAct(a, L);
  if (g.actsHand !== g.handNo) { g.acts = []; g.actsHand = g.handNo; }
  g.acts.push({ st, who: i, k: n.k, amt: n.amt });
  const s = statOf(g, i);
  if (st === 'preflop' && n.k !== 'fold' && n.k !== 'check' && s.vpipHand !== g.handNo) { s.vpip++; s.vpipHand = g.handNo; }
  if (st === 'preflop' && (n.k === 'raise' || n.k === 'bet') && s.pfrHand !== g.handNo) { s.pfr++; s.pfrHand = g.handNo; }
  if (n.k === 'bet' || n.k === 'raise') s.agg++; else if (n.k === 'call') s.calls++; else if (n.k === 'fold') s.folds++;
  if (st !== 'preflop' && L.callAmt > 0) { s.facedBet = (s.facedBet || 0) + 1; if (n.k === 'fold') s.foldBet = (s.foldBet || 0) + 1; }
}
// 「弱牌」：高牌；或者一对但不是顶对（对子在公共牌上、或者比公共牌最大的那张小）
function weakHand(hole, board) {
  const s = best7(hole.concat(board)).score;
  if (s[0] === 0) return true;
  if (s[0] !== 1) return false;
  const top = Math.max(...board.map(rankVal));
  return !hole.some(c => rankVal(c) === s[1]) || s[1] < top;
}
// 真正被跟到的底池：没人跟的那部分下注（会退回）不算
function contestedPot(g) {
  const t = g.players.map(p => p.total).sort((a, b) => b - a), cap = t[1] || 0;
  return g.players.reduce((s, p) => s + Math.min(p.total, cap), 0);
}
function pushMemory(g, ev) {
  ev.forEach(e => { e.h = g.handNo; e.text = T('第{0}手 {1}', g.handNo, e.text); });
  g.memory = (g.memory || []).concat(ev).slice(-30);
  return ev;
}
// 一手结束时调用（finishHand 之后），返回这一手新记下的事。事件：{t, a: 占便宜的人, v: 吃亏的人, vs?: 所有吃亏的人, w: 分量, text}
function noteHandEnd(g, outBefore) {
  const r = g.result; if (!r) return [];
  const H = g.handNo, bb = g.opts.bb, N = i => g.players[i].name, out0 = Array.isArray(g.outAtStart) ? g.outAtStart : (outBefore || []);
  const acts = g.actsHand === H ? g.acts : [];
  g.players.forEach(p => { if (p.hole && p.hole.length === 2 && !out0.includes(p.idx)) statOf(g, p.idx).hands++; });
  const ev = [], won = r.won || {}, winners = Object.keys(won).map(Number).sort((x, y) => won[y] - won[x]);
  const pot = contestedPot(g), bigPot = Math.max(30 * bb, 0.25 * (g.opts.stack || 0));
  const aggs = acts.filter(a => a.k === 'bet' || a.k === 'raise'), last = aggs[aggs.length - 1];
  const lost = i => !won[i] && g.players[i].total > 0;
  if (r.type === 'showdown') {
    r.shown.forEach(i => statOf(g, i).sd++);
    const nm = i => handDesc(best7(g.players[i].hole.concat(g.board)).score);
    if (g.board.length === 5 && pot >= 8 * bb) { // 小底池被反超不值得记仇
      const turn = g.board.slice(0, 4), turnEval = i => best7(g.players[i].hole.concat(turn));
      const losers = r.shown.filter(i => !won[i]).sort((x, y) => g.players[y].total - g.players[x].total);
      for (const w of winners) {
        if (!r.shown.includes(w)) continue;
        const lo = losers.find(i => turnEval(i).score[0] >= 1 && cmp(turnEval(i).score, turnEval(w).score) > 0);
        if (lo != null) { statOf(g, w).suckouts = (statOf(g, w).suckouts || 0) + 1; statOf(g, lo).suckedOut = (statOf(g, lo).suckedOut || 0) + 1; ev.push({ t: 'suckout', a: w, v: lo, w: 3, text: T('{0} 转牌还领先（{1}），被 {2} 河牌 {3} 反超成{4}', N(lo), handDesc(turnEval(lo).score), N(w), cardText(g.board[4]), nm(w)) }); break; }
      }
    }
    // 诈唬被抓：翻牌后最后一个下注/加注的人（至少 2 个大盲），摊牌输了，而且只是弱牌。翻牌前的加注看不出是不是诈唬，不算
    // 转牌时还领先、河牌被反超的人，河牌那一注是价值下注，不算诈唬
    if (last && last.st !== 'preflop' && last.amt >= 2 * bb && !ev.some(e => e.t === 'suckout' && e.v === last.who) && r.shown.includes(last.who) && !won[last.who] && weakHand(g.players[last.who].hole, g.board)) {
      const li = acts.indexOf(last);
      const a = winners.find(w => acts.some((x, k) => k > li && x.who === w && x.k === 'call'));
      const catcher = a != null ? a : winners[0];
      const how = nm(catcher) === nm(last.who) ? T('靠踢脚') : T('用{0}', nm(catcher));
      statOf(g, last.who).caught++; statOf(g, catcher).catches = (statOf(g, catcher).catches || 0) + 1;
      ev.push({ t: 'caught', a: catcher, v: last.who, w: 3, text: T('{0} {1} 想诈唬（摊牌只有{2}），被 {3} {4}抓住了', N(last.who), actVerb(last), nm(last.who), N(catcher), how) });
    }
  } else if (last && last.who === r.winner && last.st !== 'preflop' && pot >= 10 * bb) {
    const li = acts.indexOf(last);
    const folded = acts.filter((x, k) => k > li && x.k === 'fold').map(x => x.who);
    if (folded.length) ev.push({ t: 'pressure', a: r.winner, v: folded[0], vs: folded, w: pot >= bigPot ? 2 : 1, text: T('{0} {1}，{2} 弃牌{3}（{4} 没亮牌，是不是偷鸡没人知道）', N(r.winner), actVerb(last), folded.map(N).join(SEP), pot >= bigPot ? T('，让他拿走 {0} 的大底池', pot) : '', N(r.winner)) });
  }
  if (pot >= bigPot && !ev.some(e => e.w >= 3 || e.t === 'pressure') && winners.length) {
    const w = winners[0], v = g.players.filter(p => lost(p.idx) && p.idx !== w).sort((x, y) => y.total - x.total)[0];
    if (v) ev.push({ t: 'bigpot', a: w, v: v.idx, w: 2, text: T('{0} 从 {1} 手里赢走 {2} 的大底池{3}', N(w), N(v.idx), pot, r.type === 'showdown' && r.evals[v.idx] && r.evals[w] ? T('（{0} 对 {1}）', handDesc(best7(g.players[w].hole.concat(g.board)).score), handDesc(best7(g.players[v.idx].hole.concat(g.board)).score)) : '') });
  }
  g.players.filter(p => p.out && !out0.includes(p.idx)).forEach(p => {
    if (winners.length) ev.push({ t: 'bust', a: winners[0], v: p.idx, w: 4, text: T('{0} 把 {1} 打出局了', N(winners[0]), N(p.idx)) });
    // 出局记录，用来排名：同一手出局的，这手开始时筹码多的排前面
    g.busts = (g.busts || []).concat([{ idx: p.idx, hand: H, start: p.total, by: winners.length ? winners[0] : -1 }]);
    if (winners.length) statOf(g, winners[0]).ko = (statOf(g, winners[0]).ko || 0) + 1;
  });
  // 全场纪录：最大底池、最大的牌（摊牌亮出来的）、偷鸡（翻牌后下注逼所有人弃牌）
  winners.forEach(w => { statOf(g, w).potsWon = (statOf(g, w).potsWon || 0) + 1; });
  g.records = g.records || {};
  if (winners.length && (!g.records.bigPot || pot > g.records.bigPot.amount)) g.records.bigPot = { amount: pot, hand: H, winner: winners[0] };
  if (r.type === 'showdown') r.shown.forEach(i => {
    const s = best7(g.players[i].hole.concat(g.board)).score;
    if (!g.records.bestHand || cmp(s, g.records.bestHand.score) > 0) g.records.bestHand = { score: s, name: handDesc(s), idx: i, hand: H, cards: g.players[i].hole.map(cardText).join(' ') };
  });
  if (r.type === 'fold' && last && last.who === r.winner && last.st !== 'preflop') statOf(g, r.winner).steals = (statOf(g, r.winner).steals || 0) + 1;
  return pushMemory(g, ev);
}
// 赢家（没人跟到摊牌）主动亮牌。亮出来是烂牌 = 当众嘲讽，被吓跑的人会记一大笔仇
function showHand(g, i) {
  const r = g.result, p = g.players[i];
  if (!r || r.type !== 'fold' || r.winner !== i || r.showed) return null;
  r.showed = true;
  const acts = g.actsHand === g.handNo ? g.acts : [], N = k => g.players[k].name;
  const mine = acts.filter(a => a.who === i && (a.k === 'bet' || a.k === 'raise')), last = mine[mine.length - 1];
  const li = last ? acts.indexOf(last) : -1;
  const folded = acts.filter((x, k) => k > li && x.k === 'fold' && x.who !== i).map(x => x.who);
  const cards = p.hole.map(cardText).join(' ');
  const nOpp = Math.max(1, Math.min(5, folded.length));
  const air = g.board.length >= 3 ? weakHand(p.hole, g.board) : equity(p.hole, [], nOpp, 400) < BOT_GOOD[nOpp - 1];
  g.memory = (g.memory || []).filter(e => !(e.h === g.handNo && e.t === 'pressure'));
  let evt;
  if (air && folded.length) {
    statOf(g, i).shownBluff++;
    evt = { t: 'showbluff', a: i, v: folded[0], vs: folded, w: 3, text: T('{0} {1}把 {2} 吓跑，事后亮牌：{3}，{4}', p.name, last ? actVerb(last) + '，' : '', folded.map(N).join(SEP), cards, g.board.length >= 3 ? T('纯诈唬') : T('烂牌偷鸡')) };
  } else evt = { t: 'showstrong', a: i, v: folded.length ? folded[0] : -1, vs: folded, w: 1, text: T('{0} 亮牌：{1}，{2}{3}', p.name, cards, air ? T('其实是烂牌') : T('真有货'), folded.length && !air ? T('，{0} 弃对了', folded.map(N).join(SEP)) : '') };
  pushMemory(g, [evt]);
  return evt;
}
// i 记恨谁：被谁坑过 +分量；自己反过来赢过他 -0.6×分量；报过仇 -2。总分 ≥ 3 才算仇人。skipHand：算的时候跳过某一手（判断「报仇」时用）
function grudges(g, i, skipHand) {
  const m = {};
  (g.memory || []).forEach(e => {
    if (skipHand && e.h === skipHand) return;
    if (e.t === 'revenge') { if (e.a === i && e.v >= 0) { const x = m[e.v] || (m[e.v] = { score: 0, ev: [] }); x.score -= 2; } return; } // 报了仇就消掉一笔，对方不会因此记恨
    const vs = e.vs || [e.v];
    if (vs.includes(i) && e.a !== i && e.a >= 0) { const x = m[e.a] || (m[e.a] = { score: 0, ev: [] }); x.score += e.w; x.ev.push(e); }
    if (e.a === i && e.v >= 0 && e.v !== i) { const x = m[e.v] || (m[e.v] = { score: 0, ev: [] }); x.score -= e.w * 0.6; }
  });
  return Object.entries(m).map(([k, x]) => ({ who: +k, score: x.score, ev: x.ev }))
    .filter(x => x.score >= 3 && g.players[x.who] && !g.players[x.who].out).sort((a, b) => b.score - a.score);
}
// 对手印象：打满 4 手才下结论
function readOf(g, j) {
  const s = (g.stats || {})[j];
  if (!s || s.hands < 4) return '';
  const vp = s.vpip / s.hands, af = s.agg / Math.max(1, s.calls);
  const bits = [T('入池 {0}%{1}', Math.round(vp * 100), vp > 0.55 ? T('（很松）') : vp < 0.22 ? T('（很紧）') : '')];
  if (s.agg + s.calls >= 4) bits.push(af > 1.5 ? T('爱下注加注，打得凶') : af < 0.5 ? T('多是跟注，比较被动') : T('有攻有守'));
  if (s.caught) bits.push(T('诈唬被抓过 {0} 次', s.caught));
  if (s.shownBluff) bits.push(T('亮过 {0} 次诈唬牌', s.shownBluff));
  return `${g.players[j].name}${EN ? ': ' : '：'}${bits.join(COMMA)}`;
}
const evWhen = e => e.prev ? T('上一局') : T('第{0}手', e.h);
// 给第 i 个座位看的记忆：和她有关的事优先，再加几条别人的；加上对手印象和「最想报仇的人」
function memoryFor(g, i, max) {
  max = max || 6;
  const mem = g.memory || [], mine = e => (e.vs || [e.v]).includes(i) || e.a === i;
  const keep = new Set(mem.filter(mine).slice(-4).concat(mem.filter(e => !mine(e)).slice(-3)));
  const shown = mem.filter(e => keep.has(e)).slice(-max);
  const lines = [];
  if (shown.length) lines.push(T('牌桌往事（大家都看到了，可以拿来判断对手，也可以翻旧账）：'), ...shown.map(e => '- ' + e.text));
  const reads = g.players.filter(q => q.idx !== i && !q.out).map(q => readOf(g, q.idx)).filter(Boolean);
  if (reads.length) lines.push(T('对手印象：{0}', reads.join(SEMI)));
  const gr = grudges(g, i)[0];
  if (gr) lines.push(T('你最想报仇的人：{0}（{1}让你吃了亏）', g.players[gr.who].name, gr.ev.slice(-2).map(evWhen).join(SEP)));
  return lines.join('\n');
}

/* ---- 教练：牌型、听牌 outs、胜率、底池赔率、建议；以及给 AI 军师的提示词 ---- */
// 少于 5 张牌时的牌型（只可能是对子类）
function catOf(cards) {
  if (cards.length >= 5) return best7(cards).score[0];
  const cnt = {}; cards.forEach(c => { cnt[c[0]] = (cnt[c[0]] || 0) + 1; });
  const v = Object.values(cnt).sort((a, b) => b - a);
  return v[0] === 4 ? 7 : v[0] === 3 ? 3 : v[0] === 2 && v[1] === 2 ? 2 : v[0] === 2 ? 1 : 0;
}
function startHandName(hole) {
  const [a, b] = hole.map(rankVal).sort((x, y) => y - x), suited = hole[0][1] === hole[1][1];
  if (a === b) return T('口袋对子 {0}{1}', RANK_TXT(a), RANK_TXT(a));
  return EN ? `${RANK_TXT(a)}${RANK_TXT(b)} ${suited ? 'suited' : 'offsuit'}${a - b === 1 ? ' connectors' : ''}` : `${RANK_TXT(a)}${RANK_TXT(b)} ${suited ? '同花' : '不同花'}${a - b === 1 ? '连张' : ''}`;
}
// 听牌：下一张有哪些牌能让「你的牌」变大（光是公共牌自己变大的不算）
function outsOf(hole, board) {
  if (board.length < 3 || board.length > 4) return null;
  const known = new Set(hole.concat(board)), cur = best7(hole.concat(board)).score[0];
  const unseen = newDeck().filter(c => !known.has(c)), byCat = {}, base = cur - catOf(board);
  let n = 0;
  for (const c of unseen) {
    const s = best7(hole.concat(board, [c])).score[0];
    // 只算变成两对以上、而且是「你的牌」变大（比公共牌领先得更多）的牌：
    // 从高牌变一对通常赢不了；公共牌自己成对（大家都多一对）也不算
    if (s > cur && s >= 2 && s - catOf(board.concat([c])) > base) { n++; byCat[s] = (byCat[s] || 0) + 1; }
  }
  const U = unseen.length, next = n / U;
  const river = board.length === 3 ? 1 - ((U - n) * (U - n - 1)) / (U * (U - 1)) : next;
  const draws = [];
  if ((byCat[5] || 0) + (byCat[8] || 0) >= 7) draws.push(T('同花听牌'));
  if ((byCat[4] || 0) >= 8) draws.push(T('两头顺听牌')); else if ((byCat[4] || 0) >= 4) draws.push(T('卡顺听牌'));
  return { outs: n, next, river, draws };
}
// 高牌 / 一对 再说细一点：最大是几、顶对还是底对、是不是公共牌上的对子
function pairNote(s, hole, board) {
  const rv = c => RANKS.indexOf(c[0]) + 2, hv = hole.map(rv), bv = board.map(rv), top = Math.max(...bv), low = Math.min(...bv);
  if (s[0] === 0) return T('（最大是 {0}，什么都没中）', RANK_TXT(Math.max(...hv)));
  if (s[0] !== 1) return '';
  const r = s[1];
  if (!hv.includes(r)) return T('（对子在公共牌上，大家都有，等于你只有高牌）');
  if (hv[0] === hv[1]) return r > top ? T('（超对：口袋对子比公共牌都大）') : T('（口袋对子，比公共牌最大的小）');
  return r === top ? T('（顶对，踢脚 {0}）', RANK_TXT(hv[0] === r ? hv[1] : hv[0])) : r === low ? T('（底对，比较弱）') : T('（中对）');
}
function coachMath(g, i, o) {
  o = o || {};
  const p = g.players[i], L = legal(g);
  const nOpp = Math.max(1, Math.min(5, g.players.filter(q => q.idx !== i && inHand(q)).length));
  const eq = o.eq != null ? o.eq : equity(p.hole, g.board, nOpp, o.trials || 700, o.random);
  let hand, tier = '';
  if (g.board.length < 3) {
    hand = startHandName(p.hole);
    const hu = o.hu != null ? o.hu : equity(p.hole, [], 1, o.trials || 700, o.random);
    tier = hu >= 0.75 ? T('顶级起手牌') : hu >= 0.62 ? T('很强的起手牌') : hu >= 0.55 ? T('不错的起手牌') : hu >= 0.48 ? T('能玩的起手牌') : T('偏弱的起手牌');
  } else {
    const s = best7(p.hole.concat(g.board)).score;
    hand = handDesc(s) + (g.board.length >= 5 && cmp(s, best7(g.board).score) === 0 ? T('（全在公共牌上，大家都有）') : pairNote(s, p.hole, g.board));
  }
  const outs = outsOf(p.hole, g.board);
  const need = L.callAmt > 0 ? L.callAmt / (L.pot + L.callAmt) : 0;
  const strong = BOT_STRONG[nOpp - 1], good = BOT_GOOD[nOpp - 1], adj = L.callAmt > 0 ? eq * 0.85 : eq;
  let act, text;
  if (L.canCheck) {
    if (eq >= strong && L.canRaise) { act = 'raise'; text = T('牌很强，下注让对手付钱（价值下注）'); }
    else if (eq >= good && L.canRaise) { act = 'either'; text = T('牌不错，可以下注，也可以先过牌看看'); }
    else { act = 'check'; text = T('不用花钱，先过牌看下一张'); }
  } else {
    if (eq >= strong && L.canRaise) { act = 'raise'; text = T('牌很强，可以加注'); }
    else if (adj >= need + 0.03) { act = 'call'; text = T('胜率比需要的 {0}% 高，跟注划算', Math.round(need * 100)); }
    else if (adj >= need - 0.03) { act = 'either'; text = T('差不多刚好，跟或弃都说得过去'); }
    else { act = 'fold'; text = T('胜率不到需要的 {0}%，弃牌更划算', Math.round(need * 100)); }
  }
  return { hand, tier, outs, eq, nOpp, call: L.callAmt, pot: L.pot, need, canCheck: L.canCheck, advice: { act, text } };
}
// 给 AI 军师看的：只包含玩家自己的底牌和公开信息
function coachPrompt(g, i, m, o) {
  o = o || {};
  const p = g.players[i], L = legal(g), n = g.players.length;
  const seats = [];
  for (let k = 1; k <= n; k++) {
    const q = g.players[(g.button + k) % n];
    const st = q.out ? T('已出局') : q.folded ? T('已弃牌') : q.allIn ? T('已全下') : T('在局中');
    const tag = [q.idx === g.button ? T('庄家D') : '', q.idx === g.sbI ? T('小盲') : '', q.idx === g.bbI ? T('大盲') : ''].filter(Boolean).join('/');
    seats.push(T('- {0}{1}{2}：剩余筹码 {3}，本手共投入 {4}，{5}', q.name, q.idx === i ? T('（他）') : '', tag ? (EN ? ` [${tag}]` : '［' + tag + '］') : '', q.chips, q.total, st));
  }
  const hist = g.log.map(e => e.header ? e.text : '  ' + e.text + (e.talk ? T('（说：「{0}」）', e.talk) : '')).join('\n');
  const pct = x => Math.round(x * 100) + '%';
  const lines = [
    T('你坐在玩家「{0}」身后当军师，小声给他出主意。你能看到他的底牌，看不到别人的底牌，不要瞎猜别人具体拿什么。', p.name),
    o.persona ? T('你的人设（说话可以带这个味道，但建议要靠谱）：{0}', o.persona) : null,
    T('他的底牌：{0}（{1}）', p.hole.join(' '), p.hole.map(cardText).join(' ')),
    T('公共牌：{0}　阶段：{1}　盲注 {2}/{3}　底池 {4}', g.board.length ? g.board.map(cardText).join(' ') : T('还没发'), STREET_NAMES[g.street], g.opts.sb, g.opts.bb, L.pot),
    T('座位（按行动顺序）：'), ...seats,
    T('本手动作记录：'), hist || T('  （暂无）'),
    o.tour ? o.tour : null,
    o.memory ? o.memory : null,
    T('他现在{0}，剩余筹码 {1}。', L.canCheck ? T('不用跟注') : T('要跟注 {0}', L.callAmt), L.chips),
    T('算牌数据（随机牌估算，仅供参考）：他现在是 {0}{1}；对 {2} 个对手的胜率约 {3}{4}{5}。', m.hand, m.tier ? '，' + m.tier : '', m.nOpp, pct(m.eq), m.call ? T('；底池赔率要求至少 {0}', pct(m.need)) : '', m.outs && m.outs.outs ? T('；{0} 张 outs', m.outs.outs) : ''),
    '',
    T('请严格按下面格式回复，两行，用大白话，像朋友在耳边小声说：'),
    T('建议：<{0}{1}>', L.canCheck ? T('过牌') : T('弃牌|跟注'), L.canRaise ? (L.isBet ? T('|下注 X') : T('|加注到 X')) + T('|全下') : ''),
    T('理由：<一两句话说为什么，结合对手的打法；最后顺便教一个德州小知识，总共不超过 80 个字>')
  ];
  return lines.filter(l => l !== null).join('\n');
}
function parseCoach(text) {
  const raw = String(text || '');
  const adv = ((raw.match(/(?:建议|\badvice)\s*[:：]\s*([^\n]+)/i) || [])[1] || '').replace(/[*<>]/g, '').trim();
  const why = ((raw.match(/(?:理由|\breason)\s*[:：]\s*([^\n]+(?:\n(?!建议|advice)[^\n]+)*)/i) || [])[1] || '').replace(/[*<>]/g, '').trim();
  return adv || why ? { advice: adv.slice(0, 40), why: why.slice(0, 160) } : { advice: '', why: raw.trim().slice(0, 160) };
}

/* ---- 锦标赛：盲注逐级上涨；结束时的排名、MVP、奖项和高光时刻 ---- */
const BLIND_STEPS = [1, 1.5, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50, 60, 80, 100, 120, 150, 200, 250, 300, 400, 500];
// 凑成好看的筹码数：本来就是整数（20 以上还得是 5 的倍数）就不动，否则取最接近的 1/1.2/1.5/2/2.5/3/4/5/6/8 × 10ⁿ
function niceChips(x) {
  if (Number.isInteger(x) && (x < 20 || x % 5 === 0)) return x;
  if (x < 10) return Math.round(x);
  const p = Math.pow(10, Math.floor(Math.log10(x)));
  return [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map(m => Math.round(m * p)).reduce((a, b) => Math.abs(b - x) < Math.abs(a - x) ? b : a);
}
// t = {every: 每几手升一级, sb0, bb0: 起始盲注}。返回第 handNo 手的级别和盲注
function blindAt(t, handNo) {
  const lvl = Math.max(0, Math.floor((handNo - 1) / t.every));
  const last = BLIND_STEPS.length - 1;
  const mul = lvl <= last ? BLIND_STEPS[lvl] : BLIND_STEPS[last] * Math.pow(1.25, lvl - last);
  const bb = Math.max(2, niceChips(t.bb0 * mul));
  const raw = bb * t.sb0 / t.bb0;
  const sb = Math.min(bb - 1, Math.max(1, Number.isInteger(raw) ? raw : raw >= 10 ? Math.floor(raw / 5) * 5 : Math.floor(raw)));
  return { level: lvl + 1, sb, bb, nextAt: (lvl + 1) * t.every + 1 };
}
// 每手开始前调用：锦标赛模式下把 g.opts.sb/bb 调到这一手该有的级别。升级了就返回新的级别
function applyBlinds(g) {
  const t = g.opts.tour;
  if (!t) return null;
  const b = blindAt(t, g.handNo + 1), up = b.bb !== g.opts.bb || b.sb !== g.opts.sb;
  g.opts.sb = b.sb; g.opts.bb = b.bb; g.level = b.level;
  return up && g.handNo > 0 ? b : null;
}
function tourLine(g) {
  const t = g.opts.tour;
  if (!t) return '';
  const b = blindAt(t, g.handNo), nx = blindAt(t, b.nextAt), left = b.nextAt - g.handNo;
  return T('比赛形式：锦标赛，筹码输光就出局，最后剩下的人赢。现在第 {0} 级（盲注 {1}/{2}），这一级还剩 {3} 手（含这一手），之后涨到 {4}/{5}，短码的人要抓紧。', b.level, b.sb, b.bb, left, nx.sb, nx.bb);
}
// 名次：还在场的按筹码排前面，出局的人越晚出局名次越高
function standings(g) {
  const live = g.players.filter(p => !p.out).sort((a, b) => b.chips - a.chips).map(p => ({ idx: p.idx, chips: p.chips }));
  const busted = (g.busts || []).slice().sort((a, b) => b.hand - a.hand || b.start - a.start)
    .map(b => ({ idx: b.idx, chips: 0, hand: b.hand, by: b.by }));
  const seen = new Set();
  return live.concat(busted).filter(x => !seen.has(x.idx) && seen.add(x.idx)).map((x, k) => Object.assign(x, { place: k + 1 }));
}
function tourneyResult(g) {
  const st = standings(g), S = i => statOf(g, i), N = i => g.players[i].name;
  const place = {}; st.forEach(x => { place[x.idx] = x.place; });
  const rec = g.records || {};
  // MVP：淘汰、抓诈唬、亮牌诈唬、偷鸡、反超、赢的底池、名次、全场最大底池，加权打分
  const mvpScore = i => { const s = S(i); return 3 * (s.ko || 0) + 2 * (s.catches || 0) + 2 * (s.shownBluff || 0) + (s.steals || 0) * 0.5 + (s.suckouts || 0) + 0.3 * (s.potsWon || 0)
    + (place[i] === 1 ? 4 : place[i] === 2 ? 2 : 0) + (rec.bigPot && rec.bigPot.winner === i ? 2 : 0); };
  const why = i => {
    const s = S(i), bits = [];
    if (place[i] === 1) bits.push(T('拿下冠军'));
    if (s.ko) bits.push(T('淘汰 {0} 人', s.ko));
    if (s.catches) bits.push(T('抓住 {0} 次诈唬', s.catches));
    if (s.shownBluff) bits.push(T('亮牌诈唬 {0} 次', s.shownBluff));
    if (s.suckouts) bits.push(T('河牌反超 {0} 次', s.suckouts));
    if (rec.bigPot && rec.bigPot.winner === i) bits.push(T('赢下全场最大底池 {0}', rec.bigPot.amount));
    if (s.potsWon) bits.push(T('一共赢了 {0} 个底池', s.potsWon));
    return bits.slice(0, 3).join(COMMA);
  };
  const ids = g.players.map(p => p.idx);
  const mvp = ids.slice().sort((a, b) => mvpScore(b) - mvpScore(a) || place[a] - place[b])[0];
  const best = (f, min, filter) => { const c = ids.filter(i => (!filter || filter(i)) && f(i) >= min).sort((a, b) => f(b) - f(a)); return c.length ? c[0] : null; };
  const awards = [];
  const add = (icon, title, i, text) => { if (i != null && awards.length < 6) awards.push({ icon, title, idx: i, text }); };
  add('🔪', T('淘汰王'), best(i => S(i).ko || 0, 1), i => T('淘汰了 {0} 个人', S(i).ko));
  add('🎭', T('诈唬王'), best(i => (S(i).steals || 0) + 2 * (S(i).shownBluff || 0), 2), i => T('下注逼退别人 {0} 次{1}', S(i).steals || 0, S(i).shownBluff ? T('，亮牌诈唬 {0} 次', S(i).shownBluff) : ''));
  add('🕵️', T('抓诈高手'), best(i => S(i).catches || 0, 1), i => T('抓住 {0} 次诈唬', S(i).catches));
  const enough = i => S(i).hands >= 8;
  add('🪨', T('最稳的石头'), best(i => 1 - S(i).vpip / Math.max(1, S(i).hands), 0.7, enough), i => T('只有 {0}% 的手牌入池', Math.round(100 * S(i).vpip / S(i).hands)));
  add('📞', T('跟注站'), best(i => S(i).calls >= 6 ? S(i).calls / Math.max(1, S(i).agg) : 0, 2, enough), i => T('跟注 {0} 次，主动下注只有 {1} 次', S(i).calls, S(i).agg));
  add('😭', T('最惨的人'), best(i => S(i).suckedOut || 0, 1), i => T('被河牌反超 {0} 次', S(i).suckedOut));
  awards.forEach(a => { a.text = a.text(a.idx); });
  const records = [];
  if (rec.bigPot) records.push(T('全场最大底池：第{0}手 {1} 赢下 {2}', rec.bigPot.hand, N(rec.bigPot.winner), rec.bigPot.amount));
  if (rec.bestHand && rec.bestHand.score[0] >= 3) records.push(T('全场最大的牌：第{0}手 {1} 的{2}（{3}）', rec.bestHand.hand, N(rec.bestHand.idx), rec.bestHand.name, rec.bestHand.cards));
  // 高光时刻：从「她们记住的事」里挑分量最重的几件，按时间排
  const pool = (g.memory || []).filter(e => !e.prev && ['caught', 'suckout', 'showbluff', 'bust', 'bigpot', 'revenge'].includes(e.t));
  const top = new Set(pool.slice().sort((a, b) => b.w - a.w || b.h - a.h).slice(0, 4));
  const highlights = pool.filter(e => top.has(e)).map(e => e.text);
  return { standings: st, mvp: { idx: mvp, why: why(mvp) }, awards, records, highlights, level: g.level || 1, hands: g.handNo };
}

function describeAction(a, L) {
  if (!a) return '';
  if (a.type === 'fold') return T('弃牌');
  if (a.type === 'check') return T('过牌');
  if (a.type === 'call') return T('跟注 {0}', L.callAmt);
  if (a.type === 'allin') return T('全下（{0}）', L.maxTo);
  return `${L.isBet ? T('下注') : T('加注到')} ${a.amount}`;
}

if (typeof module !== 'undefined') module.exports = { RANKS, SEATS, STREET_NAMES, newGame, startHand, act, legal, best7, eval5, cmp, buildPots, promptFor, parseReply, describeAction, cardText, potTotal, canAct, inHand, equity, botDecide,
  normAct, trackAct, weakHand, noteHandEnd, showHand, grudges, readOf, memoryFor, contestedPot,
  blindAt, applyBlinds, tourLine, standings, tourneyResult, outsOf, coachMath, coachPrompt, parseCoach, startHandName, pairNote,
  STYLES, LEVELS, HAND_ORDER, handClass, handPct, actsOf, rangeOf, rangeEquity, strengthClass, hasDraw, styleDecide, oppRead, boardTexture, scareCard };
