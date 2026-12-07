#!/usr/bin/env python3
"""AI 德州扑克 · 本地服务器

只用 Python 标准库，不需要 pip 安装任何东西。
作用：
  1. 托管 web/ 里的牌桌网页
  2. 保存「对手名册」（config.json，里面有你的 API Key，别发给别人）
  3. 替网页去调用各家大模型 API —— Key 只留在你电脑上，不会进浏览器

启动：双击 start.bat（Windows）/ start.command（Mac），或者命令行 python server.py
"""
import hashlib
import json
import os
import re
import socket
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
WEB = ROOT / "web"
CONFIG = ROOT / "config.json"
TTS_CACHE = ROOT / ".tts-cache"  # 社区声线生成过的语音，同一句话不用再生成一次
SAVES = ROOT / "saves"  # 自动存档：关掉网页、换浏览器、端口变了，都能接着上一局
LOCK = threading.Lock()
HOST = "127.0.0.1"
LOCAL_NAMES = ("127.0.0.1", "localhost", "::1")

SYSTEM_PROMPT = "你是一名德州扑克玩家，正在参加一场 AI 牌局。认真分析局面后做决定，并严格按要求的格式回复，不要透露自己的底牌。"
COACH_SYSTEM = "你是一位耐心又风趣的德州扑克教练，坐在玩家身后小声给他出主意。你只能看到他本人的底牌和桌上公开的信息，不要编造看不到的东西。用简体中文、大白话，严格按要求的格式回复。"
CHAT_SYSTEM = "你是一个坐在德州扑克牌桌边的动漫风格角色，正在和牌友们边打牌边闲聊。只用一句简短、口语化、有个性的中文回应，不要旁白，不要加引号或名字前缀。"
# 英文模式（网页切到 English 时 /api/ask 带 lang=en）用的系统提示词
SYSTEM_PROMPT_EN = "You are a Texas Hold'em player in an AI poker game. Think the situation through before deciding, reply strictly in the requested format, and never reveal your hole cards. Reply in English."
COACH_SYSTEM_EN = "You are a patient, witty Texas Hold'em coach sitting behind the player and whispering advice. You can only see this player's hole cards and the public information at the table; don't make up anything you can't see. Use plain, simple English and reply strictly in the requested format."
CHAT_SYSTEM_EN = "You are an anime-style character sitting at a Texas Hold'em table, chatting with the other players while you play. Reply with just one short, casual line in English that shows your personality. No narration, no quotes, no name prefix."
SYSTEMS = {"zh": (SYSTEM_PROMPT, CHAT_SYSTEM, COACH_SYSTEM), "en": (SYSTEM_PROMPT_EN, CHAT_SYSTEM_EN, COACH_SYSTEM_EN)}

# 英文模式下的出错信息：网页请求带 X-Lang: en 时，send_json 把 "error" 换成英文。
# 左边是中文原文（{0} {1} 是会变的部分），右边是英文；加新的出错信息时这里也加一条。
ERR_EN = [
    ("config.json 读不了（{0}）。可以删掉它，重启后会重新生成默认名册。", "Can't read config.json ({0}). You can delete it; a default roster is created on the next start."),
    ("语音服务地址要以 http:// 开头，比如 http://127.0.0.1:9880", "The voice service address must start with http://, e.g. http://127.0.0.1:9880"),
    ("声线 ID 和风格只能用英文、数字、- 和 _", "Voice ID and style may only use letters, digits, - and _"),
    ("语音服务的 API Key 不对。它在语音服务文件夹的 .runtime/voice-service/api_key.txt 里。", "Wrong API key for the voice service. It's in .runtime/voice-service/api_key.txt in the voice service folder."),
    ("语音服务出错（HTTP {0}）：{1}", "Voice service error (HTTP {0}): {1}"),
    ("语音服务出错（HTTP {0}）", "Voice service error (HTTP {0})"),
    ("语音服务太久没回应（可能在排队生成，或者显卡忙）。", "The voice service took too long to respond (it may be queued, or the GPU is busy)."),
    ("连不上语音服务 {0}：先把语音服务开起来（{1}）", "Can't reach the voice service {0}: start the voice service first ({1})"),
    ("语音服务返回的不是 JSON，地址是不是填错了？", "The voice service didn't return JSON. Is the address wrong?"),
    ("还没填语音服务地址", "No voice service address yet"),
    ("没有要念的字", "Nothing to read aloud"),
    ("声线 ID 或风格不对", "Wrong voice ID or style"),
    ("语音服务没返回任务编号，版本可能对不上。", "The voice service returned no job ID; the versions may not match."),
    ("语音生成失败：{0}", "Voice generation failed: {0}"),
    ("语音生成超过 {0} 秒还没好。", "Voice generation took more than {0} seconds."),
    ("语音服务返回的不是 WAV 声音。", "The voice service didn't return WAV audio."),
    ("HTTP {0}（Key 不对或没开通）：{1}", "HTTP {0} (wrong key, or the service isn't activated): {1}"),
    ("HTTP {0}（余额不足，去平台充值）：{1}", "HTTP {0} (out of credit; top up on the platform): {1}"),
    ("HTTP {0}（没权限，或这个地区不让用）：{1}", "HTTP {0} (no permission, or not available in this region): {1}"),
    ("HTTP {0}（模型名或接口地址不对，试试「获取模型列表」）：{1}", "HTTP {0} (wrong model name or endpoint; try \"Get model list\"): {1}"),
    ("HTTP {0}（请求太频繁或额度用完了）：{1}", "HTTP {0} (too many requests, or quota used up): {1}"),
    ("HTTP {0}：{1}", "HTTP {0}: {1}"),
    ("{0} 等了 {1} 秒没回复（超时）", "{0} didn't reply within {1} seconds (timeout)"),
    ("国外模型需要开代理，可在「对手名册」顶部填代理地址。", "Overseas models need a proxy; set the proxy address at the top of the Roster."),
    ("检查网络，或试试勾上「走代理」。", "Check your network, or try ticking \"Use proxy\"."),
    ("本地模型没启动？先打开 Ollama。", "Local model not running? Start Ollama first."),
    ("连不上 {0}：{1}。{2}", "Can't reach {0}: {1}. {2}"),
    ("{0} 返回的不是 JSON：{1}", "{0} didn't return JSON: {1}"),
    ("这是「手动转述」座位，不走 API。", "This is a manual-relay seat; it doesn't use an API."),
    ("还没填接口地址（base_url）。", "No endpoint address (base_url) yet."),
    ("{0} 还没填 API Key。", "{0} has no API key yet."),
    ("这个对手", "This opponent"),
    ("还没填模型名，点「获取模型列表」挑一个。", "No model name yet; click \"Get model list\" and pick one."),
    ("返回格式看不懂：{0}", "Couldn't understand the response: {0}"),
    ("模型返回了空内容（可能思考把 token 用完了，可在 config.json 给它加大 max_tokens）。", "The model returned nothing (thinking may have used up its tokens; raise max_tokens for it in config.json)."),
    ("角色文件夹名只能用英文、数字、- 和 _", "Character folder names may only use letters, digits, - and _"),
    ("不认识的素材位：{0}", "Unknown asset slot: {0}"),
    ("图片格式不支持，请用 PNG / JPG / WEBP / GIF", "Unsupported image format; use PNG / JPG / WEBP / GIF"),
    ("图片太大（超过 25MB）", "Image too large (over 25 MB)"),
    ("GIF 文件格式有误", "Invalid GIF file"),
    ("存档内容不对", "Invalid save data"),
    ("存档太大", "Save too large"),
    ("文件名不能用 \\ / : * ? \" < > | 这些字符，也不能太长", "File names can't contain \\ / : * ? \" < > | and can't be too long"),
    ("只支持 mp3 / m4a / aac / ogg / wav / flac / webm", "Only mp3 / m4a / aac / ogg / wav / flac / webm are supported"),
    ("读不了这个文件", "Can't read this file"),
    ("文件太大（一首最多 25 MB）", "File too large (25 MB per song at most)"),
    ("文件太小，不像是一首歌", "File too small to be a song"),
    ("名字不合法", "Invalid name"),
    ("请求太大", "Request too large"),
    ("名册里找不到这个对手，可能被删了。", "This opponent isn't in the roster; it may have been deleted."),
    ("未知接口", "Unknown endpoint"),
]
_ERR_EXACT, _ERR_PATS = {}, []
for _zh, _en in ERR_EN:
    if "{0}" not in _zh:
        _ERR_EXACT[_zh] = _en
        continue
    _parts = re.split(r"(\{\d\})", _zh)
    _ERR_PATS.append((re.compile("^" + "".join("(.*?)" if re.fullmatch(r"\{\d\}", x) else re.escape(x) for x in _parts) + "$", re.S),
                      [int(x[1]) for x in _parts if re.fullmatch(r"\{\d\}", x)], _en, len(re.sub(r"\{\d\}", "", _zh))))
_ERR_PATS.sort(key=lambda x: -x[3])
_HAN = re.compile("[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]")  # 汉字或全角标点


def err_en(msg, depth=0):
    """把服务器的中文出错信息换成英文；套不上的部分（平台原样返回的错误等）保持原样。"""
    if not isinstance(msg, str) or depth > 3 or not _HAN.search(msg):
        return msg
    if msg in _ERR_EXACT:
        return _ERR_EXACT[msg]
    for rx, idx, en, _n in _ERR_PATS:
        m = rx.match(msg)
        if m:
            vals = {n: err_en(m.group(k + 1), depth + 1) for k, n in enumerate(idx)}
            return re.sub(r"\{(\d)\}", lambda x: vals.get(int(x.group(1)), x.group(0)), en)
    return msg

DEFAULT_CONFIG = {
    "proxy": "",
    "models": [
        {"id": "gpt", "name": "GPT", "provider": "openai", "api": "openai",
         "base_url": "https://api.openai.com/v1", "model": "gpt-5.6", "api_key": "", "use_proxy": True, "persona": ""},
        {"id": "claude", "name": "Claude", "provider": "anthropic", "api": "anthropic",
         "base_url": "https://api.anthropic.com", "model": "claude-sonnet-5-5", "api_key": "", "use_proxy": True, "persona": ""},
        {"id": "gemini", "name": "Gemini", "provider": "gemini", "api": "openai",
         "base_url": "https://generativelanguage.googleapis.com/v1beta/openai", "model": "", "api_key": "", "use_proxy": True, "persona": ""},
        {"id": "deepseek", "name": "DeepSeek", "provider": "deepseek", "api": "openai",
         "base_url": "https://api.deepseek.com", "model": "deepseek-flash", "api_key": "", "use_proxy": False, "persona": ""},
        {"id": "grok", "name": "Grok", "provider": "xai", "api": "openai",
         "base_url": "https://api.x.ai/v1", "model": "", "api_key": "", "use_proxy": True, "persona": ""},
        {"id": "kimi", "name": "Kimi", "provider": "kimi", "api": "openai",
         "base_url": "https://api.moonshot.cn/v1", "model": "kimi-k2.6", "api_key": "", "use_proxy": False, "persona": ""},
        {"id": "qwen", "name": "千问", "provider": "qwen", "api": "openai",
         "base_url": "https://dashscope.aliyuncs.com/compatible-mode/v1", "model": "qwen-plus", "api_key": "", "use_proxy": False, "persona": ""},
        {"id": "glm", "name": "智谱", "provider": "zhipu", "api": "openai",
         "base_url": "https://open.bigmodel.cn/api/paas/v4", "model": "", "api_key": "", "use_proxy": False, "persona": ""},
        {"id": "web-chatgpt", "name": "网页版ChatGPT", "provider": "manual", "api": "manual",
         "base_url": "https://chatgpt.com/", "model": "", "api_key": "", "use_proxy": False, "persona": ""},
    ],
}
FIELDS = ("id", "name", "provider", "api", "base_url", "model", "api_key", "use_proxy", "persona", "max_tokens", "extra", "character", "pack",
          "price_in", "price_out", "price_cur")


class ApiError(Exception):
    """kind = "fatal"：自己不会好（Key 错、没余额、模型名错），别再自动重试；
    kind = "temp"：超时、断网、限流、服务器抽风，过一会儿可能就好了。
    usage：出错前已经花掉的 token（例如思考把 max_tokens 用完、返回空内容）。"""

    def __init__(self, msg, kind="temp", usage=None):
        super().__init__(msg)
        self.kind = kind
        self.usage = usage


def _num(v):
    try:
        f = float(v)
        return f if f >= 0 else None
    except (TypeError, ValueError):
        return None


# ---------------- config ----------------
def load_config():
    with LOCK:
        if not CONFIG.exists():
            save_config_unlocked(DEFAULT_CONFIG)
        try:
            cfg = json.loads(CONFIG.read_text(encoding="utf-8"))
        except Exception as e:  # 配置文件被改坏了
            raise ApiError(f"config.json 读不了（{e}）。可以删掉它，重启后会重新生成默认名册。")
    cfg.setdefault("proxy", "")
    cfg.setdefault("models", [])
    return cfg


def save_config_unlocked(cfg):
    tmp = CONFIG.with_suffix(".tmp")
    tmp.write_text(json.dumps(cfg, ensure_ascii=False, indent=2), encoding="utf-8")
    os.replace(tmp, CONFIG)


def is_local(entry):
    u = (entry.get("base_url") or "").lower()
    return "localhost" in u or "127.0.0.1" in u


def needs_key(entry):
    return entry.get("api") != "manual" and not is_local(entry)


def public_config(cfg):
    out = []
    for m in cfg["models"]:
        pm = {k: m.get(k) for k in FIELDS if k != "api_key"}
        key = m.get("api_key") or ""
        pm["has_key"] = bool(key)
        pm["key_hint"] = (key[:3] + "…" + key[-4:]) if len(key) > 10 else ("已填" if key else "")
        pm["ready"] = m.get("api") == "manual" or bool(m.get("model")) and (bool(key) or not needs_key(m))
        out.append(pm)
    return {"proxy": cfg.get("proxy", ""), "models": out, "voice_service": public_voice(cfg)}


# ---------- 社区声线：本地语音服务（比如大肥鱼声线 FeiyuVoice，CosyVoice3 + RVC） ----------
# 接口：POST /v1/speech {voice,text,style} → 202 {id}；GET /v1/jobs/{id} → {status}；GET /v1/jobs/{id}/audio → WAV。
# Key 只存在 config.json 的 voice_service 里，网页只拿到 has_key / key_hint。
VOICE_DEFAULT = {"enabled": False, "base_url": "http://127.0.0.1:9880", "api_key": "", "voice": "feiyu", "style": "cute"}


def voice_cfg(cfg):
    v = dict(VOICE_DEFAULT)
    saved = cfg.get("voice_service") if isinstance(cfg.get("voice_service"), dict) else {}
    v.update({k: saved[k] for k in VOICE_DEFAULT if k in saved})
    return v


def public_voice(cfg):
    v = voice_cfg(cfg)
    key = v.pop("api_key") or ""
    v["has_key"] = bool(key)
    v["key_hint"] = (key[:3] + "…" + key[-4:]) if len(key) > 10 else ("已填" if key else "")
    return v


def save_voice(cfg, body):
    v = voice_cfg(cfg)
    url = str(body.get("base_url") or "").strip().rstrip("/")
    if url and not re.match(r"^https?://[^\s/]+(:\d+)?(/[^\s]*)?$", url):
        raise ApiError("语音服务地址要以 http:// 开头，比如 http://127.0.0.1:9880")
    v["base_url"] = url or VOICE_DEFAULT["base_url"]
    if body.get("api_key"):
        v["api_key"] = str(body["api_key"]).strip()
    if body.get("clear_key"):
        v["api_key"] = ""
    for k in ("voice", "style"):
        val = str(body.get(k) or "").strip()
        if val and not re.match(r"^[\w.\-]{1,40}$", val):
            raise ApiError("声线 ID 和风格只能用英文、数字、- 和 _")
        v[k] = val or VOICE_DEFAULT[k]
    v["enabled"] = bool(body.get("enabled"))
    cfg["voice_service"] = v
    with LOCK:
        save_config_unlocked(cfg)
    return public_voice(cfg)


_LOCAL_OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}))  # 本机服务不走代理


def voice_http(v, method, path, body=None, timeout=20, raw=False):
    hdr = {"Accept": "application/json"}
    if v.get("api_key"):
        hdr["Authorization"] = "Bearer " + v["api_key"]
    data = None
    if body is not None:
        data = json.dumps(body, ensure_ascii=False).encode("utf-8")
        hdr["Content-Type"] = "application/json"
    req = urllib.request.Request(v["base_url"].rstrip("/") + path, data=data, headers=hdr, method=method)
    try:
        with _LOCAL_OPENER.open(req, timeout=timeout) as r:
            out = r.read(32 * 1024 * 1024 + 1)
    except urllib.error.HTTPError as e:
        try:
            detail = json.loads(e.read().decode("utf-8", "replace")).get("detail")
        except Exception:
            detail = ""
        if e.code in (401, 403):
            raise ApiError("语音服务的 API Key 不对。它在语音服务文件夹的 .runtime/voice-service/api_key.txt 里。", "fatal")
        raise ApiError(f"语音服务出错（HTTP {e.code}）{('：' + str(detail)[:120]) if detail else ''}")
    except urllib.error.URLError as e:
        reason = getattr(e, "reason", e)
        if isinstance(reason, (socket.timeout, TimeoutError)):
            raise ApiError("语音服务太久没回应（可能在排队生成，或者显卡忙）。")
        raise ApiError(f"连不上语音服务 {v['base_url']}：先把语音服务开起来（{str(reason)[:60]}）", "fatal")
    except (socket.timeout, TimeoutError):
        raise ApiError("语音服务太久没回应（可能在排队生成，或者显卡忙）。")
    if raw:
        return out
    try:
        return json.loads(out.decode("utf-8") or "{}")
    except Exception:
        raise ApiError("语音服务返回的不是 JSON，地址是不是填错了？")


def voice_test(cfg, body):
    v = voice_cfg(cfg)
    if body.get("base_url"):
        v["base_url"] = str(body["base_url"]).strip().rstrip("/")
    if body.get("api_key"):
        v["api_key"] = str(body["api_key"]).strip()
    t = time.time()
    health = voice_http(v, "GET", "/health", timeout=8)
    caps = voice_http(v, "GET", "/v1/capabilities", timeout=8)
    return {"ok": True, "ms": int((time.time() - t) * 1000), "health": health, "capabilities": caps}


def tts(cfg, body):
    """生成一句话的语音，返回 WAV 字节。同样的话会用缓存。"""
    v = voice_cfg(cfg)
    if not v["base_url"]:
        raise ApiError("还没填语音服务地址", "fatal")
    text = re.sub(r"\s+", " ", str(body.get("text") or "")).strip()[:120]
    if not text:
        raise ApiError("没有要念的字")
    voice = str(body.get("voice") or v["voice"]).strip()
    style = str(body.get("style") or v["style"]).strip()
    if not re.match(r"^[\w.\-]{1,40}$", voice) or not re.match(r"^[\w.\-]{1,40}$", style):
        raise ApiError("声线 ID 或风格不对", "fatal")
    key = hashlib.sha1(f"{v['base_url']}|{voice}|{style}|{text}".encode("utf-8")).hexdigest()
    f = TTS_CACHE / f"{key}.wav"
    if f.is_file():
        return f.read_bytes()
    job = voice_http(v, "POST", "/v1/speech", {"voice": voice, "text": text, "style": style}, timeout=20)
    jid = str(job.get("id") or job.get("job_id") or "")
    if not re.match(r"^[0-9A-Za-z_\-]{6,64}$", jid):
        raise ApiError("语音服务没返回任务编号，版本可能对不上。")
    limit = min(120, max(5, _num(body.get("timeout")) or 45))
    t0, st = time.time(), {}
    while time.time() - t0 < limit:
        st = voice_http(v, "GET", "/v1/jobs/" + jid, timeout=10)
        status = st.get("status")
        if status == "success":
            break
        if status in ("failed", "interrupted", "error", "cancelled"):
            raise ApiError("语音生成失败：" + str(st.get("error") or status)[:120])
        time.sleep(0.25)
    else:
        raise ApiError(f"语音生成超过 {int(limit)} 秒还没好。")
    audio = voice_http(v, "GET", f"/v1/jobs/{jid}/audio", timeout=20, raw=True)
    if audio[:4] != b"RIFF" or len(audio) > 32 * 1024 * 1024:
        raise ApiError("语音服务返回的不是 WAV 声音。")
    try:
        TTS_CACHE.mkdir(exist_ok=True)
        f.write_bytes(audio)
        old = sorted(TTS_CACHE.glob("*.wav"), key=lambda p: p.stat().st_mtime)
        for p in old[:-400]:  # 最多留 400 句
            p.unlink(missing_ok=True)
    except OSError:
        pass
    return audio


def merge_entry(incoming, saved_models):
    """网页传来的条目里 api_key 为空 = 保持原来的 Key 不变。"""
    old = next((m for m in saved_models if m.get("id") == incoming.get("id")), None)
    entry = {k: v for k, v in (old or {}).items() if k in FIELDS}
    entry.update({k: incoming.get(k) for k in FIELDS if k != "api_key" and incoming.get(k) is not None})
    entry.setdefault("api", "openai")
    entry["base_url"] = (entry.get("base_url") or "").strip()
    entry["model"] = (entry.get("model") or "").strip()
    key = (incoming.get("api_key") or "").strip()
    entry["api_key"] = key if key else (old.get("api_key", "") if old else "")
    entry["use_proxy"] = bool(entry.get("use_proxy", True))
    # 价格（每百万 token），只用来在网页上估算花费；不填 = 不估算
    for k in ("price_in", "price_out"):
        v = _num(entry.get(k)) if entry.get(k) not in (None, "") else None
        if v is None:
            entry.pop(k, None)
        else:
            entry[k] = v
    if entry.get("price_cur") not in ("CNY", "USD"):
        entry.pop("price_cur", None)
    return entry


# ---------------- model calls ----------------
def opener_for(entry, cfg):
    if entry.get("use_proxy", True):
        p = (cfg.get("proxy") or "").strip()
        if p:
            if "://" not in p:
                p = "http://" + p
            return urllib.request.build_opener(urllib.request.ProxyHandler({"http": p, "https": p}))
        return urllib.request.build_opener()  # 跟随系统/环境变量代理
    return urllib.request.build_opener(urllib.request.ProxyHandler({}))  # 直连


def http_json(entry, cfg, method, url, headers, body=None, timeout=180):
    data = json.dumps(body, ensure_ascii=False).encode("utf-8") if body is not None else None
    h = {"Content-Type": "application/json", "User-Agent": "ai-poker-local/1.0"}
    h.update(headers)
    req = urllib.request.Request(url, data=data, method=method, headers=h)
    host = url.split("/")[2] if "//" in url else url
    try:
        with opener_for(entry, cfg).open(req, timeout=timeout) as r:
            raw = r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8", "replace")
        msg = raw
        try:
            j = json.loads(raw)
            if isinstance(j, list) and j:
                j = j[0]
            if isinstance(j, dict):
                err = j.get("error")
                msg = err.get("message") if isinstance(err, dict) else (err or j.get("message") or raw)
        except Exception:
            pass
        hint = {401: "（Key 不对或没开通）", 402: "（余额不足，去平台充值）", 403: "（没权限，或这个地区不让用）",
                404: "（模型名或接口地址不对，试试「获取模型列表」）", 429: "（请求太频繁或额度用完了）"}.get(e.code, "")
        raise ApiError(f"HTTP {e.code}{hint}：{str(msg)[:300]}", "fatal" if e.code in (401, 402, 403, 404) else "temp")
    except urllib.error.URLError as e:
        if isinstance(e.reason, (socket.timeout, TimeoutError)):
            raise ApiError(f"{host} 等了 {timeout} 秒没回复（超时）")
        tip = "国外模型需要开代理，可在「对手名册」顶部填代理地址。" if entry.get("use_proxy", True) else "检查网络，或试试勾上「走代理」。"
        if is_local(entry):
            tip = "本地模型没启动？先打开 Ollama。"
        raise ApiError(f"连不上 {host}：{e.reason}。{tip}")
    except (socket.timeout, TimeoutError):
        raise ApiError(f"{host} 等了 {timeout} 秒没回复（超时）")
    try:
        return json.loads(raw)
    except Exception:
        raise ApiError(f"{host} 返回的不是 JSON：{raw[:200]}")


def anthropic_base(entry):
    base = (entry.get("base_url") or "https://api.anthropic.com").rstrip("/")
    return base if base.endswith("/v1") else base + "/v1"


def check_entry(entry):
    if entry.get("api") == "manual":
        raise ApiError("这是「手动转述」座位，不走 API。", "fatal")
    if not entry.get("base_url"):
        raise ApiError("还没填接口地址（base_url）。", "fatal")
    if needs_key(entry) and not entry.get("api_key"):
        raise ApiError(f"{entry.get('name', '这个对手')} 还没填 API Key。", "fatal")


def _int(v):
    try:
        return max(0, int(v or 0))
    except (TypeError, ValueError):
        return 0


def read_usage(j, api, sent_chars, reply_chars):
    """从返回里取 token 用量。各家字段名不一样；实在没有就按字数粗估（est=True）。"""
    u = j.get("usage") if isinstance(j, dict) else None
    if isinstance(u, dict):
        if api == "anthropic":
            cached = _int(u.get("cache_read_input_tokens"))
            tin = _int(u.get("input_tokens")) + _int(u.get("cache_creation_input_tokens")) + cached
            tout = _int(u.get("output_tokens"))
        else:
            tin = _int(u.get("prompt_tokens") or u.get("input_tokens"))
            tout = _int(u.get("completion_tokens") or u.get("output_tokens"))
            det = u.get("prompt_tokens_details") if isinstance(u.get("prompt_tokens_details"), dict) else {}
            cached = _int(u.get("prompt_cache_hit_tokens") or det.get("cached_tokens"))
        if tin or tout:
            return {"in": tin, "out": tout, "cached": cached, "est": False}
    # 粗估：中文大约 1 字 ≈ 1 token，英文更少；宁可估高一点
    return {"in": int(sent_chars * 0.8) + 20, "out": int(reply_chars * 0.8) + 5, "cached": 0, "est": True}


def call_model(entry, cfg, prompt, timeout=180, system=None):
    """返回 (text, usage)。"""
    check_entry(entry)
    if not entry.get("model"):
        raise ApiError("还没填模型名，点「获取模型列表」挑一个。", "fatal")
    key = entry.get("api_key") or "local"
    extra = entry.get("extra") if isinstance(entry.get("extra"), dict) else {}
    system = system or SYSTEM_PROMPT
    sent = len(system) + len(prompt)
    if entry.get("api") == "anthropic":
        body = {"model": entry["model"], "max_tokens": int(entry.get("max_tokens") or 2048), "system": system,
                "messages": [{"role": "user", "content": prompt}]}
        body.update(extra)
        j = http_json(entry, cfg, "POST", anthropic_base(entry) + "/messages",
                      {"x-api-key": key, "anthropic-version": "2023-06-01"}, body, timeout)
        text = "".join(b.get("text", "") for b in j.get("content", []) if isinstance(b, dict) and b.get("type") == "text")
    else:
        body = {"model": entry["model"], "messages": [{"role": "system", "content": system}, {"role": "user", "content": prompt}]}
        if entry.get("max_tokens"):
            body["max_tokens"] = int(entry["max_tokens"])
        body.update(extra)
        j = http_json(entry, cfg, "POST", entry["base_url"].rstrip("/") + "/chat/completions",
                      {"Authorization": "Bearer " + key}, body, timeout)
        try:
            content = j["choices"][0]["message"].get("content")
        except Exception:
            raise ApiError("返回格式看不懂：" + json.dumps(j, ensure_ascii=False)[:200], usage=read_usage(j, "openai", sent, 0))
        if isinstance(content, list):
            content = "".join(p.get("text", "") for p in content if isinstance(p, dict))
        text = content or ""
    text = text.strip()
    usage = read_usage(j, entry.get("api"), sent, len(text))
    if not text:
        raise ApiError("模型返回了空内容（可能思考把 token 用完了，可在 config.json 给它加大 max_tokens）。", usage=usage)
    return text, usage


def list_models(entry, cfg):
    check_entry(entry)
    key = entry.get("api_key") or "local"
    if entry.get("api") == "anthropic":
        j = http_json(entry, cfg, "GET", anthropic_base(entry) + "/models?limit=100",
                      {"x-api-key": key, "anthropic-version": "2023-06-01"}, None, 30)
    else:
        j = http_json(entry, cfg, "GET", entry["base_url"].rstrip("/") + "/models", {"Authorization": "Bearer " + key}, None, 30)
    data = j.get("data") if isinstance(j, dict) else j
    if data is None and isinstance(j, dict):
        data = j.get("models", [])
    ids = []
    for m in data or []:
        mid = m.get("id") or m.get("name") if isinstance(m, dict) else m
        if mid:
            ids.append(str(mid).replace("models/", ""))
    return sorted(set(ids))


ASSETS = WEB / "assets" / "characters"
SEG = re.compile(r"^[A-Za-z0-9_\-]{1,40}$")
VARIANTS = ("happy", "sad", "think", "shock", "fierce", "blink", "talk")
STICKER_KEYS = ("hello", "smug", "laugh", "cry", "shock", "think", "allin", "nervous", "speechless", "taunt", "clap", "bye", "victory")
IMG_EXT = (".png", ".webp", ".jpg", ".jpeg", ".gif")
META_KEYS = ("name", "personality", "credit", "frame", "voice")


def _url(f):
    rel = f.relative_to(WEB).as_posix()
    return f"{rel}?v={int(f.stat().st_mtime)}"


def _find(folder, stem):
    for ext in IMG_EXT:
        f = folder / (stem + ext)
        if f.exists():
            return f
    return None


def pack_list():
    """扫描 web/assets/characters/ 下的每个角色文件夹（一个文件夹 = 一个角色素材包）。"""
    out = []
    if not ASSETS.exists():
        return out
    for d in sorted(x for x in ASSETS.iterdir() if x.is_dir() and SEG.match(x.name)):
        meta = {}
        mf = d / "pack.json"
        if mf.exists():
            try:
                meta = json.loads(mf.read_text(encoding="utf-8"))
            except Exception:
                meta = {}
        portrait = _find(d, "portrait")
        variants = {v: _url(f) for v in VARIANTS if (f := _find(d, "portrait-" + v))}
        avatar = _find(d, "avatar")
        stickers = {}
        if (d / "stickers").exists():
            for k in STICKER_KEYS:
                f = _find(d / "stickers", k)
                if f:
                    stickers[k] = _url(f)
        out.append({"id": d.name, "meta": meta, "portrait": _url(portrait) if portrait else "",
                    "variants": variants, "avatar": _url(avatar) if avatar else "", "stickers": stickers})
    return out


def _slot_path(pack, slot):
    if not SEG.match(pack or ""):
        raise ApiError("角色文件夹名只能用英文、数字、- 和 _")
    d = ASSETS / pack
    if slot == "portrait" or slot == "avatar":
        return d, slot
    if slot.startswith("portrait-") and slot[9:] in VARIANTS:
        return d, slot
    if slot.startswith("sticker:") and slot[8:] in STICKER_KEYS:
        return d / "stickers", slot[8:]
    raise ApiError("不认识的素材位：" + str(slot))


def _merge_meta(pack, meta):
    d = ASSETS / pack
    d.mkdir(parents=True, exist_ok=True)
    mf = d / "pack.json"
    cur = {}
    if mf.exists():
        try:
            cur = json.loads(mf.read_text(encoding="utf-8"))
        except Exception:
            cur = {}
    for k in META_KEYS:
        if k in meta:
            cur[k] = meta[k]
    mf.write_text(json.dumps(cur, ensure_ascii=False, indent=2), encoding="utf-8")


def pack_save(body):
    import base64
    folder, stem = _slot_path(str(body.get("pack") or ""), str(body.get("slot") or ""))
    m = re.match(r"^data:image/(png|jpeg|webp|gif);base64,(.+)$", str(body.get("data") or ""), re.S)
    if not m:
        raise ApiError("图片格式不支持，请用 PNG / JPG / WEBP / GIF")
    raw = base64.b64decode(m.group(2), validate=False)
    if len(raw) > 25 * 1024 * 1024:
        raise ApiError("图片太大（超过 25MB）")
    if m.group(1) == "gif" and not raw.startswith((b"GIF87a", b"GIF89a")):
        raise ApiError("GIF 文件格式有误")
    folder.mkdir(parents=True, exist_ok=True)
    for ext in IMG_EXT:
        old = folder / (stem + ext)
        if old.exists():
            old.unlink()
    ext = {"jpeg": "jpg"}.get(m.group(1), m.group(1))
    (folder / f"{stem}.{ext}").write_bytes(raw)
    if isinstance(body.get("meta"), dict):
        _merge_meta(body["pack"], body["meta"])
    return {"ok": True}


# ---------- 存档续玩 ----------
SAVE_LOCK = threading.Lock()


def save_read():
    f = SAVES / "autosave.json"
    if not f.is_file():
        return None
    try:
        return json.loads(f.read_text(encoding="utf-8"))
    except Exception:
        return None


def save_write(body):
    data = body.get("data")
    if not isinstance(data, dict) or not isinstance(data.get("g"), dict):
        raise ApiError("存档内容不对")
    raw = json.dumps(data, ensure_ascii=False)
    if len(raw) > 8 * 1024 * 1024:
        raise ApiError("存档太大")
    with SAVE_LOCK:
        SAVES.mkdir(exist_ok=True)
        old = save_read()
        # 旧存档比这份还新（比如另一个浏览器刚存过同一局），就不要拿旧的盖掉新的
        if old and old.get("g", {}).get("id") == data["g"].get("id") and (old.get("at") or 0) > (data.get("at") or 0):
            return {"ok": True, "kept": "newer"}
        tmp = SAVES / "autosave.tmp"
        tmp.write_text(raw, encoding="utf-8")
        os.replace(tmp, SAVES / "autosave.json")
    return {"ok": True}


def save_clear():
    with SAVE_LOCK:
        f = SAVES / "autosave.json"
        if f.is_file():
            f.unlink()
    return {"ok": True}


# ---------- 背景音乐：web/assets/music 里你自己的歌 ----------
MUSIC_EXT = {".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".aac": "audio/aac", ".ogg": "audio/ogg", ".oga": "audio/ogg",
             ".wav": "audio/wav", ".flac": "audio/flac", ".webm": "audio/webm"}


def music_dir():
    return WEB / "assets" / "music"


def _song_name(name):
    name = Path(str(name or "")).name.strip()
    if not name or name.startswith(".") or len(name) > 120 or re.search(r'[\\/:*?"<>|\x00-\x1f]', name):
        raise ApiError("文件名不能用 \\ / : * ? \" < > | 这些字符，也不能太长")
    if Path(name).suffix.lower() not in MUSIC_EXT:
        raise ApiError("只支持 mp3 / m4a / aac / ogg / wav / flac / webm")
    return name


def music_list():
    d = music_dir()
    if not d.is_dir():
        return []
    out = [{"name": p.name, "size": p.stat().st_size} for p in d.iterdir()
           if p.is_file() and p.suffix.lower() in MUSIC_EXT and not p.name.startswith(".")]
    return sorted(out, key=lambda x: x["name"].lower())


def music_upload(body):
    import base64
    name = _song_name(body.get("name"))
    m = re.match(r"^data:[^;,]*(;[^,]*)?;base64,(.+)$", str(body.get("data") or ""), re.S)
    if not m:
        raise ApiError("读不了这个文件")
    raw = base64.b64decode(m.group(2), validate=False)
    if len(raw) > 25 * 1024 * 1024:
        raise ApiError("文件太大（一首最多 25 MB）")
    if len(raw) < 1024:
        raise ApiError("文件太小，不像是一首歌")
    d = music_dir()
    d.mkdir(parents=True, exist_ok=True)
    target = d / name
    if target.exists() and target.read_bytes() != raw:  # 同名不同歌：加个编号，别覆盖
        stem, ext = Path(name).stem, Path(name).suffix
        k = 2
        while (d / f"{stem} ({k}){ext}").exists():
            k += 1
        target = d / f"{stem} ({k}){ext}"
    target.write_bytes(raw)
    return {"ok": True, "name": target.name, "files": music_list()}


def music_delete(body):
    name = _song_name(body.get("name"))
    f = music_dir() / name
    if f.is_file():
        f.unlink()
    return {"ok": True, "files": music_list()}


def pack_meta(body):
    pack = str(body.get("pack") or "")
    if not SEG.match(pack):
        raise ApiError("角色文件夹名只能用英文、数字、- 和 _")
    _merge_meta(pack, body.get("meta") if isinstance(body.get("meta"), dict) else {})
    return {"ok": True}


def pack_delete(body):
    import shutil
    pack, slot = str(body.get("pack") or ""), str(body.get("slot") or "")
    if not slot:
        if not SEG.match(pack):
            raise ApiError("名字不合法")
        if (ASSETS / pack).exists():
            shutil.rmtree(ASSETS / pack)
        return {"ok": True}
    folder, stem = _slot_path(pack, slot)
    for ext in IMG_EXT:
        f = folder / (stem + ext)
        if f.exists():
            f.unlink()
    return {"ok": True}


# ---------------- http ----------------
class Handler(BaseHTTPRequestHandler):
    server_version = "AIPoker/1.0"

    def log_message(self, fmt, *args):
        pass

    def send_json(self, obj, code=200):
        if isinstance(obj, dict) and isinstance(obj.get("error"), str) and self.headers.get("X-Lang") == "en":
            obj = dict(obj, error=err_en(obj["error"]))  # 英文模式：出错信息换成英文
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def local_host(self):
        """只认 127.0.0.1 / localhost 这个地址打开的网页：防止别的网站用「DNS 重绑定」冒充本机来读存档、乱调接口。"""
        h = (self.headers.get("Host") or "").strip().lower()
        h = h[1:h.find("]")] if h.startswith("[") else h.rsplit(":", 1)[0]
        return h in LOCAL_NAMES

    def read_body(self):
        n = int(self.headers.get("Content-Length") or 0)
        if n < 0 or n > 40_000_000:
            raise ApiError("请求太大")
        return json.loads(self.rfile.read(n).decode("utf-8") or "{}") if n else {}

    def do_GET(self):
        if not self.local_host():
            return self.send_json({"error": "forbidden"}, 403)
        path = self.path.split("?")[0]
        if path == "/api/config":
            try:
                return self.send_json(public_config(load_config()))
            except ApiError as e:
                return self.send_json({"error": str(e)})
        if path == "/api/packs":
            return self.send_json({"packs": pack_list()})
        if path == "/api/music":
            return self.send_json({"files": music_list()})
        if path == "/api/save":
            return self.send_json({"save": save_read()})
        if path == "/api/ping":
            return self.send_json({"app": "ai-poker"})
        name = "index.html" if path in ("/", "") else urllib.parse.unquote(path).lstrip("/")
        f = (WEB / name).resolve()
        if WEB.resolve() not in f.parents or not f.is_file():
            self.send_error(404)
            return
        ctype = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
                 ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png",
                 ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", **MUSIC_EXT}.get(f.suffix.lower(), "application/octet-stream")
        data = f.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        # 只接受本机网页发来的请求
        # 以前只比开头，http://localhost.坏网站.com 也能混过去；现在拆开地址精确比对
        origin = self.headers.get("Origin")
        if not self.local_host() or (origin and urllib.parse.urlsplit(origin).hostname not in LOCAL_NAMES):
            return self.send_json({"error": "forbidden"}, 403)
        path = self.path.split("?")[0]
        try:
            body = self.read_body()
            cfg = load_config()
            if path == "/api/config":
                saved = cfg["models"]
                models = [merge_entry(m, saved) for m in body.get("models", []) if m.get("id")]
                new = dict(cfg, proxy=(body.get("proxy") or "").strip(), models=models)
                with LOCK:
                    save_config_unlocked(new)
                return self.send_json(public_config(new))
            if path == "/api/ask":
                entry = next((m for m in cfg["models"] if m.get("id") == body.get("model_id")), None)
                if not entry:
                    raise ApiError("名册里找不到这个对手，可能被删了。", "fatal")
                t = time.time()
                chat = body.get("mode") == "chat"
                sys_play, sys_chat, sys_coach = SYSTEMS["en" if body.get("lang") == "en" else "zh"]
                coach = body.get("mode") == "coach"
                limit = _num(body.get("timeout")) or (90 if chat else 180)
                limit = int(min(300, max(15, limit)))
                try:
                    text, usage = call_model(entry, cfg, body.get("prompt", ""), timeout=limit, system=sys_chat if chat else sys_coach if coach else sys_play)
                except ApiError as e:
                    print(f"  [{entry.get('name')}]{'[聊天]' if chat else ''} 出错：{str(e)[:80]}", flush=True)
                    raise
                ms = int((time.time() - t) * 1000)
                first = text.splitlines()[0] if text else ""
                print(f"  [{entry.get('name')}]{'[聊天]' if chat else '[军师]' if coach else ''} {ms / 1000:.1f}s  {usage['in']}+{usage['out']} token  {first[:50]}", flush=True)
                return self.send_json({"text": text, "ms": ms, "usage": usage})
            if path == "/api/tts":
                try:
                    audio = tts(cfg, body)
                except ApiError as e:
                    print(f"  [社区声线] 出错：{str(e)[:80]}", flush=True)
                    raise
                self.send_response(200)
                self.send_header("Content-Type", "audio/wav")
                self.send_header("Cache-Control", "no-store")
                self.send_header("Content-Length", str(len(audio)))
                self.end_headers()
                self.wfile.write(audio)
                return
            if path == "/api/save":
                return self.send_json(save_write(body))
            if path == "/api/save/clear":
                return self.send_json(save_clear())
            if path == "/api/music/upload":
                return self.send_json(music_upload(body))
            if path == "/api/music/delete":
                return self.send_json(music_delete(body))
            if path == "/api/voice/save":
                return self.send_json(save_voice(cfg, body))
            if path == "/api/voice/test":
                return self.send_json(voice_test(cfg, body))
            if path == "/api/packs/save":
                return self.send_json(pack_save(body))
            if path == "/api/packs/meta":
                return self.send_json(pack_meta(body))
            if path == "/api/packs/delete":
                return self.send_json(pack_delete(body))
            if path in ("/api/test", "/api/models"):
                entry = merge_entry(body.get("entry") or {}, cfg["models"])
                if path == "/api/models":
                    return self.send_json({"models": list_models(entry, cfg)})
                t = time.time()
                text, _ = call_model(entry, cfg, "这是连通测试。请只回复两个字：收到", timeout=90)
                return self.send_json({"text": text[:200], "ms": int((time.time() - t) * 1000)})
            return self.send_json({"error": "未知接口"}, 404)
        except ApiError as e:
            out = {"error": str(e), "kind": e.kind}
            if e.usage:
                out["usage"] = e.usage
            return self.send_json(out)
        except Exception as e:  # 兜底，别让服务器挂掉
            return self.send_json({"error": f"{type(e).__name__}: {e}"})


def open_browser(url):
    """Windows 上优先用 Edge 打开：Edge 自带免费的「自然」中文语音，朗读更像真人。
    想用默认浏览器的话，设置环境变量 POKER_BROWSER=default。"""
    if sys.platform.startswith("win") and os.environ.get("POKER_BROWSER", "").lower() != "default":
        for base in (os.environ.get("ProgramFiles(x86)"), os.environ.get("ProgramFiles"), os.environ.get("LOCALAPPDATA")):
            exe = os.path.join(base, "Microsoft", "Edge", "Application", "msedge.exe") if base else ""
            if exe and os.path.exists(exe):
                try:
                    import subprocess
                    subprocess.Popen([exe, url])
                    return
                except Exception:
                    break
    webbrowser.open(url)


def main():
    load_config()
    port = int(os.environ.get("POKER_PORT", "8765"))
    httpd = None
    # 之前的黑窗口还开着：直接打开那一桌，不在别的端口再开一个（换了端口，浏览器里的存档就对不上了）
    try:
        with _LOCAL_OPENER.open(f"http://{HOST}:{port}/api/ping", timeout=1.5) as r:
            if json.loads(r.read().decode("utf-8")).get("app") == "ai-poker":
                url = f"http://{HOST}:{port}/"
                print("=" * 52)
                print(f"  牌桌已经开着了：{url}")
                print("  （之前的黑窗口还没关）这次不再另开一个，直接打开它。")
                print("=" * 52, flush=True)
                if "--no-browser" not in sys.argv:
                    open_browser(url)
                return
    except Exception:
        pass
    for p in range(port, port + 20):
        try:
            httpd = ThreadingHTTPServer((HOST, p), Handler)
            port = p
            break
        except OSError:
            continue
    if not httpd:
        print("端口都被占用了，关掉其他程序再试。")
        sys.exit(1)
    url = f"http://{HOST}:{port}/"
    print("=" * 52)
    print(f"  AI 德州扑克已开桌：{url}")
    print("  浏览器没自动打开的话，手动复制上面的地址打开。")
    print("  关掉这个窗口 = 关掉牌桌。")
    print("=" * 52, flush=True)
    if "--no-browser" not in sys.argv:
        threading.Timer(0.8, lambda: open_browser(url)).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n牌桌已关闭。")


if __name__ == "__main__":
    main()
