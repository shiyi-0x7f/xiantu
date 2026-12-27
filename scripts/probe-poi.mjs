// 探测千舆关键词地点搜索在指定城市的 POI 覆盖情况（每个关键词 15 积分）。
// 用法：node scripts/probe-poi.mjs <城市> <关键词1> [关键词2 ...] [--out <原始结果json路径>]
// Key 从项目根目录 .env.dev 的 QIANYU_API_KEY 读取。

import { writeFileSync } from "node:fs";
import { loadApiKey, post } from "./lib/qianyu-client.mjs";

const PAGE_SIZE = 25;

function parseArgs(argv) {
  const outIdx = argv.indexOf("--out");
  const out = outIdx >= 0 ? argv[outIdx + 1] : undefined;
  const rest = outIdx >= 0 ? argv.filter((_, i) => i !== outIdx && i !== outIdx + 1) : argv;
  const [city, ...keywords] = rest;
  if (!city || keywords.length === 0) {
    throw new Error("用法：node scripts/probe-poi.mjs <城市> <关键词...> [--out <path>]");
  }
  return { city, keywords, out };
}

async function main() {
  const { city, keywords, out } = parseArgs(process.argv.slice(2));
  const apiKey = loadApiKey();
  const raw = {};
  for (const kw of keywords) {
    try {
      const { result } = await post(apiKey, "lbs/text-search", { keywords: kw, city, cityLimit: true, offset: PAGE_SIZE });
      raw[kw] = result;
      const pois = result.pois ?? [];
      process.stdout.write(`\n=== ${kw}：共 ${result.count} 条，本页 ${pois.length} 条 ===\n`);
      for (const p of pois) {
        process.stdout.write(`- ${p.name} | ${p.id} | ${p.type} | ${p.region?.district ?? ""} ${p.address ?? ""} | ${p.location}\n`);
      }
    } catch (err) {
      raw[kw] = { error: String(err) };
      process.stderr.write(`${err.stack ?? err}\n`);
    }
  }
  if (out) writeFileSync(out, JSON.stringify(raw, null, 2), "utf8");
}

main().catch((err) => {
  process.stderr.write(`${err.stack ?? err}\n`);
  process.exit(1);
});
