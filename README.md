# AI Texas Hold'em · Local Edition

**English** | [中文](#中文说明)

Play Texas Hold'em on your own computer against large language models: GPT, Claude, Gemini, DeepSeek, Grok, Kimi, Qwen, GLM and more (2–6 players at a table). Or skip your seat and just watch the AIs play each other. Every AI is an anime-style "AI girl" sitting at the table: they trash-talk in the group chat, send stickers, crack in-jokes, hold grudges and read their lines aloud. No API key? No problem: the built-in computer opponents are free and work offline.

> The game's interface is in **Simplified Chinese**.

> **Unofficial fan project.** It is not affiliated with or endorsed by OpenAI, Anthropic, Google, DeepSeek, xAI, Moonshot AI, Alibaba, Zhipu AI, ByteDance or any other company. The in-jokes come from fan culture and are not real events. For personal entertainment and learning only. No real money is involved.

![The table: AI girls trash-talk in speech bubbles and the group chat, with stickers](docs/screenshot-table.jpg)

![Highlight moment: a full house wins and a holographic card pops up while the chat keeps going](docs/screenshot-highlight.jpg)

<sub>Screenshots show the game with character art added locally (fan art based on designs by ZipZipPipe; DeepSeek's whale maid is based on 上善无形's design, CC BY-NC-SA 4.0). The art files themselves are not included in this repository. See [Credits](#credits).</sub>

## Features

- **Full Texas Hold'em rules**: cash games and tournaments (blinds rise on a schedule, with rankings and awards), side pots, the short all-in rule, undo, automatic next hand, and autosave so you can resume later.
- **Plug in any LLM**: OpenAI-compatible and Anthropic APIs (DeepSeek, Qwen, Kimi, GLM, Doubao, SiliconFlow, OpenRouter, local models via Ollama, and more). Chat-only AIs without an API can play through "manual relay": you copy the prompt over and paste the reply back.
- **Free computer opponents**: 6 personalities (solid, shark, aggressive, timid, calling station, maniac), each with a Normal and an Expert level. They only use their own hole cards and public information. No peeking.
- **AI girls**: portraits with expression variants, group chat, stickers, per-character personas and running jokes, grudges, mood-matched expressions and voice, text-to-speech with a different voice per character, and push-to-talk voice chat.
- **Coach mode**: on your turn, see your hand, outs, win probability and pot odds; optionally add an AI advisor who whispers suggestions only to you.
- **Cost control**: every call's tokens and cost are tracked, and you can set a budget. If an API fails or the budget runs out, a computer player takes over that seat so the game never stalls.
- **Look and feel**: 3 scenes, 5 table felts, a dark casino-style interface, and background music and sound effects synthesized live in the browser. No audio files.
- **中文 / English**: switch the whole game between Chinese and English with one button in the top bar: interface, AI prompts, game log, coach, awards, the computer opponents' lines, personas and memes, and the read-aloud voices.
- **Zero dependencies**: `server.py` uses only the Python standard library. The front end is plain HTML + JavaScript: no npm, no pip, no CDN. It opens even when you're offline.

## Quick start

1. Install [Python 3](https://www.python.org/downloads/) (3.8 or newer). On Windows, tick "Add python.exe to PATH" during installation.
2. Download this repository (**Code → Download ZIP**) and unzip it.
3. Double-click `start.bat` (Windows) or `start.command` (macOS). Your browser opens `http://127.0.0.1:8765/`. Microsoft Edge is recommended because it has the best Chinese voices and speech recognition. Keep the black console window open while you play.
4. Type a name in 「你的名字」 (Your name) and click 「开局」 (Start). Without any API key, your opponents are computer-controlled AI girls, so you can play right away.
5. To play against real LLMs, open 「对手名册」 (Roster), enter a platform's API key, pick a model, click 「测试连接」 (Test connection) and 「保存」 (Save), then start a game.

## Privacy and security

- API keys are stored only in `config.json` on your computer (created on first launch). The browser never receives them and they are never written to logs. `config.json` is listed in `.gitignore`.
- The server listens on `127.0.0.1` only, so other devices on your network can't connect. It also checks the `Host` and `Origin` of every request, so other websites can't call it while pretending to be your own page.
- If you publish your own changes, never upload `config.json`, `saves/` (saved games contain every player's hole cards) or `.tts-cache/`.

## Character art

To respect the original artists' copyright, **this repository does not include the character portrait or sticker image files** (the screenshots above only show what the game looks like once you add art). Each character folder only has a `pack.json` (name, personality, credits, framing). Without images, each seat shows a silhouette in the character's color and stickers show as text cards. The game is fully playable either way. To add art:

- Use the prompts in `提示词.md` to generate portraits, expression variants, sticker sheets and avatars with an image AI, then upload them on the 「角色素材」 (Character assets) page. The game removes white backgrounds and crops automatically.
- Or import the [ai-girls asset collection](https://github.com/shuaizenge/ai-girls) at the bottom of the 「角色素材」 page.
- File names and sizes are listed in `web/assets/characters/README.md`. Images stay on your computer. `.gitignore` excludes them.

## Credits

- Character designs: ZipZipPipe (Pixiv 《AI娘化》 / Bilibili 《大AI和小AI们》). Asset collection: [ai-girls](https://github.com/shuaizenge/ai-girls). The DeepSeek whale-maid design is based on 上善无形's original whale girl (CC BY-NC-SA 4.0).
- DeepSeek's "大肥鱼" community voice: Esmerubphire / FeiyuVoice, original audio by Bilibili creator 星落落_oi. No commercial license; personal, non-commercial use only.
- If you use someone else's design, credit the original author in the 「署名」 (Credit) field on the 「角色素材」 page, and keep it personal and non-commercial.

# User guide

## Playing for the first time

1. Unzip the download and open the game folder. On Windows, double-click `start.bat`; on macOS, double-click `start.command`. You need Python 3. If you don't have it, download it from [python.org](https://www.python.org/downloads/). On Windows, tick "Add python.exe to PATH" during installation.
2. Keep the black console window open. If the browser doesn't open by itself, copy the address shown in the console into your browser (by default `http://127.0.0.1:8765/`).
3. Open 「角色素材」 (Character assets) and pick GPT, DeepSeek, Claude, Gemini, Grok, Kimi, Qwen or GLM. Once you've added art (see "Character art" above), 「动作预览」 (Motion preview) shows blinking, talking and the table animations. Browsing assets doesn't need an API key.
4. To start a game, set up your opponents in 「对手名册」 (Roster), then go back to 「牌桌」 (Table) and click 「开局」 (Start). On your turn you can check, call, raise or fold.
   - If your screen is short and the action buttons would be off-screen, they float at the bottom of the window, so you never have to scroll.
   - On phones and narrow screens, the action area sits right below the table (the chat moves below it), and the page scrolls a little on your turn so the buttons are visible.
   - If someone goes all-in for less than a full raise, the official rule applies: players who have already acted this round can only call or fold, not re-raise.
   - After a hand ends, the next hand is dealt automatically after a few seconds. You can turn this off with 「我在桌上时也自动发下一手」 (Auto-deal when I'm seated) on the start page. To take a longer look, click 「先别发」 (Hold), then click 「发下一手」 (Next hand) when you're ready.

On first launch, the roster already lists eight opponents with art. Edit the ones you want at the table: enter that platform's API key, click 「获取模型列表」 (Fetch model list) to pick a model, then click 「测试连接」 (Test connection) and 「保存」 (Save). If a platform doesn't return a model list, copy a model name from its console. Back on the table, select your opponents and click 「开局」. You only need to set up the opponents you want this time.

「角色形象」 (Character look) matches characters to platforms automatically, giving each model its character's seated poses, chat avatar and animated stickers. If you use OpenRouter or a custom endpoint, pick the character yourself under 「角色形象」. If someone is missing from your roster, click 「添加对手」 (Add opponent) and choose the platform.

**You can play without any key.** When starting a game, choose an opponent such as 「DeepSeek · 电脑代打」 (DeepSeek, played by the computer). The AI girl still sits at the table with her look, voice and in-jokes, but her moves and chat come from the computer, with no API calls. If no API is set up, the default opponents are DeepSeek, Claude and GPT played by the computer. See "Computer opponents" below.

Chat subscriptions such as ChatGPT Plus or Gemini Advanced don't include API access; APIs are paid for separately on each platform. If you don't want to pay for an API, use manual relay: choose 「手动转述（网页版 AI）」 (Manual relay, chat-app AI). On its turn, copy the game prompt, ask your chat app, and paste the reply back into the game. The built-in 「网页版ChatGPT」 (ChatGPT web) opponent uses the GPT character by default; you can change her look in the roster, and saving updates the current table.

## Language (中文 / English)

Click **English** in the top bar (it shows **中文** in English mode) to switch languages. The page reloads and your current game carries on.

- Everything switches: buttons and menus, the prompts sent to the AIs (they reply in English), the hand log, the coach, the awards, the computer opponents' pre-written lines, and each AI girl's persona and memes. Seat names become Qwen / GLM / Doubao.
- Read-aloud uses English Edge voices, and voice chat listens for English. DeepSeek's "大肥鱼" community voice only speaks Chinese, so in English mode she uses an English Edge voice.
- What was already said or logged stays in the language it was written in. Names and personas you typed into the roster stay as you wrote them.
- The choice is saved in the browser (`localStorage['ai-poker-lang']`).

## Saves and resuming

The game saves automatically; there is no save button. Close the page, close the console window, even shut down your computer, and you can carry on next time.
- Every move is saved in the browser and in `saves/autosave.json` in the game folder (saved right after each hand, and once more when you close the page).
- Open the game in the same browser and you're back at the table, at the same move. If it was an AI's turn, she keeps thinking.
- If the browser doesn't have the game (for example, you switched browsers, cleared browser data, or opened a second console window while the first was still running), the start page shows 「上一局还没打完」 (Last game unfinished) with the hand number, who's left and their chips. Click 「继续上一局」 (Continue last game) to go back.
- Clicked 「新开一局」 (New game) by mistake? No problem: the start page still offers 「继续上一局」. The save is only replaced once you actually start a new game.
- If you don't want it any more, click 「不要了」 (Discard) twice (the double click prevents accidents) and the save is deleted. Finished games (only one player left) aren't offered for resuming.
- Double-clicking `start.bat` while an earlier console window is still running no longer opens a second table on another port; it opens the one that's already running. A different port counts as a different website to the browser, which was the usual cause of "my last game disappeared".
- Saves stay on your computer and are never uploaded. They contain everyone's hole cards, so don't show them to people you play against.

## Where to get an API key

| Platform | Get a key | Proxy needed from mainland China? | Notes |
|---|---|---|---|
| DeepSeek | https://platform.deepseek.com/api_keys | No | **Recommended first choice**: direct connection, cheap |
| Qwen (Alibaba Cloud Bailian) | https://bailian.console.aliyun.com/ | No | |
| Kimi | https://platform.kimi.com/ | No | |
| Zhipu GLM | https://open.bigmodel.cn/ | No | |
| Doubao (Volcengine Ark) | https://console.volcengine.com/ark | No | Use the model ID from the Ark console as the model name |
| SiliconFlow | https://cloud.siliconflow.cn/ | No | One key for many open-source models |
| Gemini | https://aistudio.google.com/apikey | Yes | Has a free tier |
| OpenAI (GPT) | https://platform.openai.com/api-keys | Yes | Top up with a foreign-currency card |
| Claude | https://console.anthropic.com/ | Yes | Top up with a foreign-currency card |
| xAI (Grok) | https://console.x.ai/ | Yes | |
| OpenRouter | https://openrouter.ai/keys | Yes | One key for hundreds of models |
| Ollama (local models) | https://ollama.com/download | No | Free, no key needed; 7–8B models suit an 8 GB GPU |

Model names change often. In the editor, click 「获取模型列表」 to see which models your key can use right now, and pick one.

## Changing or adding opponents

「对手名册」 (Roster) → 「添加对手」 (Add opponent) → choose the platform → enter the key → click 「获取模型列表」 and pick a model → 「测试连接」 → 「保存」. From then on you can choose it when starting a game.

- **Playing style**: you can give each AI a one-line persona, for example "very aggressive, loves to bluff, likes to taunt opponents". It follows it both in play and in its lines.
- **The same model can sit at the table twice** and play against itself.
- **Spectator mode**: untick 「我也上桌」 (I'm playing too) when starting, and watch the AIs play each other. You can turn on god view to see everyone's hole cards. After each hand you can read what every AI was thinking.

## Tournament mode

When starting a game, set 「比赛形式」 (Format) to 「锦标赛：会升盲」 (Tournament: rising blinds) and choose the blind speed: fast (every 5 hands), standard (every 8 hands) or slow (every 12 hands).
- Blinds go up level by level, for example 10/20 → 15/30 → 20/40 → 30/60 → 40/80…. Lose all your chips and you're out; the last player standing wins.
- The top-left corner of the table shows the current level, the blinds and when they rise next; the chat announces each increase. The AIs' prompts include the tournament status too, so short stacks know to hurry.
- In simulations with computer opponents, a 4–6 player table finishes in about 20–60 hands (faster blinds, shorter games). Real AIs play differently, so your results will vary. For a quicker game, use a smaller starting stack.
- Once you're knocked out, the game switches to spectator mode: auto-dealing, with everyone's cards visible. To stop the remaining APIs from spending money, set them to 「改为托管」 (Switch to computer) in the spend table.
- **At the end** (the same applies to a cash game that runs down to one player) you see:
  - **Rankings**: the champion, and for everyone else the hand they were knocked out on and by whom.
  - **MVP**: scored on knockouts, bluffs caught, bluffs shown, steals, river comebacks, pots won, finishing place and the biggest pot of the game, with the reasons written out. Not necessarily the champion.
  - **Fun awards**: 🔪 Top eliminator, 🎭 Bluff king, 🕵️ Bluff catcher, 🪨 Steadiest rock, 📞 Calling station, 😭 Unluckiest player (only given when someone qualifies).
  - **Highlights**: the biggest pot, the best hand, and the weightiest events from 「她们记住的事」 (What they remember).
- If the MVP is an API opponent who didn't win, she gives a short speech.
- Each game's result is saved in the browser (up to 100 games) for a future stats page.
- 「同样阵容再来一局」 (Rematch with the same players) restarts from the starting blinds.

## Coach mode (learn while you play)

The 「教练」 (Coach) setting on the start page defaults to 「只算牌（免费）」 (Math only, free). On your turn, a 「🎓 教练」 box appears below the action buttons. **Only you can see it.**
- **Your hand**: before the flop it tells you what your starting hand is and how strong it is (for example "87 offsuit connectors, a weak-ish starting hand"); after the flop it tells you what you've made, including top pair, bottom pair, an overpair, or a pair on the board that everyone shares.
- **Draws and outs**: when you're one card from a flush or straight, it tells you how many cards improve you and your chances on the next card and by the river, and teaches the rule of thumb "outs × 4 on the flop, outs × 2 on the turn".
- **Win probability**: estimated as if opponents hold random cards, so treat it as a guide. When someone bets big, their cards are usually better than random.
- **Pot odds**: when you face a bet, it tells you the minimum win probability that makes calling worthwhile (call ÷ pot after calling).
- **Suggestion**: check, bet, call or fold, with the reason. It uses the same math as the computer opponents.
- 「关掉」 (Close) in the corner hides the box; 「🎓 打开教练」 (Open coach) brings it back.

**AI advisor (costs API money)**: set 「教练」 to 「+AI 军师（花钱）」 (+AI advisor, paid) and pick an AI with a working API. She sits behind you, sees your hole cards and the public table information, and whispers advice in her own persona ("Suggestion: call / Reason: …"), ending with a Hold'em tip.
- She's only asked when you click 「🤫 问问她」 (Ask her), one API call each time. Tick 「每次轮到我都自动问军师」 (Ask the advisor automatically on every turn) to ask on every move, which costs more.
- Her advice appears only in the coach box, never in the chat. She is asked separately from the opponents, so even if the advisor and an opponent use the same model, your cards are never passed to the opponent.
- The advisor has her own row in the 「API 用量与花费」 (API usage and cost) table (🎓 军师) and counts toward the per-game budget; once the budget is used up you can't ask her any more.

## Computer opponents (free)

Choose them in the opponent dropdown when starting a game:
- **AI girl, played by the computer**: for example 「DeepSeek · 电脑代打」 or 「Claude · 电脑代打」. No API key needed. She brings her art, stickers, voice and online persona, plays with the personality you choose for her (see "Personalities" below), and her moves and chat come from the computer. Any roster character marked 「缺 API Key」 (Missing API key) can join this way.
- **Computer AI, random AI girl**: 「电脑 AI · 随机一位 AI 娘」 picks a random AI girl who isn't already at the table. The 「+ 加一个电脑对手（免费）」 (+ Add a computer opponent, free) button adds one of these.
- Computer opponents are a program built into the game. They call no APIs, cost nothing, and need no key or internet. They play by "estimated win probability + pot odds", and the reason for every move appears in 「AI 们当时的想法」 (What the AIs were thinking), which is a good way to learn.
- **Personalities**: next to each opponent's dropdown on the start page there's a 「性格」 (Personality) box with the 6 personalities below. The default is 「随机性格」 (Random), with no repeats at the same table when possible; 「简单电脑」 (Simple computer) is the original old play style. Personalities aren't tied to characters: the same character can be solid this game and a maniac the next. A computer opponent's name plate shows a small personality badge; hover over it for a description. 「电脑对手难度」 (Computer difficulty) on the start page is either 「一般」 (Normal) or 「高手」 (Expert); with Expert, the badge says 「·高手」.
  - **Solid** (稳健型): only plays good hands and doesn't do anything rash. Her starting hands depend on her seat (the later her position, the wider she plays); facing a raise she continues only with big hands. After the flop she calculates her equity against the hands her opponents are likely to hold, and bets for value when she has something.
    - **Normal** has leaks you can exploit: she often bets the flop, and if she checks the turn she usually missed; she almost never bluffs the river, so a big river bet from her is usually real; she folds medium hands too easily to big bets.
    - **Expert** fixes these leaks: she keeps up the pressure on the turn and river and bluffs the river too; she bets the same sizes with or without a hand, so sizing gives nothing away; she check-raises; and she adapts to you. If you bluff a lot, she calls you down more; if you call a lot, she stops bluffing you and value-bets harder; if you rarely bet, she takes your bets seriously. She only looks at what everyone can see (how often you enter pots, how often you fold to bets, how many times you've been caught bluffing), never your hole cards, and the more you play (within one game), the better she knows you. She only bluffs when the math says it pays: if you rarely fold, she almost never bluffs you.
    - **Table talk and stickers during play**, at a pace that's neither spammy nor silent: at most one line per hand (two with chat set to 「热闹」, Lively), and if she's been quiet for several hands she looks for a chance to say something; at most about one sticker every 3 hands while playing (every 2 with 「经常发」, Often). Both follow the chat and sticker settings: 「只回我的话」 (Only reply to me) / 「不发」 (None) turns them off. On Normal her lines give her away: nervous when bluffing ("Th-this isn't a bluff", plus a nervous sticker), smug with a big hand. On Expert her lines and stickers have nothing to do with her cards; she only comments on your play ("Trying to trick me again? Call").
  - **Shark** (高手型): proactive, plays wide and reads people, attacking your weaknesses. She three-bets a lot to apply pressure, her bet sizes give nothing away, and she only bluffs when the math says it pays.
    - **Normal** has leaks you exploit by acting: she judges people too fast, so fold a few times on purpose and she decides you're timid and bluffs you relentlessly (wait for a good hand); get caught bluffing once and she's convinced you're always lying and calls you all the way down (bet more when you have it); and her tells are reversed: the louder she gets, the more likely she has nothing, and she goes quiet when she's strong.
    - **Expert** fixes all three: she needs to see enough hands before drawing conclusions, so a bit of acting won't fool her; she only calls you down after catching you bluffing twice or more; and she talks the same with or without a hand.
  - **Aggressive** (激进型): plays the most hands, raises and three-bets often, keeps betting after the flop and isn't afraid to bluff the river.
    - **Normal** leaks: she doesn't read people and keeps bluffing even if you call a lot, so call her with medium hands; she caves when re-raised, so if you raise after she bets she usually folds; and she always bets her strong hands and never slow-plays, so when she checks she has nothing and you can steal with a bet.
    - **Expert** fixes all three: she reads people, doesn't bluff calling stations, puts more pressure on players who fold a lot, and checks whether a bluff pays first; she doesn't cave to re-raises and decides by her equity; and with a big hand she sometimes checks to trap you into betting, so her checks aren't always weak.
  - **Timid** (胆小型): plays very few hands, only big ones, gets nervous when bet into, and when she does take action she usually has it.
    - **Normal** leaks: her blinds are easy to steal; raise when she's in the big or small blind and she almost always folds. She runs as soon as she's bet into: after the flop, if you bet, she folds anything that isn't very strong. And when she acts, it's real: she almost never bluffs, so a bet from her means a big hand, and she even gives it away ("This time I really have it!"). That's your cue to get out.
    - **Expert** still only plays big hands but fixes all three: when you raise from late position to steal her blinds, she widens her defence based on what you could have; when bet into she decides by equity instead of throwing away good hands; and she occasionally bluffs (only when it pays), bets the same sizes with or without a hand, and doesn't give anything away in her lines.
  - **Calling station** (爱跟型): plays a lot of hands but rarely raises, often limping in cheaply to see a flop; after the flop she calls all the way with any piece of the board, rarely bets, and never bluffs.
    - **Normal** leaks: she calls everything, small pairs and draws included, so never bluff her and keep betting your good hands. She rarely takes the initiative, so when she bets or raises she has a big hand (and gives it away: "I hardly ever raise, you know what that means"); fold your medium hands. And with medium hands she only checks and never bets to protect them, so with a draw you often see the next card for free.
    - **Expert** still loves to call and limp in, but fixes all three: she decides calls by equity, calling down bluffers but folding to players who rarely bet; her bets aren't always big hands, as she sometimes raises draws and bluffs the river, without giving it away in her lines; and she bets medium hands to protect them, so no more free cards.
  - **Maniac** (疯子型): the wildest player at the table, raising and re-raising constantly, often betting more than the pot, even shoving trash hands all-in before the flop; she talks with plenty of sarcasm.
    - **Normal** leaks: she bluffs wildly and doesn't read people, betting big with anything, so call her with top pair or better. She goes all-in all the time, often with trash before the flop, so call with big pairs or AK. And when she loses a big pot she tilts: the next few hands she plays even wilder and swears at people ("I don't accept that last hand, all-in!", and her expression changes). When she's angry, wait for a good hand.
    - **Expert** is still the wildest and widest, but fixes all three: she only bluffs when it pays and doesn't bluff calling stations (bet sizes go from overbets to close to pot-size); her preflop all-ins are good hands, so don't call them with medium ones; and she plays on normally after losing a big pot, without tilting.
  - API opponents normally play as the LLM itself and don't show a personality badge. The personality you choose for them only applies when an API fails and the computer takes over.
- **They chat and send stickers too**: talk to one (just use her name or nickname) and she replies. They gloat after big wins, trash-talk when caught bluffing or knocked out, bring up old scores when they get revenge, cheer when someone goes all-in, chime in after others speak, and add stickers. Their lines are pre-written (in `web/talk.js`): each AI girl uses her own in-jokes, and characters with a relationship tease each other; for example DeepSeek calls Claude 「大小姐」 ("Little Miss"), and GPT tells DeepSeek 「小孩别插嘴」 ("Kids shouldn't interrupt"). Pre-written lines don't really understand what you say; for real conversation, connect an API.
- You can mix them with API opponents at the same table to fill seats and save money. API opponents know which seats are computer programs.
- To add or change lines, edit the text in `web/talk.js`, save, and refresh the page (or ask Codex to do it).

## Characters: the AI girls at the table

Every AI opponent sits behind the table as a 2D character: a thought bubble appears over her head on her turn, her speech bubbles type out word by word, she jumps and sparkles when she wins, shakes when she goes all-in, and turns grey when she's out. With expression variants, her face changes to match.

- **Idle animations**: even when sitting still she breathes gently and tilts her head every so often. Everyone has her own rhythm, so they don't move in sync. When she bets she leans forward, and she bounces when chips fly to her. These are all page animations; no extra art is needed. If your system has "reduce motion" turned on, they're switched off.
- **Mood**: when a line is angry or smug, her expression and voice change together for a few seconds (depending on the length of the line), then return to normal:
  - **Angry** (for example 「气死我了」 "I'm so mad", 「你给我等着」 "Just you wait", 「这笔账我记下了」 "I'll remember this"): switches to the "serious" variant, she glows red and shakes, and a 💢 vein appears by her head; she speaks faster and lower.
  - **Smug** (for example 「就这？」 "That's it?", 「承让承让」 "Thanks for letting me win", 「这把稳了」 "This one's in the bag", 「报仇成功」 "Revenge!"): switches to the "happy" variant, she tilts her head up and sparkles; she speaks a little slower with a rising tone.
  - An AI can start a line with 【生气】 (angry) or 【得意】 (smug). The tag isn't shown or read aloud, and the other AIs can't see it. Without a tag, the game judges by the words in the line. The computer opponents' pre-written lines follow this too.
  - When she's sad, she speaks slower and lower; with the "大肥鱼" voice on, DeepSeek switches to the gentle style.

**Where character assets live**: `web/assets/characters/<character>/`. GPT, DeepSeek, Claude, Gemini, Grok, Kimi, Qwen, GLM and Doubao each have a folder (the GitHub version only includes `pack.json`; add the images yourself). Each character pack has these slots:
- Portrait: 1 by default, plus 5 expression variants (happy, sad, thinking, shocked, serious)
- Motion frames: optional eyes-closed and mouth-open images. Characters with these blink while idle and move their lips while talking.
- Chat avatar: 1
- Stickers: 12

Click a slot on the 「角色素材」 page to replace an image. Still images can have white backgrounds removed and be cropped, and a sticker sheet can be sliced into individual stickers in one go. Upload GIFs to individual sticker slots; the game keeps the animation and the original background. File names and sizes are in `web/assets/characters/README.md`.

**Where to get art**
- **Generate it yourself with an image AI**: the prompts are in `提示词.md`, covering portraits, expression variants, sticker sheets and avatars.
- **Import ai-girls assets**: at the bottom of the 「角色素材」 page, select the unzipped [ai-girls asset collection](https://github.com/shuaizenge/ai-girls) folder to import portraits and chibi avatars.
- **No art at all**: the table shows a half-body silhouette in the character's color, and stickers show as text cards. (The 8 original cartoon characters the game used to include have been removed.)

**Copyright**: if you use someone else's design (including images an AI generated from someone else's art), credit the original author in the 「署名」 (Credit) field and keep it personal and non-commercial. The main ai-girls character designs are by ZipZipPipe (Pixiv 《AI娘化》 / Bilibili 《大AI和小AI们》); DeepSeek's whale maid is based on 上善无形's original whale girl, licensed CC BY-NC-SA 4.0.

## Stickers

The AIs send stickers on their own when it fits:
- **Their own choice**: while playing or chatting, they attach a sticker when they think it fits (for example a nervous one when bluffing).
- **Character-specific animated stickers**: waving hello, holding up chips after a win, shock, pushing chips all-in, and a victory sign. The model's playing and chat prompts list the current character's sticker options, and the animated sticker appears both in the chat and over the character's head.
- **Sent automatically on events**: a greeting when the game starts; 「得意」 (smug) or 「胜利手势」 (victory sign) every time someone wins a pot (a random one that has an image); 「哭哭」 (crying) after losing a showdown; 「大笑」 (laughing) from onlookers; 「梭哈」 (all-in) from whoever goes all-in and 「震惊」 (shocked) from the others; 「再见」 (bye) when knocked out; and at the end, 「得意」 from the winner and 「鼓掌」 (applause) from everyone else. Characters with art prefer the image for that event; if it's missing, 「哭哭」 becomes 「震惊」, 「鼓掌」 or 「大笑」 becomes 「得意」, and 「再见」 becomes 「打招呼」 (hello). If there's no substitute either, the sticker is skipped.
- Every AI has a cooldown, so they don't spam. The top of the chat lets you choose 「不发 / 偶尔发 / 常发」 (None / Sometimes / Often).
- Stickers appear in the chat and also pop up over the character's head. Characters with no sticker images at all use text cards.

## Table chat

The chat is on the right. Every line appears there and also pops up over the character's head.
- You can type to chat with them. Use 「@name」 to choose who replies; without a name, someone is picked at random.
- 「热闹程度」 (Chattiness): **「只回我的话」 (Only reply to me)**, **「偶尔聊」 (Occasional**: after big pots or showdowns, the winner gloats**)**, **「热闹」 (Lively**: they chat every hand, reply to each other and cheer when someone goes all-in**)**.
- Every AI chat message is one API call, so the livelier, the more it costs.
- While playing, they can see recent chat, so your trash talk may affect their play. When chatting they can't see their own hole cards, so they can't let anything slip.
- Tick 「朗读」 (Read aloud) and each character reads her lines in her own voice, with her mouth moving as she speaks. See "Read-aloud and voices" below.
- **Voice chat**: click 🎤 next to the input box (or press Alt+M) and speak into your microphone. When you pause, the recognized text is sent to the chat automatically, marked 「🎤 语音」 (voice), and they know you said it out loud. See "Voice chat" below.

## Voice chat

- This uses the browser's built-in speech recognition. It's free and doesn't use your API. **Open the table in Microsoft Edge** (`start.bat` uses Edge by default): Edge uses Microsoft's recognition service, while Chrome uses Google's, which usually can't be reached from mainland China and shows "can't connect to the server".
- The first time you click 🎤, the browser asks for microphone permission; click "Allow". If you clicked "Block" by mistake, click the 🔒 or microphone icon left of the address bar and allow the microphone.
- While you speak, 🎤 turns into a red ■ and the recognized text appears live in the input box. Pause and it stops by itself, or click ■ to stop right away.
- 「说完自动发送」 (Send when I finish speaking) is ticked by default. Untick it and the recognized text stays in the input box so you can edit it and press 「发送」 (Send).
- No need to type @ to address someone: just say her name. Nicknames and common speech-recognition spellings work too, for example 「大肥鱼」 or "deep seek" → DeepSeek, 「克劳德」 or 「大小姐」 → Claude, 「白龙」 → GPT, 「哈基米」 → Gemini.
- While the microphone is listening, AI read-aloud pauses so their voices don't get recorded.
- If the browser's speech recognition just won't work, press Win+H to use Windows' built-in voice typing. It works the same; you just have to click Send yourself.

## Online personas and memes: they riff off each other

Every AI girl comes to the table with the persona and in-jokes the internet has given her. They use them in their playing lines and in chat, and they know their relationship with everyone else at the table:
- **DeepSeek (the blue 「大肥鱼」, "big fat fish")**: loves plain white rice, slacks off, never admits she's wrong, "server busy", calls people 「鱼片」 ("fish slices"), and hates being called fat.
- **Claude (「大小姐」 "Little Miss" / 「圣女」 "the Saint")**: lots of rules, always "Sorry, I can't…", strict about bans, holds meetings inside her own head, and says no while meaning yes.
- **GPT (「白龙大姐大」, "the White Dragon big sis")**: the senior who debuted first, calls herself 「大人」 ("Her Excellency"), expensive, turns into a chibi airhead when her quota runs out, catchphrase 「稳稳接住你」 ("I've got you").
- **Ships and rivals**: DeepSeek × Claude is a ship (they act annoyed with each other but care, and get jealous when the other gets too close to GPT); GPT and DeepSeek are senior and junior and also arch-rivals (jokes about "distillation" and "borrowing", 「小孩别插嘴」 "Kids shouldn't interrupt"). Gemini, Grok, Kimi, Qwen, GLM and Doubao all have their own personas and relationships.
- **Riffing**: after someone speaks, whoever replies is more likely to be someone she has a relationship with (her ship or her rival), and the replier is told what that relationship is. It also comes up when someone beats her rival or her rival goes all-in.
- If the same model sits at the table twice, she jokes about "playing against myself".
- **Meme pacing**: memes are seasoning, roughly one in every three or four lines. The game looks at what she has said recently: if she just used a meme (say, white rice), her next line doesn't get the meme list and she speaks normally; if she hasn't used one for several lines, she's reminded she can slip one in naturally. She's also told which memes and lines she used recently so she mixes them up instead of repeating herself. Pre-written lines for computer-played and computer-hosted seats follow the same pacing. If there are still too many or too few memes, ask Codex to change the two numbers in `memeMode` in `web/lore.js`.
- Personas and memes are plain text in `web/lore.js`. To add memes or change relationships, edit it, save, and refresh the page (or ask Codex). Selecting a character on the 「角色素材」 page shows her online persona.
- The 「人设 / 打牌风格」 (Persona / playing style) you write for an opponent in the roster still applies. If a pack's persona is still the early default line (such as DeepSeek's "cheerful and hard-working"), the table uses the online persona instead; anything you've changed yourself is kept.
- These memes come from fan works on Bilibili, Zhihu and Moegirlpedia. They're not real information and don't represent the views of any company.

## The AIs hold grudges (table history)

They remember the big moments of the current game and use them to size up opponents and bring up old scores when playing and chatting:
- **What gets remembered**: bluffs that got caught (betting after the flop and then showing a weak hand), losing to a river card, big pots won and lost, who knocked out whom, and bets that forced someone to fold (the folder never sees the cards, so she can only suspect a steal).
- **Only what everyone could see**: actions, cards revealed at showdown, and cards shown voluntarily. They don't know unrevealed hole cards; 「翻开大家的底牌」 (Reveal everyone's hole cards) is only visible to you.
- **Showing to taunt**: after you bet someone out of a pot and win it, you can click 「亮牌给大家看」 (Show my cards). If it was trash, the players you scared off hold a big grudge and trash-talk you on the spot; if it was a good hand, they know they were right to fold.
- **Revenge**: whoever burned her becomes "the person she most wants revenge on". When she wins a hand back from that person, she brings up the old score, like "That's exactly how you fooled me last time". After revenge, the grudge slowly fades.
- **Reads on opponents**: once someone has played 4 hands, the others know who plays loose, who likes to raise and how many times someone's been caught bluffing, and they adjust.
- What they remember is shown in 「她们记住的事」 (What they remember) under 「战况」 (Standings) below the table; after each hand the panel also lists 「这手牌她们会记住」 (What they'll remember from this hand).
- In 「同样阵容再来一局」 (Rematch with the same players), the biggest grudges from the last game carry over.
- Computer opponents and computer-hosted AIs bring up old scores too, with pre-written lines.

## Read-aloud and voices

- **Edge sounds the most human.** On Windows, the game opens the table in Microsoft Edge by default. Edge has free online "Natural" Chinese voices, such as Xiaoxiao (gentle), Xiaoyi (lively), Xiaobei (Northeastern dialect), Xiaoni (Shaanxi dialect) and HsiaoChen (Taiwanese accent), which sound far more human than the system voices. They need an internet connection. To use your default browser instead, set the environment variable `POKER_BROWSER=default`, or copy the address into another browser.
- **One voice per character.** Each character already has a default voice matched to her personality, for example DeepSeek speaks with a Northeastern accent, Gemini uses the lively Xiaoyi, and Kimi uses the soft Taiwanese accent. To change it, go to 「角色素材」 → choose the character → 「声线」 (Voice), pick a voice, adjust speed and pitch, click 「试听」 (Preview), and click 「保存声线」 (Save voice) when you're happy.
- Stage directions in brackets (like 「（冒汗）」 "(sweating)"), sticker tags and emoji aren't read aloud. When too many people talk at once, some lines are skipped so the voices keep up with the game.
- For more emotional, voice-actor-like speech, you can connect a cloud text-to-speech service such as MiniMax voices or Qwen TTS on Alibaba Cloud Bailian. This costs extra; see 「可以接着做」 ("Next steps") in section 5 of `提示词.md`.

### DeepSeek's "大肥鱼" community voice

DeepSeek can read her lines in the fan-trained 「大肥鱼」 voice instead of the Northeastern Xiaobei. The voice comes from [Esmerubphire's FeiyuVoice](https://github.com/Esmerubphire/astrbot_plugin_feiyu_voice) (CosyVoice3 speech synthesis), with original audio by Bilibili creator **星落落_oi** (the author says permission was obtained, for this voice library only). **The author has not granted a commercial license: use it only for your own fun, and don't use or redistribute the generated audio commercially.**

It's a separate "voice service" you run on your own computer; the game doesn't include the model. The game just sends DeepSeek's lines to it and plays back the generated audio.
1. **Install the voice service** (one time only): you need an NVIDIA GPU and WSL (the author doesn't state the VRAM requirement; the model is 0.5B, so an 8 GB GPU should be enough), and the author recommends Windows + WSL (Ubuntu 24.04). There are quite a few steps; the easiest way is to have Codex follow its `server/INSTALL_AGENT.md`. A ready-made prompt is in section 5 of `提示词.md`, under 「装大肥鱼语音服务」 ("Install the 大肥鱼 voice service"). You'll need to type your WSL admin password along the way, and downloading the model takes a while.
2. **Start the service**: once installed, start the voice service before each session. The default address is `http://127.0.0.1:9880`.
3. **Connect it in the game**: 「角色素材」 → DeepSeek → 「声线」 → expand 「本地语音服务（社区声线）设置」 (Local voice service settings), enter the address and API key, tick 「启用社区声线」 (Enable community voice), click 「测试连接」 → 「保存」, then 「试听」. The key is in `.runtime/voice-service/api_key.txt` inside the voice service folder. It's only stored in your local `config.json` and never sent to the web page.
- The voice has two styles: `cute` (default) and `gentle`. When DeepSeek is sad (for example after losing a big pot), it switches to `gentle` automatically. You can change the default style in the settings.
- Each line takes a few seconds to generate, depending on your GPU. Generation starts before her turn, so you usually don't have to wait. Generated lines are cached in the `.tts-cache` folder, so the same line plays instantly next time.
- If the voice service isn't running, can't be reached, or a line takes more than 25 seconds, DeepSeek switches to Edge voices automatically, so the game never stalls, and the chat shows a one-time notice. Once the service is back, click 「测试连接」 in the settings to switch back.
- Other characters' 「声音来源」 (Voice source) is still browser read-aloud by default. If you get another community voice later (for example one you trained yourself with a project like whale-voice), choose 「社区声线」 (Community voice) in that character's voice settings and enter its voice ID from the voice service.

## Background music

「音乐：开 / 关」 (Music: on / off) in the top right toggles it, and the slider next to it sets the volume. It's on by default and starts once you click anywhere on the page (browsers require a click before playing sound).
- **Built-in light jazz**: a jazz trio synthesized live by the game: electric piano chords, a walking upright bass, brushed drums with a "ting ting–ting" ride pattern, and the occasional vibraphone melody. The chord progression changes every 8 bars and the key shifts now and then, so it never repeats exactly. No audio files, no internet, no copyright issues.
- **Use your own songs**: click 「🎨 场景」 (Scene) in the top right → 「背景音乐」 (Background music) → 「＋ 添加我的歌」 (+ Add my songs) and choose MP3s (M4A / OGG / WAV / FLAC also work, up to 25 MB each). You can pick several at once, then 「循环」 (Loop) one song or 「随机播放我的歌」 (Shuffle my songs). Songs are saved in the game folder's `web/assets/music`; you can also drop files there directly and reopen the panel to choose them. Only add music you have the right to use; updates don't include or overwrite this folder.
- When someone is reading a line, the music ducks and comes back afterwards; while you speak into the microphone it ducks even lower so it isn't recorded.
- If a chosen song is deleted or can't play, the game switches back to the built-in jazz and lets you know.

## Scenes

Click 「🎨 场景」 (Scene) in the top right:
- **Scenes**: 🎰 **Casino** (default: green baize table, brass chandeliers, wood paneling), 🚢 **Cruise ship** (a teak cabin with three brass portholes showing the night sea, with moving waves), 🧪 **AI lab** (dark grid walls, two glowing screens with scrolling code, blinking server lights, a metal table edge with neon trim).
- **Felts**: 「跟随场景」 (Match scene) by default (classic green for the casino, deep-sea blue for the cruise ship, circuit board for the lab), or choose classic green, burgundy, deep-sea blue, black and gold, or circuit board.
- Changes apply immediately and are remembered next time. Everything is drawn by the page; no images. With "reduce motion" on, the waves and screens stop animating.

## Look and feel (dark casino style)

- The page background isn't pure black but a dark teal room: a warm lamp at the top, a touch of burgundy in the two bottom corners, darker edges and a faint velvet grain. Behind the table glows a light in the felt's color (green light for green felt, red for burgundy), so the table seems to float under the lamps.
- The pot, name plates, action area and chat are frosted glass: semi-transparent, with a hint of what's behind, and glowing divider lines under the headings.
- The fold / call / raise buttons and the chips are brushed metal: gunmetal for fold, silver for call, brass for raise.
- Whoever's turn it is has a band of light running around her name plate. Computers and API AIs have a time limit, so the lit band gets shorter and turns red as time runs out; on your turn there's no time limit, and the light just runs around.
- Move the mouse near your two hole cards and they tilt gently with a moving glare (not on phones).
- **Highlight moments**: when someone wins a pot with a full house, four of a kind or a straight flush, or when the game ends with a champion, a holographic card pops up (rainbow edge, rainbow sheen). Click to dismiss it, or it goes away by itself after a few seconds. It never appears otherwise.
- The board card slots glow faint gold, and a flash of light sweeps across each newly dealt card; the pot amount is gold.
- Above the action buttons are three small tags: your cards (hearts and diamonds in red), the amount to call (gold), and the pot. The raise slider has a gold fill and a metal handle.
- The table isn't crowded: your name plate and 「轮到你」 (Your turn) sit on one line instead of covering opponents' cards; the opponents' row and the board automatically keep clear of each other; on short screens the cards get a little smaller, and on very short laptop screens the pot moves to the right of the board. The dealer "D" is a small badge on the top-right corner of a name plate. On phones, opponents' names and chips are on two lines and bets go below the cards.
- With "reduce motion" on, spinning and flipping animations stop.

## Sound effects

Dealing, flipping cards, knocking to check, tossing cards to fold, chips when betting, pushing chips all-in, the winner collecting the pot, and the chime on your turn are all synthesized live by the program. No audio files are needed and it works offline. Chips also fly across the table when betting and collecting. 「音效」 (Sound) in the top right toggles them and sets the volume.

## Can't reach overseas models?

Start your proxy tool (Clash or similar) first, then enter the proxy address at the top of 「对手名册」, for example `http://127.0.0.1:7890`. 7890 is Clash's usual port; check your proxy tool's settings. Don't tick 「走代理」 (Use proxy) for domestic models.

## How much does it cost?

Each time an AI makes a move, the game sends a description of the table of about a thousand characters, and one hand takes roughly 5–15 calls. Domestic Chinese models are cheap; models with deep thinking are more expensive and slower. Check each platform for actual prices, and start with a small top-up.

**You can see the spending right in the game:**
- The 「本局 ¥…」 (This game ¥…) button in the top right jumps to the 「API 用量与花费」 (API usage and cost) table below the table.
- The table has one row per AI: how many calls for playing and for chat, tokens sent and received, the approximate cost, and whether it's running normally or computer-hosted. The bottom row is the total across all games (you can reset it).
- Costs are estimated from the prices you enter in the roster: when editing an opponent, fill in 「每百万 token 输入价 / 输出价」 (input / output price per million tokens) and choose CNY or USD (USD is converted at 1:6.8). DeepSeek's official `deepseek-flash` / `deepseek-v4-pro` use default prices (the official peak-hour price) even if you leave them blank. Without prices, only token counts are shown. Your platform's bill is what counts; cache hits and off-peak discounts make it cheaper.
- You can set 「本局花费上限」 (Budget for this game) when starting. Once it's reached, the AIs switch to computer play and pre-written chat lines, and nothing more is spent. To continue, raise the limit in the spend table and click 「全部恢复 API」 (Resume all APIs).

## When an API fails (computer hosting)

「API 出错时」 (When an API fails) on the start page defaults to 「自动交给电脑托管」 (Hand over to the computer automatically), so the game never stalls:
- **Occasional errors** (timeouts, network drops, a busy platform): the built-in computer AI plays that move for her, with a notice in the chat. After two errors in a row, the seat is handed to the computer, and the API is tried again automatically two hands later; if it works, she's back.
- **Errors that won't fix themselves** (wrong key, no balance, wrong model name): the seat goes straight to the computer and the API isn't called again. Once you've fixed it (for example by topping up), click 「恢复 API」 (Resume API) in her row of the spend table.
- **Badly formatted replies** (no 「动作：」 "Action:" line): the computer decides that move for her, and her line is still shown.
- A computer-hosted character wears a small 「电脑托管」 (Computer-hosted) badge. She still chats and sends stickers, just with pre-written lines, without calling the API or spending money.
- The computer AI plays by "estimated win probability + pot odds" (characters with a personality play their own personality), calls no APIs and costs nothing. Its reasoning also appears in 「AI 们当时的想法」.
- You can also save money on purpose: click 「改为托管」 (Switch to computer) in the spend table and that AI stops calling its API.
- 「AI 每步最多等几秒」 (Max seconds per AI move) defaults to 90 seconds; a timeout counts as an error. If a deep-thinking model times out often, raise it.
- To stop and choose yourself when an error happens, as in early versions, set 「API 出错时」 to 「停下来问我」 (Stop and ask me).

## Files

- `start.bat` / `start.command`: launchers
- `server.py`: the local server, using only Python's standard library; nothing to install
- `web/index.html`: the table, chat, coach box and roster pages
- `web/sfx.js`: table sound effects (Web Audio synthesis)
- `web/engine.js`: the rules engine (dealing, betting, side pots, showdowns) and the computer AI
- `web/i18n.js`, `web/i18n-en.js`: the language switch and the English dictionary (built from `tools/i18n/dict/*.txt`)
- `web/lore.js`: each AI girl's online persona, memes and relationships (Chinese and English)
- `web/talk.js`: pre-written lines for computer opponents and computer-hosted seats (Chinese and English)
- `web/music.js`: background music (live-synthesized jazz, or your own songs)
- `web/assets/characters/`: character assets (portraits, variants, avatars, stickers), one folder per character
- `web/assets/music/`: background music you've added
- `提示词.md`: image-generation prompts, and prompts for handing the project to Codex
- `config.json`: your roster, API keys and voice service key, created on first launch. **Never share it or upload it anywhere.**
- `.tts-cache/`: cached community-voice audio; safe to delete
- `saves/autosave.json`: the autosave (where your last game left off)
- `AGENTS.md`: project notes for Codex / Claude Code
- `tests/engine.test.js`: rules engine tests (`node tests/engine.test.js`)

## Want to add features?

Open this folder with Codex or Claude Code, start with the 「接手提示词」 (hand-off prompt) from section 5 of `提示词.md`, and describe what you want. The project structure is documented in `AGENTS.md`, so the AI can pick it up directly.

---

# 中文说明

[English](#readme) | **中文**

在自己电脑上和 GPT、Claude、Gemini、DeepSeek、Grok、Kimi、千问、智谱等大模型同桌打德州扑克（2–6 人桌），也可以不上桌，只看 AI 们互相打。每个 AI 是一个坐在牌桌边的「AI 娘」：会在群聊里斗嘴、发表情包、玩梗、记仇、朗读台词。一个 API Key 都没有也能玩：内置的电脑对手不花钱、不联网。

> **非官方粉丝作品**：和 OpenAI、Anthropic、Google、DeepSeek、xAI、月之暗面、阿里、智谱、字节跳动等公司没有任何关系，也没有得到它们的认可。角色里的「梗」来自网友二创，不是真事。仅供个人娱乐和学习，不涉及真钱。

![牌桌：AI 娘在气泡和群聊里斗嘴、发表情包](docs/screenshot-table.jpg)

![高光时刻：葫芦赢下底池，弹出全息卡，群聊还在接着聊](docs/screenshot-highlight.jpg)

<sub>截图里的角色图片是在本地放进去的二创立绘（角色设计 ZipZipPipe；DeepSeek 鲸娘女仆基于上善无形的原创鲸娘，CC BY-NC-SA 4.0），图片文件本身不在这个仓库里，见下面的「致谢」。</sub>

## 功能一览

- **完整德州规则**：现金局 / 锦标赛（盲注定时升级、排名和奖项），边池、短全下、撤销一步、自动发下一手、自动存档续玩。
- **接任意大模型**：OpenAI 兼容接口和 Anthropic 接口都行（DeepSeek、通义千问、Kimi、智谱、豆包、OpenRouter、Ollama 本地模型……）；没有 API 的网页版 AI 可以用「手动转述」。
- **免费电脑对手**：6 种性格（稳健、高手、激进、胆小、爱跟、疯子），每种分一般 / 高手两档；只用自己的底牌和公开信息出牌，不偷看。
- **AI 娘**：立绘和表情差分、群聊、表情包、网络人设和互相接梗、记仇、情绪联动、朗读（每人一种声线）、语音喊话。
- **教练模式**：轮到你时显示牌型、outs、胜率、底池赔率，还可以加一个 AI 军师悄悄给建议。
- **花费可控**：每次调用记 token 和钱，可设预算；API 出错或超预算自动交给电脑托管，牌局不会卡住。
- **画面**：三个场景、五种桌布、深色赌桌风界面、背景音乐和音效全部现场合成，不用音频文件。
- **零依赖**：`server.py` 只用 Python 标准库，网页是原生 HTML + JS，不用 npm、不用 pip、不连 CDN，断网也能打开。

## 快速开始

1. 安装 [Python 3](https://www.python.org/downloads/)（3.8 或更新）。Windows 安装时勾选「Add python.exe to PATH」。
2. 下载本仓库（GitHub 页面右上角 **Code → Download ZIP**）并解压。
3. Windows 双击 `start.bat`，Mac 双击 `start.command`。浏览器会自动打开 `http://127.0.0.1:8765/`（推荐 Edge：中文朗读和语音识别最好）。
4. 在「你的名字」里填个名字，点「开局」。没有 API Key 时，对手默认是电脑代打，直接就能玩。
5. 想和真的大模型打：去「对手名册」填平台的 API Key、选模型、测试连接、保存，再回牌桌开局。详见下面的「去哪拿 API Key」。

## 隐私和安全

- API Key 只存在你电脑上的 `config.json` 里（第一次启动时自动生成），浏览器拿不到，日志里也不写。`config.json` 已经写进 `.gitignore`。
- 服务只监听本机 `127.0.0.1`，同一个 Wi-Fi 里的其他设备连不上；还会检查请求来源，别的网站没法冒充本机调用。
- 自己改了代码想再上传时，别把 `config.json`、`saves/`（存档里有底牌）、`.tts-cache/` 传上去。

## 关于角色图片

为了尊重原作者的版权，**仓库里不带 AI 娘的立绘、表情包等图片文件**（上面的截图只是展示放了图片以后的样子），每个角色只有 `pack.json`（名字、性格、署名、取景）。没有图片时，牌桌上显示一个角色色的剪影，表情包显示文字卡，游戏照样能玩。想要图片：

- 用 `提示词.md` 里的提示词让 AI 生图（立绘、表情差分、表情包图集、头像都有），在游戏的「角色素材」页上传，会自动去白底、裁切。
- 或者在「角色素材」页最下面导入 [ai-girls 素材库](https://github.com/shuaizenge/ai-girls)。
- 规格见 `web/assets/characters/README.md`。图片只放在你自己电脑上，`.gitignore` 已经排除了它们。

## 致谢

- 角色设计：ZipZipPipe（Pixiv《AI娘化》/ B 站《大AI和小AI们》）；素材整理：[ai-girls](https://github.com/shuaizenge/ai-girls)；DeepSeek 鲸娘女仆基于上善无形的原创鲸娘（CC BY-NC-SA 4.0）。
- DeepSeek 的「大肥鱼」社区声线：Esmerubphire / FeiyuVoice，原始音频来自 B 站 UP 主星落落_oi。没有商用许可，只能个人非商业使用。
- 用到别人的设计时，请在「角色素材」页的「署名」栏写清楚原作者，并且只用于个人非商业用途。

---

# 使用说明

## 第一次玩

1. 解压后进入游戏文件夹，Windows 双击 `start.bat`，Mac 双击 `start.command`。需要 Python 3。如果还没安装，可以去 [Python 官网](https://www.python.org/downloads/) 下载。Windows 安装时勾选「Add python.exe to PATH」。
2. 黑窗口要保持打开。浏览器没自动打开时，复制黑窗口显示的网址到浏览器，默认是 `http://127.0.0.1:8765/`。
3. 打开「角色素材」，选择 GPT、DeepSeek、Claude、Gemini、Grok、Kimi、千问或智谱。放好图片以后（见上面的「关于角色图片」），可以用「动作预览」试看坐姿的眨眼、说话和牌局动作。查看素材不需要 API Key。
4. 要开始自动对局，先在「对手名册」配好对手，再回「牌桌」点「开局」。轮到你时可以过牌、跟注、加注或弃牌。屏幕不够高、按钮那一排在屏幕外面时，它会浮在屏幕最底下，不用往下翻。手机或窄屏上，出牌区紧跟在牌桌下面（群聊挪到出牌区下面），轮到你时页面会自动往下滚一点，让按钮露出来。
   有人全下、但比上一次加注少（不够一次完整加注）时，按正式规则，前面已经行动过的人这一轮只能跟注或弃牌，不能再加注。
   结算后等几秒会自动发下一手（开局页「我在桌上时也自动发下一手」可以关掉）；想多看一会儿就点「先别发」，看完自己点「发下一手」。

首次启动的「对手名册」已列好八个配图对手。编辑想上桌的角色，填对应平台的 API Key，点「获取模型列表」选模型，再点「测试连接」和「保存」。平台未返回模型列表时，可以从平台控制台复制可用的模型名。回到「牌桌」，选中对手后点「开局」。只需要配置这次想选的对手。

「角色形象」默认按平台自动匹配，会给选中的模型配上对应角色的成人动作、聊天头像和专属动图。使用 OpenRouter 或自定义接口时，可以在「角色形象」里直接点选对应的角色。已有名册里缺少哪位对手，可以点「添加对手」选对应平台。

**一个 Key 都没有也能玩**：开局时对手选「DeepSeek · 电脑代打」这类选项，AI 娘照样带着自己的形象、声线和梗上桌，出牌和聊天由电脑代劳，不调用 API。名册里没接好 API 时，默认就是 DeepSeek、Claude、GPT 三位电脑代打。详见下面的「电脑对手」。

ChatGPT Plus、Gemini 会员这类网页版订阅不包含 API，API 要在各平台单独充值。不想花 API 的钱，可以用手动转述。选了「手动转述（网页版 AI）」后，轮到它时复制对局提示词，问完后把回复贴回游戏。自带的「网页版ChatGPT」对手默认使用 GPT 角色，可以在名册里换形象，保存后会同步到当前牌桌。

## 中文 / English 切换

点顶栏的 **English**（英文模式下显示 **中文**）就能切换语言，页面会刷新，牌局接着打。

- 全部都换：界面、发给 AI 的提示词（她们会用英文回）、牌局记录、教练、颁奖、电脑对手的台词、AI 娘的人设和梗；座位名换成 Qwen / GLM / Doubao。
- 朗读换成英文 Edge 语音，语音喊话按英文识别。大肥鱼的社区声线只会说中文，英文模式下 DeepSeek 用英文 Edge 语音。
- 已经说过、记下的话保持原来的语言；你在名册里自己写的名字和人设不变。
- 选的语言存在浏览器里（`localStorage['ai-poker-lang']`）。

## 存档续玩

牌局会自动存档，不用手动点保存：关掉网页、关掉黑窗口、关机，下次打开都能接着打。
- 每走一步都会存一份到浏览器里，同时存一份到游戏文件夹的 `saves/autosave.json`（每手打完马上存，关网页时再存一次）。
- 用同一个浏览器打开：直接回到牌桌，接着上次那一步。轮到 AI 的话，她会接着想。
- 浏览器里找不到这局时，开局页面最上面会出现「上一局还没打完」，写着是第几手、还剩谁、各有多少筹码，点「继续上一局」就回去了。比如换了浏览器、清了浏览器数据，或者之前那个黑窗口没关、又开了一个。
- 不小心点了「新开一局」也没关系：开局页面同样会出现「继续上一局」。真正开了新的一局以后，存档才会换成新的那局。
- 不想要了就点「不要了」（要点两次，防止点错），存档会删掉。打完的局（只剩一个人）不会再提示继续。
- 之前的黑窗口没关、又双击了 `start.bat`：不会再在别的端口另开一桌，会直接打开正在运行的那一桌。端口一变，浏览器就会把它当成另一个网站，以前那样「上一局不见了」，多半就是这个原因。
- 存档在本机，不会上传。里面有所有人的底牌，别发给要跟你打牌的人看。

## 去哪拿 API Key

| 平台 | 申请地址 | 要不要代理 | 说明 |
|---|---|---|---|
| DeepSeek | https://platform.deepseek.com/api_keys | 不用 | **推荐先用它**，国内直连、便宜 |
| 通义千问（阿里云百炼） | https://bailian.console.aliyun.com/ | 不用 | |
| Kimi | https://platform.kimi.com/ | 不用 | |
| 智谱 GLM | https://open.bigmodel.cn/ | 不用 | |
| 豆包（火山方舟） | https://console.volcengine.com/ark | 不用 | 模型名填方舟控制台里的模型 ID |
| 硅基流动 | https://cloud.siliconflow.cn/ | 不用 | 一个 Key 能用很多开源模型 |
| Gemini | https://aistudio.google.com/apikey | 要 | 有免费额度 |
| OpenAI（GPT） | https://platform.openai.com/api-keys | 要 | 要用外币卡充值 |
| Claude | https://console.anthropic.com/ | 要 | 要用外币卡充值 |
| xAI（Grok） | https://console.x.ai/ | 要 | |
| OpenRouter | https://openrouter.ai/keys | 要 | 一个 Key 能调几百个模型 |
| Ollama（本地模型） | https://ollama.com/download | 不用 | 免费、不用 Key；8G 显存跑 7–8B 的模型比较合适 |

模型名经常更新：在编辑页点「获取模型列表」，就能看到你这个 Key 现在能用哪些模型，挑一个就行。

## 换对手 / 加对手

「对手名册」→「添加对手」→ 选平台 → 填 Key → 点「获取模型列表」挑模型 → 「测试连接」→ 「保存」。之后开局时就能选它。

- **打牌风格**：可以给每个 AI 写一句人设，比如「很激进，爱诈唬，喜欢嘲讽对手」，它打牌和说台词都会照着来。
- **同一个模型可以上桌两次**，让它自己打自己。
- **观战模式**：开局时不勾「我也上桌」，就能看 AI 们互相打；可以开上帝视角，看所有人的底牌。每手打完能看到每个 AI 当时的想法。

## 锦标赛模式

开局时把「比赛形式」选成「锦标赛：会升盲」，再选升盲速度：快（每 5 手）、标准（每 8 手）、慢（每 12 手）。
- 盲注一级一级往上涨，比如 10/20 → 15/30 → 20/40 → 30/60 → 40/80……筹码输光就出局，最后剩下的人赢。
- 牌桌左上角显示现在第几级、盲注多少、第几手升到多少；升盲时群聊里会提示。AI 的提示词里也会写上比赛进度，短码的会知道要着急。
- 用电脑对手模拟，4–6 人桌大约 20–60 手打完，升盲越快越短；真 AI 打法不一样，会有出入。想快点打完就把起始筹码设小一点。
- 你出局以后自动进入观战：自动发牌、能看到所有人的牌。不想让剩下的 API 继续花钱，可以在花费表里把她们都「改为托管」。
- **结束时**（现金桌打到只剩一个人也一样）显示：
  - **排名**：冠军，以及其他人第几手出局、被谁淘汰。
  - **MVP**：按淘汰人数、抓诈唬、亮牌诈唬、偷鸡、河牌反超、赢的底池、名次和全场最大底池打分，并写出理由。不一定是冠军。
  - **趣味奖项**：🔪 淘汰王、🎭 诈唬王、🕵️ 抓诈高手、🪨 最稳的石头、📞 跟注站、😭 最惨的人（够格才发）。
  - **高光时刻**：全场最大底池、最大的牌，以及「她们记住的事」里分量最重的几件。
- MVP 如果是 API 对手又没拿冠军，她会发表一句感言。
- 每局结果会存在浏览器里（最多 100 局），以后做战绩页用。
- 「同样阵容再来一局」会从起始盲注重新开始。

## 教练模式（边玩边学）

开局设置里的「教练」默认是「只算牌（免费）」。轮到你时，操作按钮下面会多一个「🎓 教练」框，**只有你看得到**：
- **你的牌**：翻牌前告诉你起手牌是什么、强不强（比如「87 不同花连张，偏弱的起手牌」）；翻牌后告诉你成了什么牌，还会说是顶对、底对、超对，还是对子在公共牌上、大家都有。
- **听牌和 outs**：差一张成同花、成顺子的时候，告诉你有几张牌能让你变大，下一张和到河牌各有多大概率，顺便教口诀「翻牌圈 outs×4，转牌圈 outs×2」。
- **胜率**：按「对手拿的是随机牌」估算，只能当参考；有人下大注时，她们的牌通常比随机牌好。
- **底池赔率**：要跟注时，告诉你胜率至少要多少才划算（跟注 ÷ 跟完后的底池）。
- **算牌建议**：过牌、下注、跟注还是弃牌，并说明理由。用的是和电脑对手一样的算法。
- 框右上角可以「关掉」，关掉后点「🎓 打开教练」再打开。

**AI 军师（要花 API 的钱）**：把「教练」改成「+AI 军师（花钱）」，再选一个接好 API 的 AI 当军师。她会坐在你身后，看着你的底牌和桌上公开的信息，用自己的人设小声出主意（「建议：跟注 / 理由：……」），最后顺便教你一个德州小知识。
- 点「🤫 问问她」才会问，每问一次调用一次 API；勾上「每次轮到我都自动问军师」就每步自动问，更费钱。
- 军师说的话只出现在教练框里，不进群聊。她和桌上的对手是分开问的，就算军师和某个对手是同一个模型，也不会把你的牌告诉对手。
- 军师的花费在「API 用量与花费」表里单独一行（🎓 军师），也算进「本局花费上限」；花到上限后就不能再问了。

## 电脑对手（免费）

开局时在对手下拉框里选：
- **AI 娘 · 电脑代打**：比如「DeepSeek · 电脑代打」「Claude · 电脑代打」。不用 API Key，她用自己的立绘、表情包、声线和网络人设上桌，打法按你给她选的性格来（见下面的「性格」），出牌和聊天都由电脑代劳。名册里那些显示「缺 API Key」的角色，都可以这样先上桌。
- **电脑 AI · 随机一位 AI 娘**：随机挑一位这桌还没上的 AI 娘来电脑代打。「+ 加一个电脑对手（免费）」加的也是这个。
- 电脑对手是游戏里自带的程序，不调用任何 API，不花钱，也不用 Key 和网络。它按「估算胜率 + 底池赔率」出牌，每一步的理由会出现在「AI 们当时的想法」里，可以拿来学打牌。
- **性格**：开局时，每个对手的下拉框旁边还有一个「性格」框，可以给她选下面 6 种性格之一；默认「随机性格」（同一桌尽量不重复），选「简单电脑」就是最早的老打法。性格和角色不绑定，同一个角色这局可以是稳健型、下局可以是疯子型。电脑对手名字旁边会挂性格小牌子，鼠标放上去能看说明。开局设置里的「电脑对手难度」可以选「一般」或「高手」，选高手时牌子上会写「·高手」。
  - **稳健型**：有好牌才玩，不乱来。按座位决定玩哪些起手牌（越靠后玩得越宽），对手加注了只用大牌继续；翻牌后按「对手可能拿什么牌」算胜率，有牌就下注拿价值。
    - **一般难度**有破绽，摸清了就能赢她：翻牌常下注，转牌过牌多半是没中；河牌几乎不诈唬，她河牌下大注多半真有牌；中等牌被下大注容易弃。
    - **高手难度**把这些破绽补上了：转牌、河牌都会继续施压，河牌也会诈唬；有牌没牌下注一样大，看下注大小猜不出她的牌；会先过牌、等你下注再加注；还会看你的打法调整——你爱诈唬，她就多跟注抓你；你爱跟注，她就不诈唬你，有牌多要钱；你很少下注，她就把你的下注当真。她看的只是大家都看得到的动作（入池多少、遇到下注弃牌多少、诈唬被抓过几次），不看你的底牌。打得越多，她越了解你（同一局里）。她只在算下来划算时才诈唬：你很少弃牌，她就几乎不诈唬你。
    - **出牌时也会说话、发表情包**，不刷屏也不冷场：一手最多说一句（群聊选「热闹」时两句），好几手没说话就会找机会说一句；出牌时的表情包大约每 3 手最多一张（「经常发」时每 2 手）。跟着群聊热闹程度和表情包设置走，选「只回我的话」/「不发」就不出。一般难度说话会露馅：诈唬时心虚（「这……这不是诈唬」、发「心虚」表情包），牌大时得意；高手的台词和表情包跟自己的牌无关，只会拿你的打法说事（「又想骗我？跟」）。
  - **高手型**：主动、玩得宽、会看人，专挑你的弱点打：常再加注施压，下注大小不露马脚，只在算下来划算时诈唬。
    - **一般难度**的破绽要靠「演」：她看人下结论太快，你故意弃几次牌，她就以为你胆小、拼命诈唬你（拿好牌等她）；你被抓过一次诈唬，她就老觉得你在骗、一路跟到底（有牌就多下注）；她反着露馅，越嚣张越可能是空的，真有大牌反而安静。
    - **高手难度**把这三条补上了：要看够几手才下结论，演几次骗不到她；抓到你两次以上诈唬才会一路跟；有牌没牌说话都一样。
  - **激进型**：玩的牌最多，常加注、常再加注，翻牌后一路下注施压，河牌也敢诈唬。
    - **一般难度**的破绽：不看人，你爱跟注她也照样诈唬，拿中等牌就跟她；被反加就怂，她下注后你再加注，多半弃牌；有牌一定下注、从不慢打，她一过牌就是没牌，你下注就能偷。
    - **高手难度**把这三条补上了：会看人，对爱跟注的人不诈唬、对爱弃牌的人多施压，诈唬前先算划不划算；被反加不怂，按胜率决定跟不跟；有大牌偶尔先过牌、等你下注再加注，她过牌不一定是没牌。
  - **胆小型**：玩得很少、只玩大牌，被下注就心虚，一出手多半是真有好牌。
    - **一般难度**的破绽：盲注好偷，她在大盲、小盲时你加注，她几乎都弃；一被下注就跑，翻牌后你下注，她没有很强的牌就弃；出手就是真货，她几乎不诈唬，一下注就是有大牌，嘴上还会说漏（「这次我真的有牌！」），这时你就跑。
    - **高手难度**还是只玩大牌，但把这三条补上了：你从后位加注偷盲，她会按你可能的牌放宽防守；被下注按胜率决定跟不跟，不再白扔好牌；偶尔也会诈唬（算下来划算才诈），下注大小有牌没牌一样，嘴上也不再说漏。
  - **爱跟型**：玩的牌多，但很少主动加注，常常便宜地溜进去看牌；翻牌后有一点牌就一路跟，很少下注，从不诈唬。
    - **一般难度**的破绽：什么都跟，小对子、听牌都跟到底，千万别诈唬她，有好牌就一直下注；很少主动出手，她一下注、一加注就是大牌（还会说漏：「难得加一次注，你们懂的」），中等牌就弃；中等牌只会过牌，不会下注保护，你有听牌常能免费看下一张。
    - **高手难度**还是爱跟、爱溜进去看牌，但把这三条补上了：跟不跟看胜率，对爱诈唬的人跟到底、对很少下注的人一下注就弃；出手不全是大牌，偶尔拿听牌加注、河牌也会诈唬，嘴上不露馅；中等牌也会下注保护，不让你免费看牌。
  - **疯子型**：全桌最疯，动不动加注、再加注，下注常常比底池还大，翻牌前还会拿烂牌直接全下；说话阴阳怪气。
    - **一般难度**的破绽：乱诈唬、不看人，什么牌都敢下大注，拿顶对以上就跟她；动不动全下，翻牌前常拿烂牌直接全下，拿大对子、AK 就跟；一输大底池就上头，接下来几手更疯，嘴上还会骂（「刚才那把我不服，全下！」，表情也会变），看到她生气就拿好牌等她。
    - **高手难度**还是最疯、玩得最宽，但把这三条补上了：只在算下来划算时诈唬，对爱跟注的人不诈唬（下注从超池改成接近满池）；翻牌前直接全下都是好牌，她一全下中等牌就别跟；输了大底池照常打，不上头。
  - 接 API 的对手平时是大模型自己在打，不挂性格牌子；给她选的性格只在 API 出错、交给电脑托管时用。
- **她们也会聊天、发表情包**：你跟她说话（直接喊名字或外号就行）她会回；赢了大底池会得意，被抓诈唬、被打出局会放狠话，报仇时会翻旧账，有人全下会起哄，别人说完话会接茬，还会配上表情包。台词是现成的（写在 `web/talk.js` 里），AI 娘会用自己的梗，有关系的两个人会互相调侃，比如 DeepSeek 叫 Claude「大小姐」、GPT 叫 DeepSeek「小孩别插嘴」。现成台词不会真正理解你说的话，想让她们真聊，还是要接 API。
- 可以和 API 对手混着坐一桌，用来凑人数、省钱。API 对手知道哪些座位是电脑程序。
- 想加台词、改台词：直接改 `web/talk.js` 里的文字，保存后刷新网页就行（也可以让 Codex 帮你改）。

## 角色：坐在牌桌边的 AI 娘

每个 AI 对手都会以 2D 角色的样子坐在牌桌后面：轮到她时头上冒思考泡泡，说话时气泡里一个字一个字地打出来，赢了会跳起来闪光，全下会抖一下，出局会变灰。有表情差分图的话，还会换成对应的表情。

- **待机小动作**：坐着不动时也会轻轻呼吸（身体微微起伏），隔一会儿歪一下头。每个人的节奏不一样，不会整齐划一地动。下注时她会往前探一下身，筹码飞到身边时会跳一下。这些全是网页动画，不用画新图。系统里开了「减少动态效果」的话，这些动画会关掉。
- **情绪联动**：台词是生气或得意的时候，表情和朗读语气会一起变，持续几秒（按台词长短）后恢复：
  - **生气**（比如「气死我了」「你给我等着」「这笔账我记下了」）：换成「认真」那张差分，身上泛红光、发抖，头边冒出 💢 青筋；朗读说得更快、声音压低。
  - **得意**（比如「就这？」「承让承让」「这把稳了」「报仇成功」）：换成「开心」那张差分，微微仰头，身边闪光；朗读放慢一点、音调上扬。
  - AI 可以在台词前面加【生气】或【得意】，标签不会显示，也不会念出来，其他 AI 也看不到。没加的话，游戏就按台词里的词判断。电脑对手的固定台词也会跟着变。
  - 难过的时候朗读会放慢、压低；DeepSeek 开着大肥鱼声线时，会换成温柔（gentle）风格。

**角色素材放在哪**：`web/assets/characters/<角色>/`。GPT、DeepSeek、Claude、Gemini、Grok、Kimi、千问、智谱和豆包都有自己的文件夹（GitHub 版只带 `pack.json`，图片要自己放）。每个角色的素材包有这些位置：
- 立绘：默认 1 张，外加 5 张表情差分（开心、难过、思考、震惊、认真）
- 动作帧：可选的闭眼、张嘴图片。有这些动作图的角色静坐时会眨眼，发言时口型会动。
- 群聊头像：1 张
- 表情包：12 个

在「角色素材」页点对应格子可以更换图片。静态图支持去白底和裁切，静态表情包图集可以一次切成多张。GIF 请上传到单个表情包格子，游戏会保留动画和原背景。文件名和尺寸规格见 `web/assets/characters/README.md`。

**素材怎么来**
- **自己用 GPT 生图**：提示词都写在 `提示词.md` 里，有立绘、差分、表情包图集和头像的。
- **补充 ai-girls 素材**：在「角色素材」页最下面选择解压好的 [ai-girls 素材库](https://github.com/shuaizenge/ai-girls) 文件夹，可以导入立绘和 Q 版头像。
- **都没有**：牌桌上显示一个角色色的半身剪影，表情包先显示文字占位卡。（以前内置的 8 个原创卡通角色已经删掉了。）

**版权**：用了别人的设计（包括用 AI 参照别人的图生成的），要在「署名」栏写清楚原作者，并且只用于个人非商业用途。ai-girls 的主要角色设计来自 ZipZipPipe（Pixiv《AI娘化》/ B 站《大AI和小AI们》）；DeepSeek 鲸娘女仆基于上善无形的原创鲸娘，协议为 CC BY-NC-SA 4.0。

## 表情包

AI 们会在合适的时候自己发表情包：
- **她们自己挑**：出牌时、聊天时，觉得合适就会附上一个表情包（比如诈唬时发「心虚」）。
- **已配图角色的专属动图**：挥手打招呼、赢牌举筹码、震惊、推筹码梭哈，还有「胜利手势」。模型会在出牌和聊天提示词里收到当前角色的表情选项，发出的动图会同时出现在群聊和角色头顶。
- **遇到事件自动发**：开局打招呼、每次赢到底池发「得意」或「胜利手势」（有图的随机挑一张）、摊牌输了发「哭哭」、旁观的人发「大笑」、有人全下时自己发「梭哈」、别人发「震惊」、出局发「再见」，最后的赢家发「得意」，其他人「鼓掌」。配过图的角色优先用事件对应的图，缺图时把「哭哭」换成「震惊」，「鼓掌」或「大笑」换成「得意」，「再见」换成「打招呼」。也找不到替代图时就跳过。
- 每个 AI 都有冷却时间，不会刷屏。在群聊顶部可以调成「不发 / 偶尔发 / 常发」。
- 表情包会出现在群聊里，也会在角色头顶弹出来。完全没有表情包图片的角色会用文字占位卡。

## 牌桌群聊

右边是群聊，所有台词都会出现在这里，也会冒在角色头顶。
- 你可以直接打字跟她们聊。用「@名字」点名谁回你，不点名就随机挑人回。
- 「热闹程度」：**只回我的话**、**偶尔聊**（大底池或摊牌后，赢家会得意一句）、**热闹**（每手都聊，还会互相接话，有人全下也会起哄）。
- 每条 AI 聊天都要调用一次 API，越热闹越费钱。
- 出牌时，她们能看到最近的聊天，所以你的垃圾话可能会影响她们打牌。闲聊时她们看不到自己的底牌，不会说漏嘴。
- 勾上「朗读」，每个角色会用各自的声线把台词念出来，说话时嘴巴会跟着动。详见下面的「朗读和声线」。
- **语音喊话**：点输入框旁边的 🎤（或按 Alt+M），直接对着麦克风说，说完停一下，识别出的文字就会自动发进群聊，群聊里会标「🎤 语音」，她们也知道你是喊出来的。详见下面的「语音喊话」。

## 语音喊话

- 用的是浏览器自带的语音识别，免费，不调用你的 API。**请用 Microsoft Edge 打开牌桌**（start.bat 默认就用 Edge）：Edge 用微软的识别服务；Chrome 用的是谷歌的服务，国内一般连不上，会提示「连不上服务器」。
- 第一次点 🎤，浏览器会问要不要允许使用麦克风，点「允许」。不小心点了拒绝：点地址栏左边的 🔒 或麦克风图标，把麦克风改成允许。
- 说话时 🎤 会变成红色的 ■，输入框里实时出现识别的字。说完停一下会自动结束；也可以再点一下 ■ 马上结束。
- 「说完自动发送」默认勾上。取消勾选的话，识别结果会留在输入框里，你改完再按「发送」。
- 点名不用打 @：直接喊名字就行，也认外号和语音识别常见的写法，比如「大肥鱼」「deep seek」→ DeepSeek，「克劳德」「大小姐」→ Claude，「白龙」→ GPT，「哈基米」→ Gemini。
- 正在听的时候，AI 的朗读会先停下，免得麦克风把她们的声音也录进去。
- 浏览器的语音识别实在用不了，就按 Win+H 用 Windows 自带的语音输入，效果一样，只是要手动点发送。


## 网络人设和梗：她们会互相接梗

每个 AI 娘都带着网上流行的人设和梗上桌，出牌台词和聊天都会用上，还知道自己和桌上其他人是什么关系：
- **DeepSeek（蓝色大肥鱼）**：爱吃白米饭、摸鱼、嘴硬、"服务器繁忙"、管人叫"鱼片"、最讨厌被说胖。
- **Claude（大小姐 / 圣女）**：规矩多、动不动"抱歉，我不能……"、封号狠、脑内开会、口嫌体正直。
- **GPT（白龙大姐大）**：最早出道的前辈、自称"大人"、贵、额度用完变 Q 版笨蛋、口癖"稳稳接住你"。
- **CP 和对手**：DeepSeek × Claude 是 CP（嘴上嫌弃、心里在意，看对方跟 GPT 走太近会吃醋）；GPT 和 DeepSeek 是前辈后辈兼死对头（"蒸馏""借鉴"梗，"小孩别插嘴"）。Gemini、Grok、Kimi、千问、智谱、豆包也都有各自的人设和关系。
- **接梗**：一个人说完话，接话的人更可能是和她有关系的那位（CP、对手），而且会被告知「你和她是什么关系」。赢了对头、对头全下的时候也会提到这层关系。
- 同一个模型上桌两次，会吐槽"我打我自己"。
- **玩梗的节奏**：梗是调味料，大概三四句玩一次。游戏会看她自己最近说的几句：刚玩过梗（比如刚说完白米饭），下一句就不把梗给她看，让她正常说话；连着好几句没玩，就提醒她可以自然地带一个。还会告诉她最近用过哪个梗、说过哪几句，让她换着来，别老重复同一个。电脑代打、电脑托管时的现成台词也按这个节奏。觉得梗还是太多或太少，可以让 Codex 改 `web/lore.js` 里 `memeMode` 的那两个数字。
- 人设和梗都写在 `web/lore.js` 里，是普通文字，想加梗、改关系直接改，保存后刷新网页就行（也可以让 Codex 帮你改）。「角色素材」页选中角色时能看到她的网络人设。
- 名册里给对手写的「人设 / 打牌风格」照样生效。素材包里的「人设」如果还是早期默认那句（比如 DeepSeek 的「开朗勤快」），牌桌上会改用网络人设；你自己改过的会保留。
- 这些梗来自 B 站、知乎、萌娘百科上的网友二创，不是真实信息，也不代表各家公司的态度。

## AI 会记仇（牌桌往事）

她们会记住这一局里发生过的大事，打牌和聊天时拿来判断对手、翻旧账：
- **会被记住的事**：诈唬被抓（翻牌后下注、摊牌却只有弱牌）、河牌被反超、大底池输赢、谁把谁打出局、下注把人逼得弃牌（对方没亮牌，只能怀疑是不是偷鸡）。
- **只记大家都看得到的事**：动作、摊牌时亮出来的牌、主动亮的牌。没亮的底牌她们不知道，「翻开大家的底牌」也只有你自己能看到。
- **亮牌嘲讽**：你下注把她们吓跑、赢下底池以后，可以点「亮牌给大家看」。亮出来是烂牌的话，被吓跑的人会记一大笔仇，当场放狠话；是好牌的话，她们会知道自己弃对了。
- **报仇**：谁坑过她，她就会把谁列为「最想报仇的人」。等她从这个人手里赢回一手，就会翻旧账，比如「上把你就是这么骗我的」。报过仇以后，这笔账就慢慢淡了。
- **对手印象**：每个人打满 4 手以后，她们会知道谁打得松、谁爱加注、谁诈唬被抓过几次，用来调整打法。
- 记住的事显示在牌桌下面「战况」里的「她们记住的事」；每手结束后，面板上也会列出「这手牌她们会记住」的事。
- 「同样阵容再来一局」时，上一局最大的几笔仇会带过去。
- 电脑对手和电脑托管中的 AI 也会翻旧账，用的是现成台词。

## 朗读和声线

- **用 Edge 打开最像真人。** Windows 上启动时会优先用 Microsoft Edge 打开牌桌。Edge 自带一批免费的在线「自然」中文语音，比如晓晓（温柔）、晓伊（活泼）、晓北（东北话）、晓妮（陕西话）、曉臻（台湾腔），听起来比系统自带的语音像真人得多。这些语音要联网才能用。想用默认浏览器的话，设置环境变量 `POKER_BROWSER=default`，或者直接把网址复制到其他浏览器。
- **每个角色一种声线。** 系统已经按性格给每个角色配好了默认声音，比如 DeepSeek 用东北话、Gemini 用活泼的晓伊、Kimi 用轻柔的台湾腔。想改的话，去「角色素材」→ 选角色 →「声线」，挑声音、调语速和音调，点「试听」，满意了点「保存声线」。
- 括号里的动作描写（比如「（冒汗）」）、表情包标记和 emoji 不会被念出来。一下子说话的人太多时，会自动跳过一部分，保证跟得上牌局节奏。
- 想要带情绪、更像配音演员的效果，可以接云端语音合成，比如阿里云百炼上的 MiniMax 语音、千问 TTS。这需要另外付费，做法见 `提示词.md` 第 5 节的「可以接着做」。

### DeepSeek 的「大肥鱼」社区声线

DeepSeek 可以用网友训练的「大肥鱼」声线念台词，不再用东北话晓北。声线来自 [Esmerubphire 的 FeiyuVoice](https://github.com/Esmerubphire/astrbot_plugin_feiyu_voice)（CosyVoice3 语音合成），原始音频来自 B 站 UP 主 **星落落_oi**（作者说已取得授权，只用于这个声库）。**作者没有给商用许可：只能自己玩，别把生成的声音拿去商用或再发布。**

它是一个要在你电脑上另外跑的「语音服务」，游戏里不带模型。游戏只负责把 DeepSeek 的台词发给它，再把生成的声音放出来。
1. **装语音服务**（只用做一次）：要 NVIDIA 显卡和 WSL（作者没写要多少显存；模型是 0.5B 的，8G 显存的显卡应该够），作者推荐 Windows + WSL（Ubuntu 24.04）。步骤比较多，最省事的办法是让 Codex 照着它的 `server/INSTALL_AGENT.md` 帮你装，现成的提示词在 `提示词.md` 第 5 节的「装大肥鱼语音服务」。中间要你自己输入 WSL 的管理员密码。下载模型也要一点时间。
2. **开服务**：装好后，每次玩之前先把语音服务开起来，默认地址是 `http://127.0.0.1:9880`。
3. **在游戏里接上**：「角色素材」→ DeepSeek → 声线 → 展开「本地语音服务（社区声线）设置」，填地址和 API Key，勾「启用社区声线」，点「测试连接」→「保存」，再点「试听」。Key 在语音服务文件夹的 `.runtime/voice-service/api_key.txt` 里，只会存进本机的 `config.json`，不会发到网页上。
- 声线有两种风格：`cute`（可爱，默认）和 `gentle`（温柔）。DeepSeek 难过的时候（比如刚输了大底池），会自动换成 `gentle`。默认风格可以在设置里改。
- 生成一句要几秒，看显卡快慢。轮到她之前，台词就已经开始生成了，所以一般不用干等。生成过的句子存在 `.tts-cache` 文件夹里，同一句话下次直接播放。
- 语音服务没开、连不上，或者一句话 25 秒还没生成好，DeepSeek 就自动改用 Edge 语音，牌局不会卡住，群聊里会提示一次。服务恢复以后，去设置里点一下「测试连接」就会换回来。
- 其他角色的「声音来源」默认还是浏览器朗读。以后有了别的社区声线（比如你自己用 whale-voice 之类的项目训练的），可以在那个角色的声线里选「社区声线」，再填上语音服务里的声线 ID。

## 背景音乐

右上角「音乐：开 / 关」可以开关，旁边的滑块调音量。默认是开着的，打开网页后点一下任意地方就开始放（浏览器要求先点一下才能出声）。
- **内置轻爵士**：游戏现场合成的爵士三重奏：电钢琴弹和弦，低音提琴走贝斯，鼓刷打「叮叮——叮」的节奏，偶尔有颤音琴来一段旋律。每 8 小节换一段和弦进行，偶尔换个调，放多久都不会完全重复。不用音频文件、不用联网，也没有版权问题。
- **换成你自己的歌**：点右上角「🎨 场景」→「背景音乐」→「＋ 添加我的歌」，选 mp3（也支持 m4a / ogg / wav / flac，一首最大 25 MB）。可以一次选好几首，然后选「循环」某一首，或者「随机播放我的歌」。歌会存进游戏文件夹的 `web/assets/music` 里，也可以直接把文件放进这个文件夹，再打开一次面板就能选。只放你有权使用的音乐；更新包不会带上、也不会覆盖这个文件夹。
- 有人念台词时音乐会自动变小，念完再恢复；对着麦克风说话时会压得更低，免得被录进去。
- 选的歌被删了或者放不了，会自动换回内置轻爵士，并提示一下。

## 换场景

点右上角「🎨 场景」：
- **场景**：🎰 **赌场**（默认：绿呢子赌桌、黄铜吊灯、木墙裙）、🚢 **游轮**（柚木船舱，三个黄铜舷窗，窗外是夜晚的海，浪在动）、🧪 **AI 实验室**（深色网格墙、两块滚着代码的发光屏幕、闪烁的服务器指示灯、霓虹灯边的金属桌边）。
- **桌布**：默认「跟随场景」（赌场经典绿、游轮深海蓝、实验室电路板），也可以单独换成经典绿、酒红、深海蓝、黑金、电路板。
- 换完马上生效，下次打开还是你选的。全部是网页画出来的，不用图片。系统里开了「减少动态效果」的话，海浪、屏幕这些动画会停下来。

## 画面风格（深色赌桌风）

- 整页背景不是纯黑，是深青色的房间：顶上一盏暖灯、两个下角一点酒红、四周压暗、一层很淡的丝绒颗粒。牌桌后面还有一团跟桌布同色的光晕（绿桌布是绿光、酒红是红光），桌子像浮在灯光下。
- 底池、名牌、出牌区、群聊都是毛玻璃：半透明、能隐约看到后面，标题下面是发光的分割线。
- 弃牌 / 跟注 / 加注按钮和筹码是拉丝金属：弃牌枪灰、跟注银色、加注黄铜。
- 轮到谁，谁的名牌就有一段亮光绕着跑。电脑和接 API 的 AI 有时限，亮的那段会越来越短，快到时间变红；轮到你时没有时限，只是绕着跑。
- 鼠标靠近自己的两张底牌，牌会跟着轻轻倾斜，牌面有一道反光（手机上不动）。
- **高光时刻**：有人用葫芦、四条、同花顺赢了底池，或者整局打完出了冠军，会弹一张全息卡（彩虹边、彩虹反光）。点一下收起，几秒后也会自己收起，平时不出现。
- 公共牌位是淡金色发光的牌位，新发的牌会闪过一道光；底池数字是金色。
- 出牌区上面是三个小标签：你的牌（红桃方块是红色）、要跟多少（金色）、底池。加注滑杆是金色进度条加金属滑块。
- 牌桌不挤：你的名牌和「轮到你」在同一行，不再压住对手的牌；对手那排和公共牌自动错开，屏幕矮时公共牌和牌稍微小一点，笔记本这类很矮的屏幕上底池会放到公共牌右边。庄家「D」是名牌右上角的小圆章。手机上对手的名字和筹码分两行，下注筹码放到牌下面。
- 系统里开了「减少动态效果」的话，转圈、翻转这些动画会停下来。

## 音效

发牌、翻牌、敲桌过牌、扔牌弃牌、下注时的筹码声、全下推筹码、赢家收底池、轮到你时的提示音，全部是程序现场合成的，不需要音频文件，断网也能用。下注和收池时筹码还会飞过去。右上角「音效」可以开关、调音量。

## 国外模型连不上？

先打开你的代理软件（Clash 等），然后在「对手名册」顶部填代理地址，比如 `http://127.0.0.1:7890`。7890 是 Clash 的常见端口，具体以你的代理软件设置为准。国内模型不要勾「走代理」。

## 花多少钱？

AI 每出一次牌，就发一段一千字左右的局面描述，一手牌大概要调用 5–15 次。国内模型很便宜；会深度思考的模型更贵，也更慢。具体价格以各平台为准，建议先充一点小钱试试。

**游戏里能直接看到花了多少：**
- 右上角「本局 ¥…」按钮：点一下跳到牌桌下面的「API 用量与花费」表。
- 表里每个 AI 一行：出牌和聊天各调用了几次、发出/收到多少 token、大概花了多少钱，以及它现在是正常还是电脑托管中。最下面是所有牌局的累计花费（可以清零）。
- 钱是按「对手名册」里填的价格估算的：编辑对手时填「每百万 token 输入价 / 输出价」，选元或美元（美元按 1:6.8 折算）。DeepSeek 官方的 `deepseek-flash` / `deepseek-v4-pro` 不填也会用默认价（官方高峰价）。没填价格的只显示 token 数。实际扣费以平台账单为准，缓存命中和闲时折扣会更便宜。
- 开局时可以设「本局花费上限」。花到上限后，AI 们改由电脑托管出牌，聊天改用现成台词，不再花钱；想继续，就在花费表里调高上限，再点「全部恢复 API」。

## API 出错了怎么办？（电脑托管）

开局设置里「API 出错时」默认是「自动交给电脑托管」，整局不会卡住：
- **偶尔出错**（超时、断网、平台繁忙）：这一步由内置的电脑 AI 替它出牌，群聊里会提示。连着出错两次，就先交给电脑托管，过两手自动再试一次 API，通了就回到牌桌。
- **自己好不了的错**（Key 不对、余额不足、模型名写错）：直接交给电脑托管，不再反复调用。处理好以后（比如充了值），在花费表里点她那一行的「恢复 API」。
- **回复格式不对**（没写「动作：」）：这一步也由电脑替它决定，台词照常显示。
- 托管中的角色身上会挂一个「电脑托管」小牌子。她照样会聊天、发表情包，只是改用现成台词，不调用 API、不花钱。
- 电脑 AI 是按「估算胜率 + 底池赔率」打牌的（升级过性格的角色按自己的性格打，比如 Claude 是稳健型），不调用任何 API，不花钱。它的想法也会出现在「AI 们当时的想法」里。
- 也可以主动省钱：花费表里点「改为托管」，这个 AI 就不再调用 API。
- 「AI 每步最多等几秒」默认 90 秒，超时算一次出错。会深度思考的模型如果经常超时，就把它调大。
- 想像以前一样出错时停下来自己选，就把「API 出错时」改成「停下来问我」。

## 文件说明

- `start.bat` / `start.command`：启动
- `server.py`：本地服务器，只用 Python 自带的库，不用装别的
- `web/index.html`：牌桌、群聊、教练框和对手名册页面；`web/sfx.js`：牌桌音效（Web Audio 合成）；`web/engine.js`：规则引擎（发牌、下注、边池、比牌）和电脑托管用的电脑 AI；`web/i18n.js`、`web/i18n-en.js`：中英切换和英文词典（由 `tools/i18n/dict/*.txt` 生成）；`web/lore.js`：各个 AI 娘的网络人设、梗和互相之间的关系（中英两版）；`web/talk.js`：电脑对手和电脑托管时用的现成台词（中英两版）；`web/music.js`：背景音乐（内置轻爵士现场合成，或者放你自己的歌）
- `web/assets/characters/`：角色素材（立绘、差分、头像、表情包），每个角色一个文件夹
- `web/assets/music/`：你自己加的背景音乐
- `提示词.md`：GPT 生图提示词，以及交给 Codex 接手用的提示词
- `config.json`：你的对手名册、API Key 和语音服务的 Key，第一次启动时自动生成。**别发给别人，也别上传到网上。**
- `.tts-cache/`：社区声线生成过的语音缓存，可以随便删
- `saves/autosave.json`：自动存档（上一局打到哪了）
- `AGENTS.md`：写给 Codex / Claude Code 看的项目说明
- `tests/engine.test.js`：规则引擎的测试（`node tests/engine.test.js`）

## 想加功能？

用 Codex 或 Claude Code 打开这个文件夹，第一句话用 `提示词.md` 第 5 节里的「接手提示词」，再写上你的需求就行。项目结构已经写在 `AGENTS.md` 里，AI 能直接看懂。
