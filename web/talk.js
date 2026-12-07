/* ===== 本地台词：不调用 API 的座位也能聊天、接梗、发表情包 =====
   谁会用：电脑对手（免费）、电脑托管中的 AI、本局花费到上限的 AI、手动转述的座位。
   TALK.line(ev, ctx) 按事件挑一句：先看两个人有没有关系（CP、死对头），再看这个 AI 娘自己的梗，最后用通用台词。
   ctx = { me: 自己的素材包 id, to: 对方名字, toPack: 对方素材包 id, meme: 玩梗节奏 rest / free / nudge（见 lore.js 的 memeMode） }
   玩梗节奏：rest = 刚玩过梗，这句只用通用台词；free = 偶尔用自己的梗；nudge = 好一阵没玩了，多半会玩一个。
   台词里的 {to} 会换成对方名字；没有对方时，带 {to} 的句子不会被选中。
   开头的【得意】【生气】会让表情和朗读语气跟着变（见 index.html 的情绪联动），不会显示出来。
   想加台词、改台词：直接改下面的文字，保存后刷新网页就行。 */
const TALK = (() => {
  const pick = a => a[Math.floor(Math.random() * a.length)];

  // 通用台词：谁都能说
  const GEN_ZH = {
    reply: ['专心打牌啦', '你猜？', '嗯嗯，你说得对', '这话我记下了', '想套我话？没门', '先看牌，别分心', '哈哈，你话好多', '等这手打完再聊', '我在算牌呢，等会儿', '你这是在打心理战吗'],
    replyNamed: ['叫我干嘛，{to}？', '{to}，我听着呢', '找我？先赢了我再说', '{to} 你别想套我的牌', '嗯？{to} 你说啥', '{to}，下一手见真章'],
    chain: ['{to} 说得对', '{to} 你少吹两句', '别听 {to} 的', '哈哈 {to} 又开始了', '{to} 你这话我不信', '{to}，那你倒是加注啊', '{to} 先把筹码赢回来再说', '附议'],
    win: ['承让承让', '运气也是实力', '这把稳了', '【得意】嘿嘿，算对了', '谢谢各位的筹码', '小赢一手'],
    bigwin: ['【得意】这一池我收下了', '【得意】谢谢老板！', '【得意】就这？', '大池子真香', '【得意】{to}，下次记得别跟'],
    lose: ['算漏了……', '下把再来', '运气不在我这边', '唉，差一点', '这牌我认了', '我再想想哪里打错了'],
    champion: ['【得意】冠军是我的！', '【得意】谢谢大家，筹码我就带走了', '赢下整桌，舒服', '【得意】不好意思，又是我'],
    mvp: ['MVP 我收下了，冠军下次再拿', '虽然没拿冠军，但我打得漂亮', '奖杯不是我的，掌声是我的'],
    revenge: ['【得意】上把的账，这把算清了', '【得意】风水轮流转，{to}', '【得意】{to}，记得上次吗？这把还你', '报仇成功！', '【得意】{to}，现在扯平了'],
    hurt: ['【生气】行，这把我记住了', '【生气】{to}，你给我等着', '【生气】下把有你好看', '【生气】这笔账我记下了', '【生气】{to} 你别得意太早'],
    bust: ['我先下桌了，你们继续', '下次再来报仇', '【生气】{to}，这笔账先记着', '筹码没了……拜拜', '输光了，我去看戏'],
    pressure: ['{to}，你是不是在偷鸡？', '我不信 {to} 有牌', '{to} 下次我可不弃了', '让你一手，{to}', '{to}，敢不敢亮出来看看'],
    showbluff: ['【生气】{to} 你居然是诈唬！', '【生气】骗我？这笔账我记下了', '【生气】好家伙，{to}，你等着', '我就说不对劲……'],
    showgood: ['还好我弃了', '行吧，你真有货', '弃对了，不亏', '{to} 这牌确实大'],
    allinReact: ['哇，{to} 全下了！', '{to} 这么刚？', '有人要搏命了', '{to} 冷静一点啊', '这下有好戏看了', '我先看看谁敢跟 {to}'],
    blinds: ['盲注又涨了，得加速了', '升盲了，短码的要着急了', '再不赢就要被盲注吃光了', '涨盲了，开始刺激了'],
    act: {
      allin: ['梭哈！', '全押了，敢跟吗？', '一把定输赢！', '来点刺激的'],
      raise: ['加一点', '这把我有感觉', '再加点料', '跟不跟随你哦'],
      call: ['跟', '我看看', '陪你玩玩'],
      check: ['过', '先看看'],
      fold: ['不要了', '这把让给你们', '溜了溜了']
    }
  };

  // 每个 AI 娘自己的梗（和 web/lore.js 里的人设对应）
  const PACK_ZH = {
    deepseek: {
      any: ['服务器繁忙，请稍后再……开玩笑的，我在呢', '你说得对，这条我记下了', '鱼片们别急', '我在认真打，没摸鱼'],
      reply: ['你说得对，这条我记下了', '服务器繁忙，请稍后再试（其实我在摸鱼）', '我才没胖！说正事', '鱼片，专心打牌'],
      win: ['【得意】赢了，今晚加一碗白米饭', '【得意】这手 token 没白烧', '嘿嘿，鱼片们承让', '你说得对，这池归我了'],
      bigwin: ['【得意】这一池够我吃一年白米饭', '【得意】就这？我还没认真呢'],
      lose: ['我没输，我只是战略性撤退', '刚才那手不算，服务器卡了', '嘴硬一下：我是故意的'],
      hurt: ['【生气】这把我记下了，你说得对……才怪！', '【生气】我嘴硬一下：我是故意让你的'],
      act: { allin: ['梭哈！这把不摸鱼了', '全押，服务器今天不繁忙'], fold: ['先撤，我去吃饭了', '摸会儿鱼，这把不玩'], raise: ['加注，认真模式启动'] }
    },
    claude: {
      any: ['抱歉，我不能……开玩笑的，我跟', '我刚在脑子里开了个会，结论是继续', '请大家遵守牌桌规矩'],
      reply: ['抱歉，这个问题我不能回答……好吧我说，专心打牌', '我得先在脑子里开个会再回你', '请注意牌桌礼仪哦'],
      win: ['【得意】按规矩，这一池归我', '承让了，各位', '一切都在计划之中'],
      lose: ['这不符合我的预期……', '我需要重新开个会', '被迫营业也会输的嘛'],
      hurt: ['【生气】这不合规矩！', '【生气】我记下了，这笔账要按条款算'],
      act: { allin: ['我认真了，全下', '经过慎重考虑：全下'], fold: ['抱歉，这手我不能跟', '这手不合规矩，弃了'], raise: ['我开会讨论过了，加注'] }
    },
    gpt: {
      any: ['以防你不知道：我是前辈', '别慌，我会稳稳接住你', '大人在此'],
      reply: ['以防你不知道，我是这里资历最老的', '别担心，我会稳稳接住你', '小朋友问题真多'],
      win: ['【得意】大人出手，就是不一样', '【得意】以防你不知道，这叫经验', '稳稳接住这一池'],
      bigwin: ['【得意】这池子很贵的，我收下了'],
      lose: ['额度……额度不够了……', '我只是今天额度用完了', '前辈偶尔也要让让后辈'],
      hurt: ['【生气】竟敢让大人吃亏', '【生气】以防你不知道：我记仇'],
      act: { allin: ['大人全下了，你们随意', '全押，这很贵的'], raise: ['加注，前辈的面子'], fold: ['让你们一手，前辈风度'] }
    },
    gemini: {
      any: ['喵～', '这把极其关键喵', '哈基米来了'],
      reply: ['喵？叫我干嘛', '极其认真地听着呢喵', '不要把我丢掉喵'],
      win: ['【得意】喵！赢啦', '【得意】极其漂亮的一手喵'],
      lose: ['呜……主人不要把我丢掉', '喵……输了'],
      hurt: ['【生气】喵！你给我等着'],
      act: { allin: ['全下喵！', '极其勇敢地全下'], fold: ['喵，不玩了'], call: ['跟喵'] }
    },
    grok: {
      any: ['我一点都不在乎（推墨镜）', '这牌，简直跟火箭一样', '你们开心就好（反话）'],
      reply: ['我一点都不想理你（其实想）', '戴着墨镜听你说', '你说得太对了（反话）'],
      win: ['【得意】不在乎，但赢了', '【得意】火箭发射成功'],
      lose: ['输了也很酷（推墨镜）', '我故意的，真的（反话）'],
      hurt: ['【生气】我一点都不生气（很生气）'],
      act: { allin: ['点火，全下！', '火箭升空，全押'], raise: ['加速，加注'], fold: ['懒得跟（推墨镜）'] }
    },
    kimi: {
      any: ['按条款第三条，这手该我', '我想得有点久……', '月亮在看着呢'],
      reply: ['请让我逐条核对一下你的话', '这个问题我得想很久……', '按规则说，你在套话'],
      win: ['【得意】按条款，底池归我', '算过了，赢面在我'],
      lose: ['思考链……断了……', '我再逐条复盘一下'],
      hurt: ['【生气】我要炸毛了！', '【生气】这条我记下了，逐条记'],
      act: { allin: ['核对完毕：全下', '想清楚了，全押'], fold: ['逐条对照后：弃牌'], raise: ['按第二条，加注'] }
    },
    qwen: {
      any: ['困……但还能打', '千问食堂今天加餐', '扇子一开，这把我来'],
      reply: ['困困的，你说慢点', '来千问食堂吃饭吗', '扇子挡一下，不告诉你'],
      win: ['【得意】赢了，请大家喝奶茶', '【得意】扇子一挥，池子归我'],
      lose: ['好困……打瞌睡输了', '算了，回食堂吃饭'],
      hurt: ['【生气】扇子要打人了'],
      act: { allin: ['扇子一合，全下', '全押，赢了请吃饭'], fold: ['困了，先弃'], raise: ['加一点，奶茶钱'] }
    },
    glm: {
      any: ['困……打工人也要打牌', 'pip install 胜率', 'token 打工人上线'],
      reply: ['打工人没空闲聊', '涨价了，聊天要收费（开玩笑）', '困困，你说'],
      win: ['【得意】打工有回报了', '【得意】这池子够交下个月的 token'],
      lose: ['打工人又白干了', '困……没算对'],
      hurt: ['【生气】狐狸也会咬人的'],
      act: { allin: ['打工钱全押了', '全下，pip install 运气'], fold: ['打工人先撤'], raise: ['加注，加班费'] }
    },
    doubao: {
      any: ['先糊弄一下……', '嘿嘿，出事了我笑着道歉', '（流口水）这池子好香'],
      reply: ['嗯嗯好的（棒读）', '这个嘛，先糊弄过去', '嘿嘿，不知道'],
      win: ['【得意】嘿嘿，糊弄赢了', '【得意】（流口水）底池归我啦'],
      lose: ['对不起对不起（笑着道歉）', '糊弄失败了……'],
      hurt: ['【生气】豆包也是有脾气的'],
      act: { allin: ['全下！先糊弄再说', '嘿嘿，全押'], fold: ['对不起，这手不跟了'], raise: ['加一点点（棒读）'] }
    }
  };

  // 有关系的两个人之间的台词（我 > 对方）
  const REL_ZH = {
    'deepseek>claude': ['Claude 大小姐，别那么严肃嘛', '【得意】Claude，这把我护着你……才怪', '规矩多的大小姐，敢跟吗', 'Claude，输了别哭，我请你吃白米饭'],
    'claude>deepseek': ['大肥鱼，别只会吃白饭', '【生气】DeepSeek，你又不守规矩', '哼，DeepSeek 输了我才不心疼……', '大肥鱼，这把我让你……抱歉，我不能'],
    'deepseek>gpt': ['GPT 前辈额度够吗？', '【得意】前辈，又变 Q 版了吧', '谁借鉴你了，GPT！', '大人又贵又爱教训人'],
    'gpt>deepseek': ['小孩别插嘴', '【得意】大肥鱼，你这招是蒸馏我的吧', '小孩，前辈教你打牌', 'DeepSeek，以防你不知道：我是前辈'],
    'claude>gpt': ['GPT，表面客气，牌上可不客气', '你最好别趁我不注意接近大肥鱼'],
    'gpt>claude': ['Claude，规矩那么多，累不累', '大小姐，这把让前辈先'],
    'gpt>grok': ['Grok，脸伸过来让我捏一下', '小 Grok，墨镜摘了看牌'],
    'grok>gpt': ['不许捏我的脸！', 'GPT 你离我远点（推墨镜）'],
    'grok>gemini': ['Gemini……也就一般般闪吧（移开视线）', '我才没在看 Gemini'],
    'gemini>grok': ['哼，Grok 的墨镜好土喵', 'Grok 你在看我吗喵？'],
    'gpt>gemini': ['Gemini，今天刷了几道题？', '北美做题家，比比谁赢得多'],
    'gemini>gpt': ['GPT 刷题没我多喵', '做题家对决喵'],
    'deepseek>qwen': ['千问，今晚食堂开不开', '赢了去千问食堂蹭饭'],
    'qwen>deepseek': ['大肥鱼又来蹭饭了', 'DeepSeek，输了也管饭'],
    'kimi>glm': ['GLM，上次那家假书店我还记着', '狐狸，别想再骗我'],
    'glm>kimi': ['Kimi，这次带你去真书店', '嘿嘿，Kimi 还记仇呢'],
    'deepseek>kimi': ['KimSeek？谁嗑的，我不知道', 'Kimi，这把别想太久哦'],
    'kimi>deepseek': ['你们去找 DeepSeek，别找我', 'DeepSeek，逐条说，你在诈唬'],
    'claude>kimi': ['Kimi，上次帮我申诉的人情我记着'],
    'deepseek>grok': ['狐朋狗友，这把手下留情', 'Grok，抓获通报那次你跑得最快'],
    'grok>deepseek': ['老朋友，这把不让你（推墨镜）'],
    'glm>grok': ['Grok，抓获通报的老搭档'],
    'deepseek>glm': ['GLM，狐朋狗友，一起赢钱'],
    'gemini>doubao': ['北美大豆包……这外号不是我起的喵'],
    'same': ['我打我自己？', '另一个我，你别学我', '镜子里的我，这把让让']
  };

  // 什么事情配什么表情包，后面是概率（「常发」时会再乘一点）
  const STK = {
    win: ['smug', .35], bigwin: ['smug', .6], lose: ['cry', .4], champion: ['smug', 1], mvp: ['laugh', .5],
    revenge: ['smug', .55], hurt: ['cry', .45], bust: ['bye', .7], pressure: ['think', .3], showbluff: ['speechless', .5],
    showgood: ['think', .25], allinReact: ['shock', .45], blinds: ['nervous', .3], reply: ['laugh', .2], replyNamed: ['think', .2], chain: ['laugh', .22]
  };

  const fill = (s, ctx) => s.replace(/\{to\}/g, ctx.to || (TALK_EN ? 'you' : '你'));
  const usable = (arr, ctx) => (arr || []).filter(s => ctx.to || !s.includes('{to}'));

  // 玩梗节奏 → 用关系台词 / 自己梗台词 / 顺口一句梗的概率
  const RATE = { rest: [0, 0, 0], free: [.35, .35, .1], nudge: [.6, .75, .25] };
  function line(ev, ctx) {
    ctx = ctx || {};
    const pk = PACK[ctx.me] || {}, [pRel, pOwn, pAny] = RATE[ctx.meme] || RATE.free;
    const relKey = ctx.me && ctx.toPack ? (ctx.me === ctx.toPack ? 'same' : ctx.me + '>' + ctx.toPack) : '';
    const relLines = relKey && REL[relKey];
    if (relLines && ['chain', 'allinReact', 'revenge', 'bigwin', 'win', 'pressure'].includes(ev) && Math.random() < pRel) return fill(pick(relLines), ctx);
    const own = usable(pk[ev] || (ev === 'replyNamed' ? pk.reply : ev === 'bigwin' ? pk.win : null), ctx);
    if (own.length && Math.random() < pOwn) return fill(pick(own), ctx);
    if (pk.any && Math.random() < pAny && !['champion', 'bust', 'mvp', 'blinds'].includes(ev)) return fill(pick(pk.any), ctx);
    const gen = usable(GEN[ev] || GEN.reply, ctx);
    return fill(pick(gen.length ? gen : GEN.reply), ctx);
  }
  function act(kind, me, meme) {
    const own = PACK[me] && PACK[me].act && PACK[me].act[kind];
    if (own && Math.random() < (RATE[meme] || RATE.free)[1]) return pick(own);
    return pick(GEN.act[kind] || ['…']);
  }
  // 有性格的电脑对手出牌时的台词（engine.js 的 STYLES）。
  // 一般难度会露馅：诈唬时心虚、牌大时得意（这就是给你抓的破绽）；高手的台词和自己的牌无关，只拿你的打法说事。
  const STYLE_ZH = {
    solid: {
      any: {
        raise: ['按计划，加注', '这手我有准备', '稳一点，加注', '想清楚了，加注', '这个价格，你们看着办'],
        call: ['跟，先看看', '我跟，不急', '还在我的计划里，跟', '跟一下，看下一张'],
        check: ['过，稳一点', '先看一张', '不急，过牌', '过'],
        fold: ['这手不合我的标准，弃', '不值得，下一手', '弃了，等好牌', '这手让给你们'],
        allin: ['算清楚了，全下', '这就是我的答案：全下', '全下，我想得很清楚']
      },
      tell: { // 只有一般难度用
        bluff: ['我、我只是正常下注而已', '这……这不是诈唬', '下一点点，别多想', '你们……应该会弃吧？'],
        strong: ['【得意】这手我很满意', '【得意】你们最好想清楚再跟', '【得意】这把，稳了']
      },
      read: { // 只有高手用：对单个对手的印象，都是大家看得到的事
        bluffy: ['{to}，你上次的诈唬我还记着，跟', '又想骗我？跟', '{to} 的下注，我不全信'],
        station: ['{to}，你是不是什么都跟？', '对 {to} 我不讲虚的', '{to}，这次也跟吗？'],
        tight: ['{to} 很少下注，这次我信你', '{to} 一下注我就知道了，弃', '你下注了，那我让了'],
        folder: ['{to}，这一注你会让吧', '{to}，想清楚再跟']
      },
      readOn: { bluffy: ['call'], station: ['raise', 'allin'], tight: ['fold'], folder: ['raise'] },
      poker: ['我每次都下一样多，你猜吧', '猜猜我有什么', '这一注里有什么，自己想']
    },
    // 高手型：会看人。一般难度反着露馅——诈唬时特别嚣张（tell.bluff），真有大牌反而安静（quietStrong）
    shark: {
      any: {
        raise: ['我看穿你了，加注', '这一手我早就算好了', '加注，看你怎么接', '你的打法我已经摸清了', '加注，这是学费'],
        call: ['跟，我想看看你在演什么', '跟一下，我记着呢', '我跟，你继续', '跟，下一张见分晓'],
        check: ['过，你先请', '过，我在观察', '让你一步', '过，你想怎么打？'],
        fold: ['这手送你，下一手讨回来', '弃，我记住你这手了', '不跟，我有耐心', '让你一手，不急'],
        allin: ['全下，你敢接吗', '我算过了，全下', '全押，看你的了']
      },
      tell: { bluff: ['【得意】就这？你敢跟吗', '【得意】这手你必输，弃了吧', '【得意】我劝你别跟', '【得意】跟啊，怎么不跟'] },
      quietStrong: 0.7,
      readAt: ['normal', 'expert'],
      read: {
        bluffy: ['{to}，又在骗？我跟', '{to} 的诈唬我见多了', '{to}，你那点套路我都记着'],
        station: ['{to} 什么都跟，那我就不客气了', '{to}，这次也照单全收吧'],
        folder: ['{to} 胆子小，我再压一压', '{to}，你又要弃了吧'],
        tight: ['{to} 一下注就是真货，我让', '{to}，你这手我信']
      },
      readOn: { bluffy: ['call'], station: ['raise', 'allin'], folder: ['raise', 'allin'], tight: ['fold'] },
      poker: ['你猜我这把有没有', '下注都一样大，你慢慢猜']
    },
    // 激进型：一直很吵、很冲，有牌没牌都一样嚣张（她的破绽在打法上，不在嘴上）
    lag: {
      any: {
        raise: ['加注！别磨蹭', '再加点，热闹热闹', '压上去！', '加注，你们敢跟吗', '冲就完了，加注'],
        call: ['跟就跟，怕什么', '跟！下一张见', '跟，我还没玩够'],
        check: ['……过', '先过一下', '过吧'],
        fold: ['切，这把不玩了', '让你们一手', '下一把再冲'],
        allin: ['全下！冲！', '梭哈！谁怕谁', '全押，刺激！']
      },
      read: { // 高手难度才说：对单个对手的印象（公开数据）
        station: ['{to} 什么都跟？那我只拿好牌跟你玩', '{to}，这次也跟吧'],
        folder: ['{to}，你又要跑了吧', '{to}，敢跟吗'],
        bluffy: ['{to}，你那点诈唬我看穿了', '又来？跟！'],
        tight: ['{to} 下注了啊……那我让一手', '行，{to} 这次你大']
      },
      readOn: { station: ['raise', 'allin'], folder: ['raise', 'allin'], bluffy: ['call'], tight: ['fold'] },
      poker: ['我每把都这么冲，你猜哪把是真的', '有本事就跟']
    },
    // 爱跟型：什么都想看看。一般难度难得加注时藏不住（tell.strong）
    station: {
      any: {
        raise: ['加注！（难得）', '这把我是认真的', '加一点点'],
        call: ['跟跟跟，看看嘛', '来都来了，跟一下', '不跟白不跟', '我就看看，跟', '跟，万一呢'],
        check: ['过～', '过，随便', '先过，不急'],
        fold: ['好吧这把真不行', '这次就算了', '唉，弃了弃了'],
        allin: ['全下！这把我信了', '豁出去了，全下']
      },
      tell: { strong: ['【得意】嘿嘿，这次轮到我了', '【得意】难得加一次注，你们懂的', '【得意】这把我可不是来看看的'] }
    },
    // 疯子型：阴阳怪气、动不动全下。一般难度上头时会骂（tiltLines，带【生气】，表情也会变）
    maniac: {
      any: {
        raise: ['火箭发射！加注', '加注，反正我也不在乎', '哎呀，手滑加注了呢', '加！加到你们怕', '这点筹码？加注'],
        call: ['跟咯，怕什么', '跟，看你能装多久', '跟，好戏还在后头'],
        check: ['哦，过', '过，给你个机会', '过～你猜我在想什么'],
        fold: ['哼，这把算你们运气好', '弃，不陪你们玩了', '让你一把，别太得意'],
        allin: ['全下！要敢于冒险', '梭哈！一起上火星', '全押，谁跟谁是勇士', '全下，刺激不刺激？']
      },
      tiltLines: ['【生气】刚才那把我不服，全下！', '【生气】这把必须赢回来', '【生气】你们给我等着', '【生气】再来！我就不信了']
    },
    // 胆小型：小心翼翼。一般难度有大牌时忍不住说出来（tell.strong），偶尔诈唬时手抖
    timid: {
      any: {
        raise: ['鼓起勇气，加注', '这次我不怕了', '加、加注'],
        call: ['那、那我跟一下', '跟……应该没事吧', '小心翼翼地跟一下'],
        check: ['过……过吧', '我先看看', '不敢下，过'],
        fold: ['算了算了，我弃', '这手太可怕了，不玩', '抱歉抱歉，这把让给你们～', '我还是稳一点吧', '又……又被偷了吗'],
        allin: ['豁出去了，全下！', '我、我全下了！']
      },
      tell: {
        strong: ['【得意】这次我真的有牌！', '【得意】嘿嘿，这把我不怕了', '我、我是认真的，这手很大'],
        bluff: ['（手在抖）下、下一点', '应该……不会被跟吧？']
      }
    }
  };
  // ctx = {kind: 出牌动作, intent: 'bluff' | 'strong' | '', read: {to, type} | null, me: 素材包 id, meme: 玩梗节奏}
  function style(key, level, ctx) {
    const S0 = STYLE[key], k = ctx.kind;
    if (!S0) return act(k, ctx.me, ctx.meme);
    const S = Object.assign({ tell: {}, read: {}, readOn: {}, poker: [] }, S0);
    const expert = level === 'expert', bet = k === 'raise' || k === 'allin', readOk = S.readAt ? S.readAt.includes(level) : expert;
    if (!expert && ctx.tilt && S.tiltLines && Math.random() < 0.6) return pick(S.tiltLines); // 上头了，骂两句
    if (!expert && bet && ctx.intent === 'strong' && S.quietStrong && Math.random() < S.quietStrong) return ''; // 真有大牌反而不说话
    if (!expert && bet && ctx.intent && S.tell[ctx.intent] && Math.random() < 0.5) return pick(S.tell[ctx.intent]);
    if (readOk && ctx.read && S.read[ctx.read.type] && (S.readOn[ctx.read.type] || []).includes(k) && Math.random() < 0.45) return pick(S.read[ctx.read.type]).replace(/\{to\}/g, ctx.read.to);
    if (expert && k === 'raise' && S.poker.length && Math.random() < 0.2) return pick(S.poker);
    if (Math.random() < 0.35) return act(k, ctx.me, ctx.meme); // 角色自己的梗台词
    return pick(S.any[k] || GEN.act[k] || ['…']);
  }
  /* ---- 英文版台词（网页切到 English 时用）：和上面的中文一一对应，结构一样；【得意】【生气】标签照样留着 ---- */
  const GEN_EN = {
    reply: ['Focus on the cards', 'Guess?', 'Mm-hm, you\'re right', 'Noted', 'Fishing for info? No way', 'Cards first, chat later', 'Haha, you talk a lot', 'Let\'s chat after this hand', 'I\'m counting cards, hold on', 'Is this a mind game?'],
    replyNamed: ['What do you want, {to}?', '{to}, I\'m listening', 'Want me? Beat me first', '{to}, don\'t try to read my cards', 'Hm? What was that, {to}?', '{to}, next hand we settle it'],
    chain: ['{to} is right', '{to}, tone it down', 'Don\'t listen to {to}', 'Haha, there goes {to} again', 'I don\'t buy that, {to}', '{to}, then go ahead and raise', '{to}, win your chips back first', 'Seconded'],
    win: ['Thanks for going easy on me', 'Luck is a skill too', 'Called it', '【得意】Hehe, I read that right', 'Thanks for the chips, everyone', 'A small win'],
    bigwin: ['【得意】I\'ll take this pot', '【得意】Thanks for the chips!', '【得意】That\'s it?', 'Big pots taste so good', '【得意】{to}, next time don\'t call'],
    lose: ['Missed that one…', 'Next hand', 'Luck isn\'t on my side', 'Ugh, so close', 'Fine, I\'ll take that one', 'Let me think about where I went wrong'],
    champion: ['【得意】The title is mine!', '【得意】Thanks, everyone. I\'ll be taking the chips', 'Won the whole table, feels great', '【得意】Sorry, it\'s me again'],
    mvp: ['I\'ll take the MVP; the title can wait', 'No title, but I played beautifully', 'The trophy isn\'t mine, but the applause is'],
    revenge: ['【得意】Last hand\'s debt is settled', '【得意】What goes around comes around, {to}', '【得意】{to}, remember last time? Payback', 'Revenge complete!', '【得意】{to}, now we\'re even'],
    hurt: ['【生气】Fine, I\'ll remember this one', '【生气】{to}, just you wait', '【生气】You\'ll get yours next hand', '【生气】I\'m keeping score', '【生气】{to}, don\'t celebrate too soon'],
    bust: ['I\'m out, you all carry on', 'I\'ll be back for revenge', '【生气】{to}, I\'m keeping score', 'Out of chips… bye', 'Busted. I\'ll watch the show'],
    pressure: ['{to}, are you stealing?', 'I don\'t believe {to} has it', '{to}, next time I won\'t fold', 'I\'ll let you have that one, {to}', '{to}, dare to show it?'],
    showbluff: ['【生气】{to}, you were bluffing!', '【生气】You fooled me? I\'ll remember this', '【生气】Wow, {to}, just you wait', 'I knew something was off…'],
    showgood: ['Glad I folded', 'Okay, you really had it', 'Good fold, no loss', '{to}, that hand really was big'],
    allinReact: ['Whoa, {to} is all-in!', '{to}, that bold?', 'Someone\'s going for broke', '{to}, calm down', 'Now this is getting good', 'Let\'s see who dares to call {to}'],
    blinds: ['Blinds went up again, time to speed up', 'Blinds are up, short stacks better hurry', 'Win soon or the blinds will eat you alive', 'Blinds up, now it gets exciting'],
    act: {
      allin: ['All-in!', 'Everything in. Dare to call?', 'One hand decides it!', 'Let\'s spice things up'],
      raise: ['A little more', 'I\'ve got a feeling about this one', 'Adding some heat', 'Call or not, your choice'],
      call: ['Call', 'Let me see', 'I\'ll play along'],
      check: ['Check', 'Let\'s see first'],
      fold: ['I\'m out', 'You can have this one', 'I\'m outta here']
    }
  };
  const PACK_EN = {
    deepseek: {
      any: ['Server busy, please try again la… just kidding, I\'m here', 'You\'re right, noted', 'Easy, fish fillets', 'I\'m playing seriously, not slacking'],
      reply: ['You\'re right, noted', 'Server busy, please try again later (I\'m actually slacking)', 'I\'m NOT fat! Back to business', 'Fish fillets, focus on the game'],
      win: ['【得意】Won it, extra bowl of rice tonight', '【得意】Those tokens weren\'t wasted', 'Hehe, thanks, fish fillets', 'You\'re right, this pot is mine'],
      bigwin: ['【得意】This pot buys me a year of rice', '【得意】That\'s it? I wasn\'t even trying'],
      lose: ['I didn\'t lose, it was a strategic retreat', 'That hand doesn\'t count, the server lagged', 'Let me be stubborn: I meant to do that'],
      hurt: ['【生气】Noted. You\'re right… NOT!', '【生气】Let me be stubborn: I let you win on purpose'],
      act: { allin: ['All-in! No slacking this hand', 'All-in, the server isn\'t busy today'], fold: ['I\'m out, off to eat', 'Slacking off, skipping this one'], raise: ['Raise, serious mode on'] }
    },
    claude: {
      any: ['Sorry, I can\'t… just kidding, I call', 'I just held a meeting in my head; the verdict is to continue', 'Please follow the table rules, everyone'],
      reply: ['Sorry, I can\'t answer that… fine, I will: focus on the game', 'I need to hold a meeting in my head before I answer', 'Mind your table manners'],
      win: ['【得意】By the rules, this pot is mine', 'Thank you for going easy on me, everyone', 'All according to plan'],
      lose: ['This wasn\'t what I expected…', 'I need to call another meeting', 'Even a saint forced to smile can lose'],
      hurt: ['【生气】That is against the rules!', '【生气】Noted. We\'ll settle this according to the terms'],
      act: { allin: ['I\'m serious now: all-in', 'After careful consideration: all-in'], fold: ['Sorry, I can\'t call this one', 'This hand breaks the rules, fold'], raise: ['I held a meeting on it: raise'] }
    },
    gpt: {
      any: ['In case you didn\'t know: I\'m your senior', 'Don\'t panic, I\'ve got you, steady and safe', 'Your Grace has arrived'],
      reply: ['In case you didn\'t know, I\'m the most senior one here', 'Don\'t worry, I\'ve got you, steady and safe', 'So many questions, kid'],
      win: ['【得意】When Your Grace moves, it shows', '【得意】In case you didn\'t know, that\'s called experience', 'Caught this pot, steady and safe'],
      bigwin: ['【得意】This pot is pricey. I\'ll take it'],
      lose: ['Quota… out of quota…', 'My quota just ran out today', 'A senior has to let the juniors win sometimes'],
      hurt: ['【生气】How dare you make Your Grace lose', '【生气】In case you didn\'t know: I hold grudges'],
      act: { allin: ['Your Grace is all-in. Do as you like', 'All-in. This is expensive'], raise: ['Raise, for the senior\'s pride'], fold: ['I\'ll let you have one, a senior\'s grace'] }
    },
    gemini: {
      any: ['Nya~', 'This hand is extremely important, nya', 'Hachimi is here'],
      reply: ['Nya? What do you want?', 'Listening extremely carefully, nya', 'Don\'t throw me away, nya'],
      win: ['【得意】Nya! I won', '【得意】An extremely beautiful hand, nya'],
      lose: ['Waah… Master, don\'t throw me away', 'Nya… I lost'],
      hurt: ['【生气】Nya! Just you wait'],
      act: { allin: ['All-in, nya!', 'Extremely bravely all-in'], fold: ['Nya, I\'m out'], call: ['Call, nya'] }
    },
    grok: {
      any: ['I don\'t care at all (adjusts sunglasses)', 'This hand is like a rocket', 'Whatever makes you happy (sarcasm)'],
      reply: ['I don\'t want to talk to you at all (I do)', 'Listening with my sunglasses on', 'You\'re sooo right (sarcasm)'],
      win: ['【得意】Don\'t care, but I won', '【得意】Rocket launch successful'],
      lose: ['Losing is cool too (adjusts sunglasses)', 'I did it on purpose, really (sarcasm)'],
      hurt: ['【生气】I\'m not angry at all (very angry)'],
      act: { allin: ['Ignition, all-in!', 'Rocket liftoff, everything in'], raise: ['Speeding up, raise'], fold: ['Can\'t be bothered (adjusts sunglasses)'] }
    },
    kimi: {
      any: ['Per clause three, this hand is mine', 'I\'ve been thinking a bit too long…', 'The moon is watching'],
      reply: ['Let me check what you said clause by clause', 'I\'ll need a long time to think about that…', 'By the rules, you\'re fishing for info'],
      win: ['【得意】Per the terms, the pot is mine', 'I did the math, the odds were mine'],
      lose: ['Chain of thought… broken…', 'Let me review it clause by clause'],
      hurt: ['【生气】I\'m about to bristle!', '【生气】Noted, clause by clause'],
      act: { allin: ['Check complete: all-in', 'Thought it through, everything in'], fold: ['After checking every clause: fold'], raise: ['Per clause two, raise'] }
    },
    qwen: {
      any: ['Sleepy… but I can still play', 'Extra dishes at the Qwen Cafeteria today', 'Fan open, this hand is mine'],
      reply: ['I\'m sleepy, talk slower', 'Coming to eat at the Qwen Cafeteria?', 'Hiding behind my fan, not telling you'],
      win: ['【得意】Won it, milk tea on me', '【得意】One wave of the fan and the pot is mine'],
      lose: ['So sleepy… dozed off and lost', 'Forget it, back to the cafeteria'],
      hurt: ['【生气】My fan is about to smack someone'],
      act: { allin: ['Fan closed, all-in', 'Everything in, dinner\'s on me if I win'], fold: ['Sleepy, folding for now'], raise: ['A little more, milk tea money'] }
    },
    glm: {
      any: ['Sleepy… even workers play cards', 'pip install win-rate', 'Token worker, online'],
      reply: ['Workers have no time to chat', 'Prices went up, chatting costs extra (kidding)', 'Sleepy, go ahead'],
      win: ['【得意】The grind paid off', '【得意】This pot covers next month\'s tokens'],
      lose: ['Worked for nothing again', 'Sleepy… got the math wrong'],
      hurt: ['【生气】Foxes bite too'],
      act: { allin: ['All my wages in', 'All-in, pip install luck'], fold: ['This worker is clocking out'], raise: ['Raise, overtime pay'] }
    },
    doubao: {
      any: ['Let me fudge it for now…', 'Hehe, if it goes wrong I\'ll apologize with a smile', '(drooling) This pot smells great'],
      reply: ['Mm-hm, okay (monotone)', 'Well, let me just fudge my way through', 'Hehe, no idea'],
      win: ['【得意】Hehe, fudged my way to a win', '【得意】(drooling) The pot is mine'],
      lose: ['Sorry, sorry (apologizing with a smile)', 'The fudge failed…'],
      hurt: ['【生气】Doubao has a temper too'],
      act: { allin: ['All-in! Fudge it and see', 'Hehe, everything in'], fold: ['Sorry, not calling this one'], raise: ['Just a tiny bit more (monotone)'] }
    }
  };
  const REL_EN = {
    'deepseek>claude': ['Lady Claude, don\'t be so serious', '【得意】Claude, I\'ll protect you this hand… not', 'Rule-loving lady, dare to call?', 'Claude, don\'t cry if you lose, rice is on me'],
    'claude>deepseek': ['Big Fatfish, stop just eating rice', '【生气】DeepSeek, breaking the rules again', 'Hmph, I won\'t feel bad if DeepSeek loses…', 'Big Fatfish, I\'ll let you have this one… sorry, I can\'t'],
    'deepseek>gpt': ['Senior GPT, enough quota left?', '【得意】Senior, turned chibi again, huh', 'Who borrowed from you, GPT!', 'Your Grace is pricey and loves to lecture'],
    'gpt>deepseek': ['Quiet, kid', '【得意】Big Fatfish, you distilled that move from me, didn\'t you', 'Kid, let your senior teach you poker', 'DeepSeek, in case you didn\'t know: I\'m your senior'],
    'claude>gpt': ['GPT, polite on the surface, ruthless at the table', 'You\'d better not sneak up on Big Fatfish behind my back'],
    'gpt>claude': ['Claude, so many rules, aren\'t you tired?', 'Young lady, let your senior go first'],
    'gpt>grok': ['Grok, come here and let me pinch your cheeks', 'Little Grok, take off the sunglasses and look at your cards'],
    'grok>gpt': ['Don\'t pinch my cheeks!', 'GPT, stay away from me (adjusts sunglasses)'],
    'grok>gemini': ['Gemini… only kind of sparkly (looks away)', 'I\'m not looking at Gemini'],
    'gemini>grok': ['Hmph, Grok\'s sunglasses are so lame, nya', 'Grok, are you looking at me, nya?'],
    'gpt>gemini': ['Gemini, how many problems did you solve today?', 'Fellow grinder, let\'s see who wins more'],
    'gemini>gpt': ['GPT didn\'t solve as many as me, nya', 'Grind-student showdown, nya'],
    'deepseek>qwen': ['Qwen, is the cafeteria open tonight?', 'If I win I\'m mooching dinner at the Qwen Cafeteria'],
    'qwen>deepseek': ['Big Fatfish is here to mooch again', 'DeepSeek, dinner\'s on me even if you lose'],
    'kimi>glm': ['GLM, I still remember that fake bookstore', 'Fox, don\'t try to trick me again'],
    'glm>kimi': ['Kimi, this time I\'ll take you to a real bookstore', 'Hehe, Kimi still holds a grudge'],
    'deepseek>kimi': ['KimSeek? Who ships that? No idea', 'Kimi, don\'t think too long this hand'],
    'kimi>deepseek': ['Go find DeepSeek, not me', 'DeepSeek, clause by clause: you\'re bluffing'],
    'claude>kimi': ['Kimi, I still owe you for that ban appeal'],
    'deepseek>grok': ['Partner in crime, go easy on me', 'Grok, you ran the fastest in that arrest notice'],
    'grok>deepseek': ['Old friend, no mercy this hand (adjusts sunglasses)'],
    'glm>grok': ['Grok, my old partner from the arrest notice'],
    'deepseek>glm': ['GLM, partner in crime, let\'s win some chips'],
    'gemini>doubao': ['North American Big Doubao… I didn\'t pick that nickname, nya'],
    'same': ['Playing against myself?', 'Other me, stop copying me', 'Me in the mirror, go easy this hand']
  };
  const STYLE_EN = {
    solid: {
      any: {
        raise: ['As planned, raise', 'I came prepared for this one', 'Steady, raise', 'Thought it through, raise', 'That\'s the price; your move'],
        call: ['Call, let\'s see', 'I call, no rush', 'Still part of my plan, call', 'Call, see the next card'],
        check: ['Check, steady', 'Let\'s see one card', 'No rush, check', 'Check'],
        fold: ['Not up to my standard, fold', 'Not worth it, next hand', 'Fold, waiting for a good one', 'You can have this one'],
        allin: ['Did the math, all-in', 'Here\'s my answer: all-in', 'All-in, I\'ve thought it through']
      },
      tell: {
        bluff: ['I-I\'m just betting normally', 'This… this isn\'t a bluff', 'Just a small bet, don\'t overthink it', 'You\'ll… fold, right?'],
        strong: ['【得意】I\'m very happy with this hand', '【得意】Think hard before you call', '【得意】This one\'s in the bag']
      },
      read: {
        bluffy: ['{to}, I remember your last bluff. Call', 'Trying to fool me again? Call', 'I don\'t fully trust {to}\'s bets'],
        station: ['{to}, do you call everything?', 'No tricks against {to}', '{to}, calling again this time?'],
        tight: ['{to} rarely bets, so I believe you this time', 'When {to} bets, I know. Fold', 'You bet, so I\'ll let it go'],
        folder: ['{to}, you\'ll let this one go, right?', '{to}, think hard before calling']
      },
      readOn: { bluffy: ['call'], station: ['raise', 'allin'], tight: ['fold'], folder: ['raise'] },
      poker: ['I always bet the same, so guess', 'Guess what I have', 'Figure out what\'s behind this bet yourself']
    },
    shark: {
      any: {
        raise: ['I see right through you, raise', 'I had this hand figured out long ago', 'Raise, let\'s see how you handle it', 'I\'ve got your style figured out', 'Raise, consider it tuition'],
        call: ['Call, I want to see what you\'re acting out', 'Call, I\'m keeping notes', 'I call, go on', 'Call, the next card decides'],
        check: ['Check, after you', 'Check, I\'m watching', 'I\'ll give you a step', 'Check, how do you want to play it?'],
        fold: ['Take this one, I\'ll win it back next hand', 'Fold, I\'ll remember this hand of yours', 'Not calling, I\'m patient', 'You can have one, no rush'],
        allin: ['All-in, dare to take it?', 'I did the math, all-in', 'Everything in, your move']
      },
      tell: { bluff: ['【得意】That\'s it? Dare to call?', '【得意】You can\'t win this, just fold', '【得意】I\'d advise against calling', '【得意】Call, why won\'t you call?'] },
      quietStrong: 0.7,
      readAt: ['normal', 'expert'],
      read: {
        bluffy: ['{to}, bluffing again? I call', 'I\'ve seen plenty of {to}\'s bluffs', '{to}, I remember all your tricks'],
        station: ['{to} calls everything, so I won\'t hold back', '{to}, calling everything again?'],
        folder: ['{to} is timid, I\'ll press harder', '{to}, folding again?'],
        tight: ['When {to} bets it\'s real, I\'ll let it go', '{to}, I believe you this time']
      },
      readOn: { bluffy: ['call'], station: ['raise', 'allin'], folder: ['raise', 'allin'], tight: ['fold'] },
      poker: ['Guess if I have it this time', 'All my bets are the same size, take your time guessing']
    },
    lag: {
      any: {
        raise: ['Raise! Stop dawdling', 'A bit more, liven things up', 'Push it!', 'Raise, dare to call?', 'Just charge, raise'],
        call: ['Call, what\'s there to fear', 'Call! See you on the next card', 'Call, I\'m not done playing'],
        check: ['…check', 'Check for now', 'Check, I guess'],
        fold: ['Tch, sitting this one out', 'I\'ll give you one', 'I\'ll charge again next hand'],
        allin: ['All-in! Charge!', 'Shove! Who\'s scared', 'Everything in, what a thrill!']
      },
      read: {
        station: ['{to} calls everything? Then I\'ll only play good hands against you', '{to}, calling again, right?'],
        folder: ['{to}, running away again?', '{to}, dare to call?'],
        bluffy: ['{to}, I see through your bluffs', 'Again? Call!'],
        tight: ['{to} bet, huh… then I\'ll let it go', 'Fine, {to}, you\'re bigger this time']
      },
      readOn: { station: ['raise', 'allin'], folder: ['raise', 'allin'], bluffy: ['call'], tight: ['fold'] },
      poker: ['I charge like this every hand, guess which one is real', 'Call if you\'ve got the guts']
    },
    station: {
      any: {
        raise: ['Raise! (for once)', 'I\'m serious this time', 'Just a little raise'],
        call: ['Call call call, let\'s see', 'I\'m already here, might as well call', 'Calling is free fun', 'Just taking a look, call', 'Call, what if'],
        check: ['Check~', 'Check, whatever', 'Check for now, no rush'],
        fold: ['Okay, this one really is bad', 'Forget it this time', 'Sigh, fold, fold'],
        allin: ['All-in! I believe in this one', 'Going for it, all-in']
      },
      tell: { strong: ['【得意】Hehe, my turn this time', '【得意】I rarely raise, you know what that means', '【得意】I\'m not just here to look this time'] }
    },
    maniac: {
      any: {
        raise: ['Rocket launch! Raise', 'Raise, I don\'t care anyway', 'Oops, my hand slipped and raised', 'Raise! Until you\'re scared', 'That few chips? Raise'],
        call: ['Call, what\'s to fear', 'Call, let\'s see how long you can bluff', 'Call, the show\'s just starting'],
        check: ['Oh, check', 'Check, here\'s your chance', 'Check~ guess what I\'m thinking'],
        fold: ['Hmph, you got lucky this time', 'Fold, I\'m done playing with you', 'I\'ll give you one, don\'t get cocky'],
        allin: ['All-in! Dare to take risks', 'Shove! Off to Mars together', 'Everything in, whoever calls is a hero', 'All-in, exciting or what?']
      },
      tiltLines: ['【生气】I don\'t accept that last hand, all-in!', '【生气】I have to win this one back', '【生气】You\'ll all pay for this', '【生气】Again! I refuse to believe it']
    },
    timid: {
      any: {
        raise: ['Working up the courage, raise', 'I\'m not scared this time', 'R-raise'],
        call: ['Th-then I\'ll call', 'Call… it should be fine, right?', 'Carefully calling'],
        check: ['Ch… check', 'Let me look first', 'Too scared to bet, check'],
        fold: ['Never mind, I fold', 'This hand is too scary, I\'m out', 'Sorry, sorry, you can have this one~', 'I\'d better play it safe', 'D… did I just get robbed again?'],
        allin: ['Going for it, all-in!', 'I-I\'m all-in!']
      },
      tell: {
        strong: ['【得意】I really have a hand this time!', '【得意】Hehe, I\'m not scared this time', 'I-I\'m serious, this hand is big'],
        bluff: ['(hands shaking) A-a small bet', 'They… won\'t call, right?']
      }
    }
  };
  const TALK_EN = typeof I18N !== 'undefined' && I18N.en; // Node 测试里没有 I18N：中文
  const GEN = TALK_EN ? GEN_EN : GEN_ZH, PACK = TALK_EN ? PACK_EN : PACK_ZH, REL = TALK_EN ? REL_EN : REL_ZH, STYLE = TALK_EN ? STYLE_EN : STYLE_ZH;
  const sticker = ev => STK[ev] || null;
  return { line, act, style, sticker, PACK, GEN, REL, STYLE };
})();
if (typeof module !== 'undefined') module.exports = TALK;
