// 区域冷启动：只用千舆 API + 公开名录（L1 空间底座 + L2 特产知识），自动生成一个区县的演示数据。
// 产地点位全部标记为「疑似 · 待认领」，等待商家认领（L3）。
//
// 用法：node scripts/bootstrap-region.mjs data/regions/<id>.config.json data/regions/<id>.json
// 依赖：.env.dev 中的 QIANYU_API_KEY；data/market-days/mianyang.json（赶集日公开汇总）。

import { readFileSync, writeFileSync } from "node:fs";
import { loadApiKey, post, runTask } from "./lib/qianyu-client.mjs";
import { simplify, distanceM } from "./lib/geo.mjs";

const PAGE_SIZE = 25;
const MAX_NODES = 22; // 不含出发点；两两路线数 = n(n+1)/2
const DEDUP_M = 400; // 同类点位 400 m 内视为同一处
const ROUTE_TOL = 0.0004;
const CONCURRENCY = 5;
const CREDITS = { search: 15, regeo: 15, route: 1, isochrone: 250 };
const DEFAULT_STAY = { pick: 90, culture: 75, scenic: 120, food: 60, stay: 0, shop: 30 };
// 子设施（停车场、售票处等）不是游玩目的地
const NOISE_TYPE = /交通设施服务|公共设施|生活服务|政府机构/;
const NOISE_NAME = /停车场|售票|游客中心|服务中心|服务区|厕所|出入口|入口|出口|上下客|充电|建设中|暂停营业|已关闭/;
const CULTURE_NAME = /博物馆|纪念馆|故里|故居|古镇|寺|庙|观|祠|书院|老街/;

const usage = { search: 0, regeo: 0, route: 0, isochrone: 0 };
const startedAt = Date.now();
const log = (msg) => process.stdout.write(`${msg}\n`);

function loadMarketRules(district) {
  const table = JSON.parse(readFileSync(new URL("../data/market-days/mianyang.json", import.meta.url), "utf8"));
  const rules = {};
  for (const [rule, towns] of Object.entries(table.counties[district] ?? {})) {
    const parsed = rule === "daily" || rule === "odd" || rule === "even" ? rule : rule.split(",").map(Number);
    for (const t of towns) rules[t] = parsed;
  }
  return rules;
}

async function search(apiKey, adcode, keywords) {
  usage.search++;
  const { result } = await post(apiKey, "lbs/text-search", { keywords, city: adcode, cityLimit: true, offset: PAGE_SIZE });
  return result.pois ?? [];
}

const toPoint = (p) => p.location.split(",").map(Number);
const isNoise = (p) => NOISE_TYPE.test(p.type) || NOISE_NAME.test(p.name);
const rankOf = (p) => (/国家级景点/.test(p.type) ? 3 : /省级景点/.test(p.type) ? 1 : 0);

/** 把候选 POI 加入点位表：去噪、同类去重、子景点（名称含「-」且前缀已选）跳过。 */
function pick(nodes, pois, cat, limit, extra = () => ({})) {
  let added = 0;
  for (const p of pois) {
    if (added >= limit || Object.keys(nodes).length >= MAX_NODES) break;
    if (isNoise(p)) continue;
    const pt = toPoint(p);
    const dup = Object.values(nodes).some(
      (n) => n.poiId === p.id || (n.cat === cat && distanceM(pt, [n.lon, n.lat]) < DEDUP_M) || p.name.startsWith(`${n.name}-`),
    );
    if (dup) continue;
    nodes[`${cat}${Object.keys(nodes).length}`] = {
      name: p.name, poiId: p.id, cat, lon: pt[0], lat: pt[1], poiType: p.type, address: p.address ?? "",
      stay: DEFAULT_STAY[cat], score: 6 + rankOf(p), ...extra(p),
    };
    added++;
  }
}

async function collectNodes(apiKey, cfg) {
  const nodes = {};
  // 产地（L2 名录 → 千舆搜索 → 名称匹配 → 疑似产地）
  for (const prod of cfg.products) {
    const re = new RegExp(prod.match);
    const hits = [];
    for (const kw of prod.keywords) hits.push(...(await search(apiKey, cfg.adcode, kw)));
    const origins = hits.filter((p) => re.test(p.name) && !/超市|水果店|专卖|批发|饮品|餐/.test(p.name + p.type));
    const left = cfg.limits.pick - Object.values(nodes).filter((n) => n.cat === "pick").length;
    pick(nodes, origins, "pick", Math.min(2, left), () => ({ product: prod.key, status: "suspected" }));
    log(`  产地 ${prod.name}：命中 ${origins.length} 条`);
  }
  // 文旅与配套（L1）
  for (const [cat, kws] of Object.entries(cfg.categories)) {
    const hits = [];
    for (const kw of kws) hits.push(...(await search(apiKey, cfg.adcode, kw)));
    hits.sort((a, b) => rankOf(b) - rankOf(a));
    if (cat === "scenic" || cat === "culture") {
      const want = (p) => (cat === "culture") === CULTURE_NAME.test(p.name);
      pick(nodes, hits.filter(want), cat, cfg.limits[cat]);
    } else {
      pick(nodes, hits, cat, cfg.limits[cat]);
    }
    log(`  ${cat}：候选 ${hits.length} 条`);
  }
  return nodes;
}

async function attachTowns(apiKey, nodes, rules) {
  const keys = Object.keys(nodes);
  for (let i = 0; i < keys.length; i += 10) {
    const part = keys.slice(i, i + 10);
    usage.regeo++;
    const data = await post(apiKey, "lbs/regeocode", {
      locations: part.map((k) => ({ longitude: nodes[k].lon, latitude: nodes[k].lat })),
    });
    data.results.forEach((r, j) => {
      const town = (r.address?.township ?? "").replace(/(镇|乡|街道)$/, "");
      nodes[part[j]].town = town;
      nodes[part[j]].marketRule = rules[town] ?? null;
    });
  }
}

async function buildMatrix(apiKey, nodes) {
  const keys = Object.keys(nodes);
  const pairs = [];
  for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) pairs.push([keys[i], keys[j]]);
  const matrix = {};
  const failed = [];
  const worker = async () => {
    while (pairs.length) {
      const [a, b] = pairs.shift();
      usage.route++;
      try {
        const data = await post(apiKey, "lbs/direction", {
          mode: "driving", origin: `${nodes[a].lon},${nodes[a].lat}`, destination: `${nodes[b].lon},${nodes[b].lat}`,
        });
        const p = data.route.paths[0];
        const pts = p.steps.flatMap((s) => (s.polyline || "").split(";").filter(Boolean).map((x) => x.split(",").map(Number)));
        matrix[`${a}|${b}`] = {
          km: +(p.distance / 1000).toFixed(1), min: Math.round(p.duration / 60),
          pts: simplify(pts, ROUTE_TOL).map(([x, y]) => [+x.toFixed(5), +y.toFixed(5)]),
        };
      } catch (err) {
        failed.push(`${a}|${b}: ${err.message}`);
      }
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  return { matrix, failed };
}

async function main() {
  const [cfgPath, outPath] = process.argv.slice(2);
  if (!cfgPath || !outPath) throw new Error("用法：node scripts/bootstrap-region.mjs <config.json> <out.json>");
  const cfg = JSON.parse(readFileSync(cfgPath, "utf8"));
  const apiKey = loadApiKey();
  const rules = loadMarketRules(cfg.district);

  log(`[1/5] 出发点`);
  const [st] = (await search(apiKey, cfg.adcode, cfg.start.keywords)).filter((p) => !isNoise(p) || /火车站/.test(p.type));
  const startPt = toPoint(st);

  log(`[2/5] 搜索产地与文旅点位`);
  const found = await collectNodes(apiKey, cfg);
  const nodes = { start: { name: cfg.start.name, poiId: st.id, cat: "start", lon: startPt[0], lat: startPt[1] }, ...found };

  log(`[3/5] 逆地理编码 → 乡镇与赶集日`);
  await attachTowns(apiKey, found, rules);

  log(`[4/5] 两两驾车路线（${Object.keys(nodes).length} 个点位）`);
  const { matrix, failed } = await buildMatrix(apiKey, nodes);

  log(`[5/5] 出发点驾车 60 分钟等时圈`);
  usage.isochrone++;
  const iso = await runTask(apiKey, "task/submit/isochrone", {
    location: `${startPt[0]},${startPt[1]}`, travelTimeMinutes: 60, transportModeCode: 5, smooth: true,
  });
  const polygon = iso.result.polygon.split(";").filter((_, i) => i % 6 === 0).map((s) => s.split(",").map((v) => +(+v).toFixed(5)));

  const credits = Object.entries(usage).reduce((sum, [k, n]) => sum + n * CREDITS[k], 0);
  const out = {
    id: cfg.id, name: cfg.name, district: cfg.district, generatedAt: new Date().toISOString(),
    products: cfg.products.map(({ key, name, source, towns, icon }) => ({ key, name, source, towns, icon, months: null })),
    nodes, matrix, iso: polygon,
    stats: { nodes: Object.keys(found).length, routes: Object.keys(matrix).length, failedRoutes: failed, apiCalls: usage, credits, seconds: Math.round((Date.now() - startedAt) / 1000) },
  };
  writeFileSync(outPath, JSON.stringify(out));
  log(`完成：${out.stats.nodes} 个点位、${out.stats.routes} 条路线、失败 ${failed.length} 条；约 ${credits} 积分；耗时 ${out.stats.seconds}s → ${outPath}`);
  for (const [k, n] of Object.entries(found)) log(`  ${k.padEnd(10)} ${n.cat.padEnd(8)} ${n.name} · ${n.town ?? "?"}${n.status ? " · 疑似产地" : ""}`);
}

main().catch((err) => {
  process.stderr.write(`${err.stack ?? err}\n`);
  process.exit(1);
});
