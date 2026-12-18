import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";

const FIELDS = actionFields<typeof Actions>();

type State = ApiResponse<typeof api, "getState">;
type Theme = "hobbit" | "weather" | "knob" | "gacha";
const THEMES: { id: Theme; name: string; icon: string}[] = [
{ id: "hobbit", name: "霍比特小屋", icon: "🏡"},
{ id: "weather", name: "天气季节", icon: "🌦️"},
{ id: "knob", name: "旋钮仪表", icon: "🎛️"},
{ id: "gacha", name: "扭蛋主页", icon: "🎰"},
];
const ENGLISH: [string, string][] = [
["Home is where the heart is.", "心之所在，即是家。"],
["A cozy corner can heal a tired day.", "一个舒服的角落，能治愈疲惫的一天。"],
["Small steps every day lead to big changes.", "每天一小步，终成大改变。"],
["The sun will rise and we will try again.", "太阳会升起，我们会再试一次。"],
["Kindness is never wasted.", "善意永远不会白费。"],
["Take a deep breath and begin again.", "深呼吸，重新开始。"],
["Every season has its own beauty.", "每个季节都有它自己的美。"],
["A cup of tea makes everything better.", "一杯茶让一切都变好。"],
["Dream big, start small.", "梦想远大，从小事做起。"],
["Happiness grows where gratitude lives.", "感恩所在之处，幸福生长。"],
["Rainy days are for reading and resting.", "雨天适合读书和休息。"],
["You are braver than you believe.", "你比自己以为的更勇敢。"],
["Slow down and enjoy the moment.", "慢下来，享受当下。"],
["A friend in need is a friend indeed.", "患难见真情。"],
["Practice makes progress, not perfection.", "练习带来进步，而非完美。"],
["The stars shine brightest on dark nights.", "夜越黑，星星越亮。"],
["Plant a seed today, shade tomorrow.", "今日种下种子，明日自有绿荫。"],
["Good things take time.", "好事需要时间。"],
["Smile, it is a new day.", "微笑吧，这是新的一天。"],
["Keep your face to the sunshine.", "面朝阳光。"],
["Less worry, more wonder.", "少些担忧，多些好奇。"],
["A tidy room, a clear mind.", "房间整洁，心绪清明。"],
["Winter is coming, but so is spring.", "冬天来了，春天也不远了。"],
["Read a little every day.", "每天读一点点。"],
["Courage is quiet and steady.", "勇气安静而坚定。"],
["Let your light shine.", "让你的光发亮。"],
["Today is a good day to learn.", "今天是学习的好日子。"],
["Warm hearts make warm homes.", "温暖的心，造就温暖的家。"],
];
function todayStr() {
const d = new Date();
return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function periodOf(h: number) {
if (h >= 5 && h < 8) return "dawn";
if (h >= 8 && h < 17) return "day";
if (h >= 17 && h < 20) return "dusk";
return "night";
}
const PERIODS = [
{ id: "auto", name: "跟随时间"}, { id: "dawn", name: "清晨"},
{ id: "day", name: "白天"}, { id: "dusk", name: "黄昏"}, { id: "night", name: "夜晚"},
] as const;
const SKY: Record<string, [string, string, string]> = {
dawn: ["#f7c8a0", "#fde8c8", "🌅 清晨，鸟儿刚醒"],
day: ["#8ec9e8", "#dff3ff", "☀️ 白天，阳光洒进圆窗"],
dusk: ["#e8845f", "#f7c873", "🌇 黄昏，炊烟袅袅"],
night: ["#1b2a4a", "#3a4a7a", "🌙 夜晚，星星在窗外眨眼"],
};

/* ---------- WebAudio 环境音 ---------- */
type BgmKind = "off" | "rain" | "birds" | "fire" | "wind";
class Ambient {
ctx: AudioContext | null = null;
nodes: AudioNode[] = [];
timer: number | null = null;
stop() {
this.nodes.forEach((n) => { try { (n as AudioBufferSourceNode).stop?.();} catch { /* noop */} try { n.disconnect();} catch { /* noop */}});
this.nodes = [];
if (this.timer) { window.clearInterval(this.timer); this.timer = null;}
}
noiseBuffer(ctx: AudioContext) {
const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
const d = buf.getChannelData(0);
for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
return buf;
}
play(kind: Exclude<BgmKind, "off">) {
this.stop();
if (!this.ctx) this.ctx = new AudioContext();
const ctx = this.ctx;
void ctx.resume();
const master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
this.nodes.push(master);
const noise = (type: BiquadFilterType, freq: number, gain: number, q = 0.6) => {
const src = ctx.createBufferSource(); src.buffer = this.noiseBuffer(ctx); src.loop = true;
const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
const g = ctx.createGain(); g.gain.value = gain;
src.connect(f); f.connect(g); g.connect(master); src.start();
this.nodes.push(src, f, g);
return { f, g};
};
if (kind === "rain") { noise("lowpass", 1400, 0.16); noise("highpass", 3000, 0.03);}
if (kind === "wind") {
const { f, g} = noise("bandpass", 500, 0.12, 1.2);
const lfo = ctx.createOscillator(); lfo.frequency.value = 0.13;
const lg = ctx.createGain(); lg.gain.value = 260;
lfo.connect(lg); lg.connect(f.frequency); lfo.start(); this.nodes.push(lfo, lg);
const lfo2 = ctx.createOscillator(); lfo2.frequency.value = 0.07;
const lg2 = ctx.createGain(); lg2.gain.value = 0.05;
lfo2.connect(lg2); lg2.connect(g.gain); lfo2.start(); this.nodes.push(lfo2, lg2);
}
if (kind === "fire") {
noise("lowpass", 400, 0.14);
this.timer = window.setInterval(() => {
if (!this.ctx) return;
const src = ctx.createBufferSource(); src.buffer = this.noiseBuffer(ctx);
const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 900 + Math.random() * 1800;
const g = ctx.createGain();
g.gain.setValueAtTime(0.12 + Math.random() * 0.15, ctx.currentTime);
g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.07);
src.connect(f); f.connect(g); g.connect(master);
src.start(); src.stop(ctx.currentTime + 0.09);
}, 140);
}
if (kind === "birds") {
noise("lowpass", 600, 0.015);
const chirp = () => {
const o = ctx.createOscillator(); o.type = "sine";
const g = ctx.createGain(); const t = ctx.currentTime;
const base = 2200 + Math.random() * 1400;
o.frequency.setValueAtTime(base, t);
o.frequency.exponentialRampToValueAtTime(base * 1.35, t + 0.08);
o.frequency.exponentialRampToValueAtTime(base * 0.9, t + 0.16);
g.gain.setValueAtTime(0, t);
g.gain.linearRampToValueAtTime(0.06, t + 0.03);
g.gain.linearRampToValueAtTime(0, t + 0.2);
o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.25);
};
chirp();
this.timer = window.setInterval(() => { if (Math.random() > 0.35) chirp();}, 900);
}
}
}

export function App() {
const qc = useQueryClient();
const q = useQuery({ queryKey: ["state"], queryFn: () => api.getState({})});
const [toast, setToast] = useState("");
const showToast = (m: string) => { setToast(m); window.setTimeout(() => setToast(""), 2600);};
const apply = (s: State) => qc.setQueryData(["state"], s);
const mut = <T,>(fn: (a: T) => Promise<State>) =>
useMutation({ mutationFn: fn, onSuccess: apply, onError: (e) => showToast(e instanceof Error? e.message: "出错啦，再试一次")});

const saveProfile = mut((a: { nickname: string; cottageName: string; favoriteTheme: string}) => api.saveProfile(a));
const skip = mut(() => api.skipOnboard({}));
const loadSample = mut(() => api.loadSample({}));
const clearSample = mut(() => api.clearSample({}));
const setScene = mut((a: { theme?: string; weather?: string; season?: string}) => api.setScene(a));
const addNote = mut((text: string) => api.addNote({ text}));
const deleteNote = mut((id: number) => api.deleteNote({ id}));
const markEnglish = mut(() => api.markEnglish({ today: todayStr()}));

const [claimMsg, setClaimMsg] = useState("");
const claim = useMutation({
mutationFn: () => api.claimDaily({ today: todayStr()}),
onSuccess: (r) => { apply(r.state); setClaimMsg(r.msg); showToast(r.msg);},
onError: () => showToast("签到失败，再试一次"),
});
const [pullResults, setPullResults] = useState<{ item: string; rarity: string; emoji: string}[] | null>(null);
const [pulling, setPulling] = useState(false);
const pull = useMutation({
mutationFn: (count: 1 | 10) => api.pull({ count}),
onSuccess: (r) => {
apply(r.state); setPulling(false);
if (r.ok) setPullResults(r.results); else showToast(r.msg);
},
onError: () => { setPulling(false); showToast("扭蛋机卡住了，再试一次");},
});

const data = q.data;
const theme = (data?.theme as Theme) || "hobbit";
const [now, setNow] = useState(new Date());
useEffect(() => { const t = window.setInterval(() => setNow(new Date()), 30000); return () => window.clearInterval(t);}, []);

if (q.isPending) return <div className="min-h-screen grid place-items-center bg-[var(--bg)] text-[var(--dim)]">小屋开门中…</div>;
if (q.error ||!data) return <div className="min-h-screen grid place-items-center bg-[var(--bg)] px-6 text-center"><div><p className="mb-3">小屋暂时打不开</p><button className="rounded-full bg-[var(--accent)] px-5 py-2 text-white" onClick={() => q.refetch()}>再试一次</button></div></div>;

return (
<div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
<SafeAreaTopScrim backgroundColor="var(--bg)" />
<main className="mx-auto max-w-2xl px-3 pb-10 pt-2">
{/* 主题切换条 */}
<nav aria-label="切换主题" className="sticky top-2 z-30 grid grid-cols-4 gap-1.5 rounded-2xl bg-[var(--surface)]/95 p-1.5 shadow-md backdrop-blur">
{THEMES.map((t) => (
<button key={t.id} aria-pressed={theme === t.id}
onClick={() => setScene.mutate({ theme: t.id})}
className={`rounded-xl px-1 py-2 text-[13px] font-semibold transition ${theme === t.id? "bg-[var(--accent)] text-white shadow": "text-[var(--dim)]"}`}>
<span className="block text-lg leading-5">{t.icon}</span>{t.name}
</button>
))}
</nav>

<div className="mt-3 flex items-center justify-between px-1 text-sm">
<p className="serif font-bold">{data.cottageName || "我的小屋"}{data.nickname? ` · ${data.nickname}`: ""}</p>
<p className="rounded-full bg-amber-100 px-3 py-1 font-bold text-amber-700">🪙 {data.coins}</p>
</div>

{theme === "hobbit" && <Hobbit data={data} now={now} onAddNote={(t) => addNote.mutate(t)} onDeleteNote={(id) => deleteNote.mutate(id)} toast={showToast} />}
{theme === "weather" && (
<Weather data={data} now={now} toast={showToast}
onScene={(a) => setScene.mutate(a)} onMarkEnglish={() => markEnglish.mutate(undefined as never)} />
)}
{theme === "knob" && <Knob data={data} now={now} toast={showToast} goTheme={(t) => setScene.mutate({ theme: t})} />}
{theme === "gacha" && (
<Gacha data={data} pulling={pulling} results={pullResults} claimMsg={claimMsg}
onClaim={() => claim.mutate()}
onPull={(c) => { setPulling(true); setPullResults(null); window.setTimeout(() => pull.mutate(c), 900);}}
onCloseResults={() => setPullResults(null)} />
)}

{/* 资料与示例 */}
<section className="mt-6 rounded-3xl bg-[var(--surface)] p-4 shadow-sm">
<h2 className="serif mb-3 font-bold">小屋资料</h2>
<ProfileForm data={data} onSave={(a) => { saveProfile.mutate(a); showToast("资料已保存");}} />
<div className="mt-3 flex flex-wrap gap-2">
<button className="rounded-full border border-[var(--border)] px-4 py-1.5 text-sm" onClick={() => loadSample.mutate(undefined as never)}>载入示例看看</button>
{(data.notes.some((n) => n.isSample) || data.collection.some((c) => c.isSample)) && (
<button className="rounded-full border border-red-200 px-4 py-1.5 text-sm text-red-500" onClick={() => { clearSample.mutate(undefined as never); showToast("示例已清空");}}>清空示例</button>
)}
</div>
<p className="mt-2 text-xs text-[var(--dim)]">示例都带标记，清空不影响你自己的便签和收藏。</p>
</section>
</main>

{!data.onboarded && (
<Onboard onSave={(a) => saveProfile.mutate(a)} onSample={() => loadSample.mutate(undefined as never)} onSkip={() => skip.mutate(undefined as never)} />
)}
{toast && <div role="status" className="pop fixed bottom-safe-offset-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-black/85 px-5 py-2.5 text-sm text-white shadow-lg">{toast}</div>}
</div>
);
}

function ProfileForm({ data, onSave}: { data: State; onSave: (a: { nickname: string; cottageName: string; favoriteTheme: string}) => void}) {
const [nickname, setNickname] = useState(data.nickname);
const [cottageName, setCottageName] = useState(data.cottageName);
const [fav, setFav] = useState(data.favoriteTheme);
useEffect(() => { setNickname(data.nickname); setCottageName(data.cottageName); setFav(data.favoriteTheme);}, [data.nickname, data.cottageName, data.favoriteTheme]);
return (
<form className="grid gap-2" onSubmit={(e) => { e.preventDefault(); onSave({ nickname, cottageName, favoriteTheme: fav});}}>
<div className="grid grid-cols-2 gap-2">
<label className="text-sm">你的昵称<input aria-label="你的昵称" value={nickname} onChange={(e) => setNickname(e.target.value)} {...FIELDS.saveProfile.nickname} placeholder="例如：小林" className="mt-1 w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2" /></label>
<label className="text-sm">小屋名字<input aria-label="小屋名字" value={cottageName} onChange={(e) => setCottageName(e.target.value)} {...FIELDS.saveProfile.cottageName} placeholder="例如：橡果小屋" className="mt-1 w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2" /></label>
</div>
<label className="text-sm">最喜欢的主题
<select aria-label="最喜欢的主题" value={fav} onChange={(e) => setFav(e.target.value)} className="mt-1 w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2">
{THEMES.map((t) => <option key={t.id} value={t.id}>{t.icon} {t.name}</option>)}
</select>
</label>
<button type="submit" className="rounded-full bg-[var(--accent)] py-2 font-bold text-white">保存资料</button>
</form>
);
}

function Onboard({ onSave, onSample, onSkip}: { onSave: (a: { nickname: string; cottageName: string; favoriteTheme: string}) => void; onSample: () => void; onSkip: () => void}) {
const [nickname, setNickname] = useState("");
const [cottageName, setCottageName] = useState("");
const [fav, setFav] = useState("hobbit");
return (
<div className="fixed inset-0 z-40 grid place-items-center bg-black/50 p-4">
<div className="pop w-full max-w-sm rounded-3xl bg-[var(--surface)] p-5 shadow-2xl">
<p className="text-center text-4xl">🏡</p>
<h2 className="serif mt-1 text-center text-xl font-bold">欢迎来到主题小屋合集</h2>
<p className="mt-2 text-sm leading-6 text-[var(--dim)]">四间小屋随便逛：霍比特小屋的窗景会随时段变化，天气季节箱庭有环境音和每日英语，旋钮仪表转着翻菜单，还有手游风扭蛋。先花半分钟填你的信息，之后随时能改。</p>
<div className="mt-3 grid gap-2">
<label className="text-sm">你的昵称<input aria-label="你的昵称" value={nickname} onChange={(e) => setNickname(e.target.value)} {...FIELDS.saveProfile.nickname} placeholder="例如：小林" className="mt-1 w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2" /></label>
<label className="text-sm">给小屋起个名字<input aria-label="小屋名字" value={cottageName} onChange={(e) => setCottageName(e.target.value)} {...FIELDS.saveProfile.cottageName} placeholder="例如：橡果小屋" className="mt-1 w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2" /></label>
<div>
<p className="mb-1 text-sm">先逛哪间？</p>
<div className="grid grid-cols-2 gap-1.5">
{THEMES.map((t) => (
<button key={t.id} aria-pressed={fav === t.id} onClick={() => setFav(t.id)}
className={`rounded-xl border px-2 py-2 text-sm font-semibold ${fav === t.id? "border-[var(--accent)] bg-emerald-50 text-[var(--accent)]": "border-[var(--border)] text-[var(--dim)]"}`}>{t.icon} {t.name}</button>
))}
</div>
</div>
</div>
<button className="mt-4 w-full rounded-full bg-[var(--accent)] py-2.5 font-bold text-white" onClick={() => onSave({ nickname, cottageName, favoriteTheme: fav})}>保存并开始</button>
<div className="mt-2 flex gap-2">
<button className="flex-1 rounded-full border border-[var(--border)] py-2 text-sm" onClick={onSample}>载入示例看看</button>
<button className="flex-1 rounded-full py-2 text-sm text-[var(--dim)]" onClick={onSkip}>先逛逛，跳过</button>
</div>
<p className="mt-2 text-xs text-[var(--dim)]">示例带标记，看懂用法后可在页面下方一键清空。</p>
</div>
</div>
);
}

/* ---------- 霍比特小屋 ---------- */
function Hobbit({ data, now, onAddNote, onDeleteNote, toast}: { data: State; now: Date; onAddNote: (t: string) => void; onDeleteNote: (id: number) => void; toast: (m: string) => void}) {
const [preview, setPreview] = useState<string>("auto");
const [note, setNote] = useState("");
const [fireOn, setFireOn] = useState(true);
const period = preview === "auto"? periodOf(now.getHours()): preview;
const sky = SKY[period]?? SKY.day!;
const stars = useMemo(() => Array.from({ length: 26}, (_, i) => ({ x: (i * 37) % 100, y: (i * 23) % 55, s: 1 + (i % 3)})), []);
return (
<section className="mt-3 overflow-hidden rounded-[2rem] shadow-lg" style={{ background: "linear-gradient(180deg,#6b4a2f,#8b5e3c 55%,#5d3f27)"}}>
<div className="p-4 text-center text-amber-50">
<p className="serif text-lg font-bold">🕐 {String(now.getHours()).padStart(2, "0")}:{String(now.getMinutes()).padStart(2, "0")} · {sky[2]}</p>
<div className="mt-2 flex flex-wrap justify-center gap-1.5">
{PERIODS.map((p) => (
<button key={p.id} aria-pressed={preview === p.id} onClick={() => setPreview(p.id)}
className={`rounded-full px-3 py-1 text-xs font-semibold ${preview === p.id? "bg-amber-300 text-amber-900": "bg-white/15 text-amber-50"}`}>{p.name}</button>
))}
</div>
</div>
{/* 圆窗 */}
<div className="relative mx-auto aspect-square w-[78%] max-w-sm overflow-hidden rounded-full border-[14px] border-[#4a3220] shadow-[inset_0_0_40px_rgba(0,0,0,.35)]"
style={{ background: `linear-gradient(180deg,${sky[0]},${sky[1]})`}} role="img" aria-label={`霍比特圆窗外是${sky[2]}`}>
{period === "night" && stars.map((s, i) => (
<span key={i} className="absolute rounded-full bg-white" style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.s + 1, height: s.s + 1, animation: `twinkle ${1.6 + (i % 5) * 0.4}s infinite`}} />
))}
<span className="absolute text-5xl" style={{ right: "14%", top: period === "night"? "10%": period === "day"? "8%": "38%"}}>
{period === "night"? "🌙": period === "dawn"? "🌅": period === "dusk"? "🌇": "☀️"}
</span>
<svg viewBox="0 0 200 90" className="absolute bottom-0 left-0 w-full" aria-hidden>
<path d="M0 55 Q50 25 105 48 T200 42 V90 H0 Z" fill={period === "night"? "#22402e": "#5d9c5f"} />
<path d="M0 72 Q60 50 120 66 T200 62 V90 H0 Z" fill={period === "night"? "#17301f": "#41784a"} />
<circle cx="38" cy="52" r="11" fill={period === "night"? "#1d3a28": "#356b3d"} />
<rect x="36" y="58" width="4" height="12" fill="#5d3f27" />
<circle cx="162" cy="48" r="9" fill={period === "night"? "#1d3a28": "#356b3d"} />
<rect x="160" y="54" width="4" height="10" fill="#5d3f27" />
</svg>
<span className="absolute bottom-[16%] left-[12%] text-xl">🌼</span>
<span className="absolute bottom-[10%] right-[18%] text-lg">🍄</span>
{/* 窗框十字 */}
<div className="absolute left-1/2 top-0 h-full w-[10px] -translate-x-1/2 bg-[#4a3220]/90" />
<div className="absolute left-0 top-1/2 h-[10px] w-full -translate-y-1/2 bg-[#4a3220]/90" />
</div>
{/* 室内 */}
<div className="mx-4 mb-4 mt-4 grid grid-cols-3 items-end gap-2 rounded-3xl bg-[#fdf3dd] p-4">
<button aria-label={fireOn? "熄灭壁炉": "点燃壁炉"} onClick={() => { setFireOn(!fireOn); toast(fireOn? "壁炉熄了，屋里安静下来": "壁炉点起来啦，暖洋洋");}} className="text-center">
<span className={`block text-5xl ${fireOn? "flame": "opacity-30 grayscale"}`}>🔥</span>
<span className="text-xs font-semibold text-amber-800">壁炉{fireOn? " · 燃着": " · 已熄"}</span>
</button>
<button aria-label="倒一杯茶" onClick={() => toast("🫖 热茶倒好了，慢慢喝")} className="text-center">
<span className="bob block text-5xl">🫖</span><span className="text-xs font-semibold text-amber-800">下午茶</span>
</button>
<button aria-label="翻开故事书" onClick={() => toast("📖 从前有一间圆窗小屋，住着爱喝茶的人…")} className="text-center">
<span className="block text-5xl">📚</span><span className="text-xs font-semibold text-amber-800">故事书</span>
</button>
</div>
{/* 便签墙 */}
<div className="mx-4 mb-5 rounded-3xl bg-[#fdf3dd] p-4">
<h3 className="serif font-bold text-amber-900">📌 便签墙</h3>
<form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!note.trim()) { toast("先写点什么再贴上去"); return;} onAddNote(note.trim()); setNote("");}}>
<input aria-label="新便签内容" value={note} onChange={(e) => setNote(e.target.value)} {...FIELDS.addNote.text} placeholder="写张便签贴上墙…" className="min-w-0 flex-1 rounded-xl border border-amber-200 bg-white px-3 py-2 text-sm" />
<button type="submit" className="shrink-0 rounded-full bg-[#4a7c59] px-4 font-bold text-white">贴上</button>
</form>
{data.notes.length === 0
? <p className="mt-3 text-sm text-amber-800/60">墙上还空着，贴第一张便签吧。</p>
: <ul className="mt-3 grid grid-cols-2 gap-2">
{data.notes.map((n, i) => (
<li key={n.id} className="relative rounded-lg p-3 pt-4 text-sm shadow" style={{ background: ["#fff3b0", "#ffd6e0", "#c8f0d8", "#d6e8ff"][i % 4], transform: `rotate(${i % 2? 1.2: -1.2}deg)`}}>
{n.text}
<button aria-label={`撕掉便签：${n.text}`} onClick={() => onDeleteNote(n.id)} className="absolute right-1 top-0 px-1 text-xs text-black/40">✕</button>
</li>
))}
</ul>}
</div>
</section>
);
}

/* ---------- 天气季节箱庭 ---------- */
const SEASONS = [
{ id: "auto", name: "自动"}, { id: "spring", name: "🌸 春"}, { id: "summer", name: "🌻 夏"},
{ id: "autumn", name: "🍂 秋"}, { id: "winter", name: "❄️ 冬"},
];
const WEATHERS = [
{ id: "sunny", name: "☀️ 晴"}, { id: "rain", name: "🌧️ 雨"},
{ id: "snow", name: "🌨️ 雪"}, { id: "windy", name: "🍃 风"},
];
const SEASON_ART: Record<string, { sky: [string, string]; tree: string; ground: string; label: string}> = {
spring: { sky: ["#a8d8f0", "#fde8f0"], tree: "🌸", ground: "#8fd08a", label: "春天 · 樱花开了"},
summer: { sky: ["#5fb8e8", "#c8f0ff"], tree: "🌳", ground: "#5cb85c", label: "夏天 · 绿意盎然"},
autumn: { sky: ["#f0b878", "#fde8c8"], tree: "🍁", ground: "#d8a860", label: "秋天 · 落叶缤纷"},
winter: { sky: ["#b8c8e0", "#eef4fb"], tree: "🎄", ground: "#f4f8fc", label: "冬天 · 白雪皑皑"},
};
function seasonOf(m: number) { return m >= 3 && m <= 5? "spring": m >= 6 && m <= 8? "summer": m >= 9 && m <= 11? "autumn": "winter";}

function Weather({ data, now, toast, onScene, onMarkEnglish}: {
data: State; now: Date; toast: (m: string) => void;
onScene: (a: { weather?: string; season?: string}) => void; onMarkEnglish: () => void;
}) {
const season = data.season === "auto"? seasonOf(now.getMonth() + 1): data.season;
const art = SEASON_ART[season]?? SEASON_ART.spring!;
const [bgm, setBgm] = useState<BgmKind>("off");
const ambient = useRef<Ambient | null>(null);
useEffect(() => () => ambient.current?.stop(), []);
const toggleBgm = (kind: BgmKind) => {
if (!ambient.current) ambient.current = new Ambient();
if (kind === "off" || kind === bgm) { ambient.current.stop(); setBgm("off");}
else { ambient.current.play(kind); setBgm(kind);}
};
const dayIdx = Math.floor((now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / 86400000);
const [offset, setOffset] = useState(0);
const sent = ENGLISH[(dayIdx + offset) % ENGLISH.length]?? ENGLISH[0]!;
const learnedToday = data.englishDone.split(",").includes(todayStr());
const drops = useMemo(() => Array.from({ length: 36}, (_, i) => ({ x: (i * 29) % 100, d: (i % 9) * 0.22, s: 0.9 + (i % 5) * 0.18})), []);
const speak = () => {
try {
const u = new SpeechSynthesisUtterance(sent[0]);
u.lang = "en-US"; u.rate = 0.9;
window.speechSynthesis.cancel(); window.speechSynthesis.speak(u);
} catch { toast("这个设备暂时不能朗读");}
};
return (
<section className="mt-3">
<div className="relative overflow-hidden rounded-[2rem] shadow-lg" style={{ background: `linear-gradient(180deg,${art.sky[0]},${art.sky[1]} 70%)`}}>
<div className="relative h-72" role="img" aria-label={`${art.label}的箱庭小屋`}>
<span className="absolute left-[8%] top-[8%] text-5xl">{data.weather === "sunny"? "☀️": data.weather === "rain"? "🌧️": data.weather === "snow"? "🌨️": "💨"}</span>
<span className="absolute right-[10%] top-[12%] text-4xl" style={{ animation: "drift 5s ease-in-out infinite alternate"}}>☁️</span>
{(data.weather === "rain" || data.weather === "snow") && drops.map((d, i) => (
<span key={i} className="absolute top-0" style={{
left: `${d.x}%`, animation: `fall ${d.s}s linear ${d.d}s infinite`,
width: data.weather === "rain"? 2: 7, height: data.weather === "rain"? 14: 7,
borderRadius: 99, background: data.weather === "rain"? "rgba(70,130,200,.75)": "white",
}} />
))}
{data.weather === "windy" && drops.slice(0, 14).map((d, i) => (
<span key={i} className="absolute text-lg" style={{ left: `${d.x}%`, top: `${10 + (i * 13) % 55}%`, animation: `drift ${1 + d.s}s ease-in-out infinite alternate`}}>{season === "autumn"? "🍂": season === "spring"? "🌸": "🍃"}</span>
))}
<div className="absolute bottom-[16%] left-1/2 -translate-x-1/2 text-center">
<span className="block text-[92px] leading-none drop-shadow">🏠</span>
</div>
<span className="absolute bottom-[14%] left-[6%] text-6xl">{art.tree}</span>
<span className="absolute bottom-[14%] right-[6%] text-5xl">{season === "winter"? "⛄": season === "summer"? "🌻": season === "autumn"? "🎃": "🌷"}</span>
<div className="absolute bottom-0 h-[16%] w-full" style={{ background: art.ground}} />
<p className="serif absolute bottom-2 left-0 w-full text-center font-bold text-black/60">{art.label} · {WEATHERS.find((w) => w.id === data.weather)?.name}</p>
</div>
</div>

<div className="mt-3 grid gap-3">
<div className="rounded-3xl bg-[var(--surface)] p-4 shadow-sm">
<h3 className="serif font-bold">季节与天气</h3>
<div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="选择季节">
{SEASONS.map((s) => (
<button key={s.id} aria-pressed={data.season === s.id} onClick={() => onScene({ season: s.id})}
className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${data.season === s.id? "bg-[var(--accent)] text-white": "bg-black/5 text-[var(--dim)]"}`}>{s.name}</button>
))}
</div>
<div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="选择天气">
{WEATHERS.map((w) => (
<button key={w.id} aria-pressed={data.weather === w.id} onClick={() => onScene({ weather: w.id})}
className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${data.weather === w.id? "bg-sky-500 text-white": "bg-black/5 text-[var(--dim)]"}`}>{w.name}</button>
))}
</div>
<h3 className="serif mt-4 font-bold">🎧 环境音 BGM</h3>
<p className="text-xs text-[var(--dim)]">用 WebAudio 现场生成的环境声，不用下载音频文件。</p>
<div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="环境音开关">
{([["rain", "🌧️ 雨声"], ["birds", "🐦 鸟鸣"], ["fire", "🔥 篝火"], ["wind", "🍃 风声"]] as [BgmKind, string][]).map(([k, name]) => (
<button key={k} aria-pressed={bgm === k} onClick={() => toggleBgm(k)}
className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${bgm === k? "bg-violet-500 text-white": "bg-black/5 text-[var(--dim)]"}`}>{bgm === k? "⏸ ": "▶ "}{name}</button>
))}
{bgm!== "off" && <button onClick={() => toggleBgm("off")} className="rounded-full bg-red-50 px-3.5 py-1.5 text-sm font-semibold text-red-500">关闭</button>}
</div>
</div>

<div className="rounded-3xl bg-gradient-to-br from-teal-600 to-emerald-700 p-5 text-white shadow">
<p className="text-xs font-semibold opacity-80">📖 每日英语一句{offset? "（换一句看看）": ""}</p>
<p className="serif mt-2 text-xl font-bold leading-8">{sent[0]}</p>
<p className="mt-1 opacity-90">{sent[1]}</p>
<div className="mt-3 flex flex-wrap gap-2">
<button onClick={speak} className="rounded-full bg-white px-4 py-1.5 text-sm font-bold text-teal-700">🔊 朗读</button>
<button onClick={() => setOffset(offset + 1)} className="rounded-full bg-white/20 px-4 py-1.5 text-sm font-semibold">换一句</button>
<button disabled={learnedToday} onClick={() => { onMarkEnglish(); toast("今日英语打卡成功 🎉");}}
className="rounded-full bg-amber-300 px-4 py-1.5 text-sm font-bold text-amber-900 disabled:opacity-60">
{learnedToday? "✅ 今日已学会": "学会了，打卡"}
</button>
</div>
<p className="mt-2 text-xs opacity-75">累计打卡 {data.englishDone? data.englishDone.split(",").filter(Boolean).length: 0} 天</p>
</div>
</div>
</section>
);
}

/* ---------- 旋钮仪表 ---------- */
const KNOB_MENU = [
{ id: "clock", name: "时钟", icon: "🕐"},
{ id: "notes", name: "便签", icon: "📌"},
{ id: "english", name: "英语", icon: "📖"},
{ id: "collection", name: "图鉴", icon: "🎁"},
{ id: "coins", name: "金币", icon: "🪙"},
{ id: "themes", name: "主题", icon: "🏡"},
];
function Knob({ data, now, toast, goTheme}: { data: State; now: Date; toast: (m: string) => void; goTheme: (t: Theme) => void}) {
const [angle, setAngle] = useState(0);
const idx = ((Math.round(angle / 60) % 6) + 6) % 6;
const menu = KNOB_MENU[idx]!;
const knobRef = useRef<HTMLDivElement>(null);
const drag = useRef<{ start: number; base: number} | null>(null);
const dayIdx = Math.floor((now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / 86400000);
const sent = ENGLISH[dayIdx % ENGLISH.length]?? ENGLISH[0]!;
const pointerAngle = (e: React.PointerEvent) => {
const r = knobRef.current?.getBoundingClientRect();
if (!r) return 0;
return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI;
};
return (
<section className="mt-3 rounded-[2rem] bg-[#22252a] p-5 text-zinc-100 shadow-lg">
<p className="text-center text-sm text-zinc-400">转动旋钮切换菜单 · 也可以拖动或点两边按钮</p>
<div className="relative mx-auto mt-4 h-64 w-64 max-w-full">
{KNOB_MENU.map((m, i) => {
const a = (i * 60 - 90) * Math.PI / 180;
return (
<button key={m.id} aria-label={`菜单：${m.name}`} aria-pressed={idx === i}
onClick={() => setAngle(angle + ((i - idx + 9) % 6 - 3) * 60)}
className={`absolute grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-center transition ${idx === i? "bg-[#c9a227] text-black shadow-[0_0_18px_#c9a22788]": "bg-zinc-700/80 text-zinc-300"}`}
style={{ left: `${50 + 42 * Math.cos(a)}%`, top: `${50 + 42 * Math.sin(a)}%`}}>
<span className="text-lg leading-5">{m.icon}</span>
<span className="text-[11px] font-bold leading-3">{m.name}</span>
</button>
);
})}
<div ref={knobRef} role="slider" aria-label="旋钮" aria-valuetext={menu.name} aria-valuemin={0} aria-valuemax={5} aria-valuenow={idx} tabIndex={0}
className="knob-turn absolute left-1/2 top-1/2 grid h-32 w-32 cursor-grab touch-none select-none place-items-center rounded-full shadow-[0_10px_24px_rgba(0,0,0,.6),inset_0_2px_6px_rgba(255,255,255,.35)] active:cursor-grabbing"
style={{ transform: `translate(-50%,-50%) rotate(${angle}deg)`, background: "radial-gradient(circle at 35% 30%,#5a5f68,#2c2f36 65%,#17191d)"}}
onPointerDown={(e) => { drag.current = { start: pointerAngle(e), base: angle}; (e.target as HTMLElement).setPointerCapture(e.pointerId);}}
onPointerMove={(e) => { if (drag.current) setAngle(drag.current.base + pointerAngle(e) - drag.current.start);}}
onPointerUp={() => { drag.current = null; setAngle(Math.round(angle / 60) * 60);}}
onKeyDown={(e) => { if (e.key === "ArrowRight") setAngle(angle + 60); if (e.key === "ArrowLeft") setAngle(angle - 60);}}>
<span className="absolute top-2 h-6 w-1.5 rounded bg-[#c9a227]" />
<span className="text-3xl" style={{ transform: `rotate(${-angle}deg)`}}>{menu.icon}</span>
</div>
</div>
<div className="flex items-center justify-center gap-3">
<button aria-label="旋钮左转" onClick={() => setAngle(angle - 60)} className="h-11 w-11 rounded-full bg-zinc-700 text-xl">↺</button>
<p className="serif min-w-24 text-center text-lg font-bold text-[#e8c95a]">{menu.icon} {menu.name}</p>
<button aria-label="旋钮右转" onClick={() => setAngle(angle + 60)} className="h-11 w-11 rounded-full bg-zinc-700 text-xl">↻</button>
</div>
{/* 仪表读数 */}
<div className="mt-4 grid grid-cols-3 gap-2 text-center">
{[["金币", String(data.coins)], ["扭蛋次数", String(data.pulls)], ["收藏", `${new Set(data.collection.map((c) => c.item)).size} 种`]].map(([k, v]) => (
<div key={k} className="rounded-2xl bg-zinc-800 px-2 py-3">
<p className="font-mono text-xl font-bold text-[#7ee2a8]">{v}</p><p className="text-xs text-zinc-400">{k}</p>
</div>
))}
</div>
<div key={menu.id} className="pop mt-3 min-h-28 rounded-2xl bg-zinc-800 p-4">
{menu.id === "clock" && <div className="text-center"><p className="font-mono text-4xl font-bold">{String(now.getHours()).padStart(2, "0")}:{String(now.getMinutes()).padStart(2, "0")}</p><p className="mt-1 text-zinc-400">{now.getFullYear()} 年 {now.getMonth() + 1} 月 {now.getDate()} 日 · {SKY[periodOf(now.getHours())]?.[2]}</p></div>}
{menu.id === "notes" && (data.notes.length
? <ul className="grid gap-1.5 text-sm">{data.notes.slice(0, 5).map((n) => <li key={n.id}>📌 {n.text}</li>)}</ul>
: <p className="text-zinc-400">便签墙还空着，去霍比特小屋贴一张吧。</p>)}
{menu.id === "english" && <div><p className="serif text-lg font-bold">{sent[0]}</p><p className="mt-1 text-zinc-400">{sent[1]}</p></div>}
{menu.id === "collection" && (data.collection.length
? <p className="text-2xl leading-10">{data.collection.slice(0, 24).map((c) => c.emoji).join(" ")}</p>
: <p className="text-zinc-400">图鉴还空着，去扭蛋主页抽一发。</p>)}
{menu.id === "coins" && <p className="text-sm leading-7">当前金币 <b className="text-[#e8c95a]">{data.coins}</b>，累计扭蛋 {data.pulls} 次。<br />每日签到 +300，单抽 100，十连 900 且保底 SR。</p>}
{menu.id === "themes" && (
<div className="grid grid-cols-2 gap-2">
{THEMES.map((t) => <button key={t.id} onClick={() => { goTheme(t.id); toast(`切换到${t.name}`);}} className="rounded-xl bg-zinc-700 py-2.5 font-semibold">{t.icon} {t.name}</button>)}
</div>
)}
</div>
</section>
);
}

/* ---------- 手游扭蛋 ---------- */
const RARITY_STYLE: Record<string, string> = {
SSR: "from-amber-300 to-yellow-500 text-amber-950 shadow-[0_0_16px_#f5c542]",
SR: "from-violet-400 to-purple-600 text-white",
R: "from-sky-300 to-blue-500 text-white",
};
function Gacha({ data, pulling, results, claimMsg, onClaim, onPull, onCloseResults}: {
data: State; pulling: boolean; results: { item: string; rarity: string; emoji: string}[] | null;
claimMsg: string; onClaim: () => void; onPull: (c: 1 | 10) => void; onCloseResults: () => void;
}) {
const owned = new Map<string, number>();
data.collection.forEach((c) => owned.set(c.item, (owned.get(c.item)?? 0) + 1));
const claimed = data.lastClaim === todayStr();
return (
<section className="mt-3 overflow-hidden rounded-[2rem] bg-gradient-to-b from-[#2a1a5e] via-[#4a2a8e] to-[#7c3aed] p-4 text-white shadow-lg">
<div className="flex items-center justify-between">
<p className="rounded-full bg-black/30 px-3 py-1 text-sm font-bold">🪙 {data.coins}</p>
<button onClick={onClaim} disabled={claimed} className="rounded-full bg-gradient-to-r from-amber-300 to-orange-400 px-4 py-1.5 text-sm font-black text-amber-950 shadow disabled:opacity-50">
{claimed? "✅ 今日已签到": "🎁 每日签到 +300"}
</button>
</div>
{claimMsg && <p role="status" className="mt-2 text-center text-sm text-amber-200">{claimMsg}</p>}
<h2 className="serif mt-3 text-center text-2xl font-black tracking-wide">✨ 限定扭蛋 · 小屋宝藏 ✨</h2>
<p className="mt-1 text-center text-xs text-violet-200">SSR 概率约 8% · SR 约 31% · 十连保底 SR 以上</p>

{/* 扭蛋机 */}
<div className={`relative mx-auto mt-4 w-56 ${pulling? "shaking": ""}`} role="img" aria-label="扭蛋机">
<div className="relative mx-auto h-44 w-44 overflow-hidden rounded-full border-4 border-white/40 bg-gradient-to-b from-white/25 to-white/5 shadow-inner">
{["🌰", "🔮", "🌸", "🍄", "🍰", "🐱", "✨", "🍯", "🦄", "🍀", "🚂", "🌲"].map((e, i) => (
<span key={i} className="absolute grid h-11 w-11 place-items-center rounded-full text-xl shadow"
style={{
left: `${6 + (i % 4) * 24}%`, top: `${8 + Math.floor(i / 4) * 30}%`,
background: ["#ffd6e0", "#c8f0d8", "#fff3b0", "#d6e8ff"][i % 4],
animation: pulling? `bob.3s ease-in-out ${i * 0.05}s infinite`: undefined,
}}>{e}</span>
))}
</div>
<div className="mx-auto -mt-3 w-40 rounded-b-3xl bg-gradient-to-b from-pink-500 to-rose-600 px-3 pb-4 pt-5 text-center shadow-lg">
<div className="mx-auto grid h-14 w-20 place-items-center rounded-xl bg-black/35 text-3xl">
{pulling? <span className="capsule-drop">🥚</span>: "🎁"}
</div>
<p className="mt-1 text-xs font-bold">{pulling? "扭蛋滚出来啦…": "出口在这里"}</p>
</div>
</div>

<div className="mt-4 grid grid-cols-2 gap-3">
<button disabled={pulling} onClick={() => onPull(1)} className="rounded-2xl bg-white py-3 font-black text-violet-700 shadow disabled:opacity-60">
单抽<br /><span className="text-xs font-bold text-amber-500">🪙 100</span>
</button>
<button disabled={pulling} onClick={() => onPull(10)} className="rounded-2xl bg-gradient-to-r from-pink-500 to-amber-400 py-3 font-black text-white shadow disabled:opacity-60">
十连抽<br /><span className="text-xs font-bold">🪙 900 · 保底 SR</span>
</button>
</div>

{results && (
<div className="pop mt-4 rounded-3xl bg-black/30 p-4">
<div className="flex items-center justify-between">
<h3 className="font-black">🎉 抽到了！</h3>
<button aria-label="关闭抽奖结果" onClick={onCloseResults} className="rounded-full bg-white/20 px-3 py-1 text-sm">收下</button>
</div>
<div className={`mt-3 grid gap-2 ${results.length > 1? "grid-cols-5": "grid-cols-1 justify-items-center"}`}>
{results.map((r, i) => (
<div key={i} className={`pop rounded-2xl bg-gradient-to-b p-2 text-center ${RARITY_STYLE[r.rarity]?? RARITY_STYLE.R}`} style={{ animationDelay: `${i * 0.09}s`}}>
<span className={`block ${results.length > 1? "text-3xl": "text-6xl"}`}>{r.emoji}</span>
<span className="block text-[11px] font-black">{r.rarity}</span>
<span className="block text-[11px] font-bold leading-4">{r.item}</span>
</div>
))}
</div>
</div>
)}

<h3 className="mt-5 font-black">📦 收藏图鉴（{owned.size}/{data.pool.length} 种 · 共 {data.collection.length} 件）</h3>
<div className="mt-2 grid grid-cols-4 gap-2">
{data.pool.map((p) => {
const n = owned.get(p.item)?? 0;
return (
<div key={p.item} className={`rounded-2xl p-2 text-center ${n? "bg-white/15": "bg-black/25 opacity-50"}`}>
<span className={`block text-3xl ${n? "": "grayscale"}`}>{n? p.emoji: "❓"}</span>
<span className={`mt-0.5 inline-block rounded-full bg-gradient-to-r px-2 text-[10px] font-black ${RARITY_STYLE[p.rarity]?? ""}`}>{p.rarity}</span>
<span className="block text-[11px] font-semibold leading-4">{n? p.item: "未获得"}{n > 1? ` ×${n}`: ""}</span>
</div>
);
})}
</div>
<p className="mt-3 text-center text-xs text-violet-200">累计扭蛋 {data.pulls} 次 · 金币不够就等明天签到</p>
</section>
);
}
