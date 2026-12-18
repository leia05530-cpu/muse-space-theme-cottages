import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { desc, eq } from "drizzle-orm";
import * as schema from "./schema";

const POOL: { item: string; rarity: string; emoji: string; w: number}[] = [
{ item: "金色橡果灯", rarity: "SSR", emoji: "🌰", w: 3},
{ item: "月光水晶球", rarity: "SSR", emoji: "🔮", w: 3},
{ item: "彩虹独角兽玩偶", rarity: "SSR", emoji: "🦄", w: 2},
{ item: "樱花团扇", rarity: "SR", emoji: "🌸", w: 8},
{ item: "蜂蜜罐头", rarity: "SR", emoji: "🍯", w: 8},
{ item: "星空投影仪", rarity: "SR", emoji: "✨", w: 7},
{ item: "小猫茶杯", rarity: "SR", emoji: "🐱", w: 8},
{ item: "蘑菇小夜灯", rarity: "R", emoji: "🍄", w: 14},
{ item: "松果挂饰", rarity: "R", emoji: "🌲", w: 14},
{ item: "草莓蛋糕", rarity: "R", emoji: "🍰", w: 13},
{ item: "木头小火车", rarity: "R", emoji: "🚂", w: 12},
{ item: "四叶草书签", rarity: "R", emoji: "🍀", w: 8},
];
function draw() {
const total = POOL.reduce((s, p) => s + p.w, 0);
let r = Math.random() * total;
for (const p of POOL) { r -= p.w; if (r <= 0) return p;}
return POOL[POOL.length - 1]?? POOL[0]!;
}
async function ensure(ctx: Ctx) {
const db = ctx.db<typeof schema>();
const s = await db.select().from(schema.settings);
if (!s.length) await db.insert(schema.settings).values({ id: 1});
const st = await db.select().from(schema.state);
if (!st.length) await db.insert(schema.state).values({ id: 1});
}
async function load(ctx: Ctx) {
await ensure(ctx);
const db = ctx.db<typeof schema>();
const [s] = await db.select().from(schema.settings);
const [st] = await db.select().from(schema.state);
const ns = await db.select().from(schema.notes).orderBy(desc(schema.notes.id)).limit(50);
const col = await db.select().from(schema.collection).orderBy(desc(schema.collection.id)).limit(200);
return {
nickname: s?.nickname?? "", cottageName: s?.cottageName?? "",
favoriteTheme: s?.favoriteTheme?? "hobbit", onboarded: (s?.onboarded?? 0) === 1,
coins: st?.coins?? 600, pulls: st?.pulls?? 0, theme: st?.theme?? "hobbit",
weather: st?.weather?? "sunny", season: st?.season?? "auto",
lastClaim: st?.lastClaim?? "", englishDone: st?.englishDone?? "",
notes: ns.map((n) => ({ id: n.id, text: n.text, isSample: n.isSample === 1})),
collection: col.map((c) => ({ id: c.id, item: c.item, rarity: c.rarity, emoji: c.emoji, isSample: c.isSample === 1})),
pool: POOL.map((p) => ({ item: p.item, rarity: p.rarity, emoji: p.emoji})),
};
}
const stateResp = z.object({
nickname: z.string(), cottageName: z.string(), favoriteTheme: z.string(), onboarded: z.boolean(),
coins: z.number(), pulls: z.number(), theme: z.string(), weather: z.string(), season: z.string(),
lastClaim: z.string(), englishDone: z.string(),
notes: z.array(z.object({ id: z.number(), text: z.string(), isSample: z.boolean()})),
collection: z.array(z.object({ id: z.number(), item: z.string(), rarity: z.string(), emoji: z.string(), isSample: z.boolean()})),
pool: z.array(z.object({ item: z.string(), rarity: z.string(), emoji: z.string()})),
});

export const Actions = {
getState: defineAction({
description: "读取小屋资料、金币、便签与扭蛋收藏",
request: z.object({}), response: stateResp,
async handler(ctx) { return load(ctx);},
}),
saveProfile: defineAction({
description: "保存昵称、小屋名与偏好主题",
request: z.object({ nickname: z.string().trim().max(20), cottageName: z.string().trim().max(20), favoriteTheme: z.string().max(20)}),
response: stateResp,
async handler(ctx, a) {
await ensure(ctx);
const db = ctx.db<typeof schema>();
await db.update(schema.settings).set({ nickname: a.nickname, cottageName: a.cottageName, favoriteTheme: a.favoriteTheme, onboarded: 1}).where(eq(schema.settings.id, 1));
await db.update(schema.state).set({ theme: a.favoriteTheme}).where(eq(schema.state.id, 1));
ctx.invalidateQueries(); return load(ctx);
},
}),
skipOnboard: defineAction({
description: "跳过首次引导",
request: z.object({}), response: stateResp,
async handler(ctx) {
await ensure(ctx);
await ctx.db<typeof schema>().update(schema.settings).set({ onboarded: 1}).where(eq(schema.settings.id, 1));
ctx.invalidateQueries(); return load(ctx);
},
}),
loadSample: defineAction({
description: "载入带示例标记的便签与收藏",
request: z.object({}), response: stateResp,
async handler(ctx) {
await ensure(ctx);
const db = ctx.db<typeof schema>();
const existing = await db.select().from(schema.notes).where(eq(schema.notes.isSample, 1));
if (!existing.length) {
await db.insert(schema.notes).values([
{ text: "窗外下雨的话，就泡一杯热可可。", isSample: 1},
{ text: "记得给阳台的花浇水。", isSample: 1},
]);
await db.insert(schema.collection).values([
{ item: "蘑菇小夜灯", rarity: "R", emoji: "🍄", isSample: 1},
{ item: "樱花团扇", rarity: "SR", emoji: "🌸", isSample: 1},
]);
}
await db.update(schema.settings).set({ onboarded: 1}).where(eq(schema.settings.id, 1));
ctx.invalidateQueries(); return load(ctx);
},
}),
clearSample: defineAction({
description: "清空示例便签与示例收藏",
request: z.object({}), response: stateResp,
async handler(ctx) {
const db = ctx.db<typeof schema>();
await db.delete(schema.notes).where(eq(schema.notes.isSample, 1));
await db.delete(schema.collection).where(eq(schema.collection.isSample, 1));
ctx.invalidateQueries(); return load(ctx);
},
}),
setScene: defineAction({
description: "切换主题、天气或季节并持久化",
request: z.object({ theme: z.string().max(20).optional(), weather: z.string().max(20).optional(), season: z.string().max(20).optional()}),
response: stateResp,
async handler(ctx, a) {
await ensure(ctx);
const patch: Record<string, string> = {};
if (a.theme) patch.theme = a.theme;
if (a.weather) patch.weather = a.weather;
if (a.season) patch.season = a.season;
if (Object.keys(patch).length) await ctx.db<typeof schema>().update(schema.state).set(patch).where(eq(schema.state.id, 1));
ctx.invalidateQueries(); return load(ctx);
},
}),
addNote: defineAction({
description: "在小屋便签墙贴一张便签",
request: z.object({ text: z.string().trim().min(1).max(120)}), response: stateResp,
async handler(ctx, a) {
await ctx.db<typeof schema>().insert(schema.notes).values({ text: a.text});
ctx.invalidateQueries(); return load(ctx);
},
}),
deleteNote: defineAction({
description: "撕掉一张便签",
request: z.object({ id: z.number().int()}), response: stateResp,
async handler(ctx, a) {
await ctx.db<typeof schema>().delete(schema.notes).where(eq(schema.notes.id, a.id));
ctx.invalidateQueries(); return load(ctx);
},
}),
claimDaily: defineAction({
description: "每日签到领扭蛋金币",
request: z.object({ today: z.string().max(10)}),
response: z.object({ ok: z.boolean(), msg: z.string(), state: stateResp}),
async handler(ctx, a) {
await ensure(ctx);
const db = ctx.db<typeof schema>();
const [st] = await db.select().from(schema.state);
if (st?.lastClaim === a.today) return { ok: false, msg: "今天已经签到啦，明天再来", state: await load(ctx)};
await db.update(schema.state).set({ coins: (st?.coins?? 0) + 300, lastClaim: a.today}).where(eq(schema.state.id, 1));
ctx.invalidateQueries();
return { ok: true, msg: "签到成功 +300 金币", state: await load(ctx)};
},
}),
pull: defineAction({
description: "扭蛋抽奖（单抽或十连），扣金币并入收藏",
request: z.object({ count: z.union([z.literal(1), z.literal(10)])}),
response: z.object({
ok: z.boolean(), msg: z.string(),
results: z.array(z.object({ item: z.string(), rarity: z.string(), emoji: z.string()})),
state: stateResp,
}),
async handler(ctx, a) {
await ensure(ctx);
const db = ctx.db<typeof schema>();
const [st] = await db.select().from(schema.state);
const cost = a.count === 10? 900: 100;
if ((st?.coins?? 0) < cost) return { ok: false, msg: `金币不够啦，还差 ${cost - (st?.coins?? 0)}，先去签到`, results: [], state: await load(ctx)};
const results = Array.from({ length: a.count}, () => draw());
// 十连保底 SR+
if (a.count === 10 &&!results.some((r) => r.rarity!== "R")) {
const sr = POOL.filter((p) => p.rarity === "SR");
results[9] = sr[Math.floor(Math.random() * sr.length)]?? results[9]!;
}
await db.insert(schema.collection).values(results.map((r) => ({ item: r.item, rarity: r.rarity, emoji: r.emoji})));
await db.update(schema.state).set({ coins: (st?.coins?? 0) - cost, pulls: (st?.pulls?? 0) + a.count}).where(eq(schema.state.id, 1));
ctx.invalidateQueries();
return { ok: true, msg: "抽到啦！", results: results.map((r) => ({ item: r.item, rarity: r.rarity, emoji: r.emoji})), state: await load(ctx)};
},
}),
markEnglish: defineAction({
description: "标记今日英语已学会",
request: z.object({ today: z.string().max(10)}), response: stateResp,
async handler(ctx, a) {
await ensure(ctx);
const db = ctx.db<typeof schema>();
const [st] = await db.select().from(schema.state);
const done = new Set((st?.englishDone?? "").split(",").filter(Boolean));
done.add(a.today);
await db.update(schema.state).set({ englishDone: [...done].slice(-90).join(",")}).where(eq(schema.state.id, 1));
ctx.invalidateQueries(); return load(ctx);
},
}),
} satisfies ActionsModule;
