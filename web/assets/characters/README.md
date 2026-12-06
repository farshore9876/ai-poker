# 角色素材位（每个文件夹 = 一个角色）

把图片按下面的文件名放进角色文件夹，刷新网页就会生效。也可以在游戏的「角色素材」页点空格子上传，会自动去白底、裁切。缺图的格子，游戏会用内置原创角色或占位卡代替。

```
web/assets/characters/<角色id>/
├─ pack.json              名字、人设（聊天性格）、署名、取景、声线
├─ portrait.png           立绘（默认表情）★ 最重要
├─ portrait-happy.png     差分：开心（赢了）
├─ portrait-sad.png       差分：难过（输了 / 出局）
├─ portrait-think.png     差分：思考（轮到她出牌）
├─ portrait-shock.png     差分：震惊（有人全下）
├─ portrait-fierce.png    差分：认真（自己全下）
├─ portrait-blink.png     动作：闭眼一帧（静坐时眨眼）
├─ portrait-talk.png      动作：张嘴一帧（发言时切换口型）
├─ avatar.png             群聊头像（正方形，Q 版大头）
└─ stickers/              表情包，12 个，文件名固定：
   hello.png  打招呼     smug.png  得意       laugh.png  大笑      cry.png   哭哭
   shock.png  震惊       think.png 思考       allin.png  梭哈      nervous.png 心虚
   speechless.png 无语   taunt.png 挑衅       clap.png   鼓掌      bye.png   再见
```

## 图片规格
- **立绘**：透明背景（白底也行，游戏能自动去掉）。半身、坐姿到全身都可以，取景在「角色素材」页用滑块调。
- **差分**：和 `portrait.png` 的构图、姿势、大小完全一样，只换表情。这样切换时人物不会跳位置。
- **眨眼和口型**：两张动作图都和默认立绘使用同一个透明画布。闭眼只替换眼睛附近，口型只替换嘴附近。配有任一动作帧时，可从「动作预览」试看。
- **群聊头像**：正方形，512×512 左右，脸在中间。
- **表情包**：正方形，透明背景最好，人物在中间、四周留一点空。300–512 像素。
- **GIF 表情包**：在「角色素材」中选择单个表情包格子上传 `.gif`，保留原始动画和背景。直接放文件时使用同一个表情名，例如 `stickers/allin.gif`，每个格子只保留一种扩展名。整张图集导入适用于静态图。

## GPT 白色龙娘素材

成人坐姿和动作差分以 ZipZipPipe 发布的《AI娘化》第 4 页为参考，用 Codex 内置生图工具重画。头像来自《大AI和小AI们》23 秒处的 Q 版展示截帧。角色设计归 ZipZipPipe，参考素材由 ai-girls 整理，供个人非商业试玩。 [ai-girls 素材清单](https://github.com/shuaizenge/ai-girls/blob/0e4d101171fa1ee6034288748343346131cff62c/catalog.json) · [素材库署名说明](https://github.com/shuaizenge/ai-girls/blob/0e4d101171fa1ee6034288748343346131cff62c/NOTICE.md)

成人立绘保持白发、紫眼、白龙角和淡紫翅膀，绘制同一视角的坐姿、闭眼、张嘴、托腮思考、举筹码庆祝、前倾全下、惊讶、落败。坐姿取景让双手留在游戏桌沿上方。最终眨眼和口型素材沿用默认立绘的身体，只合入眼睛或嘴附近的变化。

四个循环 GIF 使用 Codex 内置生图工具生成的动作帧。给工具的指令是以同一张白龙娘图为参考，保留白发、紫眼、龙角、淡紫翅膀和白龙尾，每个动作画六个连续姿势。挥手和举筹码全程使用同一只手。每张 GIF 为 320×320，以 10 帧/秒往返播放，每秒循环一次。

## DeepSeek 蓝色鲸娘素材

鲸鱼娘角色原设为上善无形，DeepSeek 女仆造型由 ZipZipPipe 二次设计。成人坐姿、Q 版动图和头像分别以《AI娘化》第 1 页及《大AI和小AI们》05 秒处的 Q 版展示为参考。试玩版的改编素材采用 CC BY-NC-SA 4.0，使用时请保留署名、限非商业用途，并以同样许可共享改编素材。 [《AI娘化》原作](https://www.pixiv.net/artworks/148186519) · [Q 版展示](https://www.bilibili.com/video/BV1tE9XBbErS/) · [ai-girls 素材清单](https://github.com/shuaizenge/ai-girls/blob/0e4d101171fa1ee6034288748343346131cff62c/catalog.json) · [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans)

成人动作保留深蓝长发、鲸耳、白色花边发箍、蓝色蝴蝶结和鲸尾。举筹码庆祝和推筹码全下沿用同一坐姿取景，眨眼和口型只改脸部各自的区域。四张 Q 版 GIF 各用六个姿势往返播放，画布 320×320，10 帧/秒。

## Claude 橙发书娘素材

角色设计来自 ZipZipPipe，成人坐姿参考《AI娘化》第 3 页，Q 版参考《大AI和小AI们》17 秒处的展示。坐姿、头像和动图是用于个人非商业试玩的改编，保留原作者和 ai-girls 素材来源署名。 [《AI娘化》原作](https://www.pixiv.net/artworks/148186519) · [Q 版展示](https://www.bilibili.com/video/BV1tE9XBbErS/) · [ai-girls 素材清单](https://github.com/shuaizenge/ai-girls/blob/0e4d101171fa1ee6034288748343346131cff62c/catalog.json)

Claude 保留橙色长发、花饰、黑缎带和皮面书。眨眼和口型沿用同一张成人坐姿，只替换眼睛或嘴部。四个 Q 版动图均为 320×320、10 帧/秒，头部位置经逐帧核对。

## Gemini 星星猫娘素材

角色设计来自 ZipZipPipe，成人坐姿参考《AI娘化》第 5 页，Q 版参考《大AI和小AI们》11 秒处的展示。坐姿、头像和动图是用于个人非商业试玩的改编，保留原作者和 ai-girls 素材来源署名。 [《AI娘化》原作](https://www.pixiv.net/artworks/148186519) · [Q 版展示](https://www.bilibili.com/video/BV1tE9XBbErS/) · [ai-girls 素材清单](https://github.com/shuaizenge/ai-girls/blob/0e4d101171fa1ee6034288748343346131cff62c/catalog.json)

Gemini 保留蓝紫渐变长发、猫耳、尾巴、星星发饰和一粉一金的眼睛。眨眼和口型以同一张成人坐姿为底图。四张 Q 版 GIF 均为 320×320、10 帧/秒，举筹码动作使用带星星图案的金色筹码。

## Grok 金发蝠翼素材

角色设计来自 ZipZipPipe，成人坐姿参考《AI娘化》第 8 页，Q 版参考《大AI和小AI们》29 秒处的展示。坐姿、头像和动图是用于个人非商业试玩的改编，保留原作者和 ai-girls 素材来源署名。 [《AI娘化》原作](https://www.pixiv.net/artworks/148186519) · [Q 版展示](https://www.bilibili.com/video/BV1tE9XBbErS/) · [ai-girls 素材清单](https://github.com/shuaizenge/ai-girls/blob/0e4d101171fa1ee6034288748343346131cff62c/catalog.json)

Grok 保留蓝眼睛、金色双马尾、黑缎带、小王冠、蝠翼形发饰和黑红礼服。眨眼与口型以同一张成人坐姿为底图。四张 Q 版 GIF 均为 320×320、10 帧/秒，赢牌时举一枚带蝠纹的金筹码。

## Kimi 月亮与音符素材

角色设计来自 ZipZipPipe，成人坐姿参考《AI娘化》第 6 页，Q 版参考《大AI和小AI们》41 秒处的展示。坐姿、头像和动图是用于个人非商业试玩的改编，保留原作者和 ai-girls 素材来源署名。 [《AI娘化》原作](https://www.pixiv.net/artworks/148186519) · [Q 版展示](https://www.bilibili.com/video/BV1tE9XBbErS/) · [ai-girls 素材清单](https://github.com/shuaizenge/ai-girls/blob/0e4d101171fa1ee6034288748343346131cff62c/catalog.json)

Kimi 保留银白长发、淡紫眼睛、月亮发饰与星月音符披肩。眨眼和口型以同一张成人坐姿为底图。四张 Q 版 GIF 均为 320×320、10 帧/秒，赢牌时举一枚带月纹的金筹码。

## 千问蓝白折扇素材

角色设计来自 ZipZipPipe，成人坐姿参考《AI娘化》第 13 页，Q 版参考《大AI和小AI们》53 秒处的展示。坐姿、头像和动图是用于个人非商业试玩的改编，保留原作者和 ai-girls 素材来源署名。 [《AI娘化》原作](https://www.pixiv.net/artworks/148186519) · [Q 版展示](https://www.bilibili.com/video/BV1tE9XBbErS/) · [ai-girls 素材清单](https://github.com/shuaizenge/ai-girls/blob/0e4d101171fa1ee6034288748343346131cff62c/catalog.json)

千问保留蓝紫长辫、流苏小帽、金边蓝白礼服和折扇。眨眼和口型以同一张成人坐姿为底图。四张 Q 版 GIF 均为 320×320、10 帧/秒，打招呼时轻轻展开折扇。

## 智谱黑白书册素材

角色设计来自 ZipZipPipe，成人坐姿参考《AI娘化》第 7 页，Q 版参考《大AI和小AI们》35 秒处的展示。坐姿、头像和动图是用于个人非商业试玩的改编，保留原作者和 ai-girls 素材来源署名。 [《AI娘化》原作](https://www.pixiv.net/artworks/148186519) · [Q 版展示](https://www.bilibili.com/video/BV1tE9XBbErS/) · [ai-girls 素材清单](https://github.com/shuaizenge/ai-girls/blob/0e4d101171fa1ee6034288748343346131cff62c/catalog.json)

智谱保留黑色长发、黑白裙装和笔记本，成人版还有黑白兽耳和推到额顶的眼罩。眨眼和口型以同一张成人坐姿为底图。四张 Q 版 GIF 均为 320×320、10 帧/秒，打招呼时一只手抱书，另一只手挥动。

## 默认对应关系
名册里的对手会按平台自动用对应的角色：OpenAI→`gpt`，Anthropic→`claude`，Google→`gemini`，DeepSeek→`deepseek`，Kimi→`kimi`，千问→`qwen`，智谱→`glm`，豆包→`doubao`，xAI→`grok`。也可以在名册的编辑页手动换。

## pack.json 示例
```json
{
  "name": "DeepSeek",
  "personality": "开朗勤快，算牌很精，偶尔一句扎心话",
  "credit": "立绘基于 xxx 的设计（CC BY-NC-SA 4.0）",
  "frame": { "z": 1.9, "x": 0, "y": 3 },
  "voice": { "name": "Microsoft Xiaobei Online (Natural) - Chinese (Northeastern Mandarin)", "rate": 1.04, "pitch": 1.0 }
}
```
`voice` 是朗读用的声线（浏览器里的语音名 + 语速 + 音调），在「角色素材」页「声线」里试听、保存即可，不用手写。`credit` 会显示在牌桌右下角。用了别人的设计（包括用 AI 参照别人的图生成的），一定要写清楚原作者。
