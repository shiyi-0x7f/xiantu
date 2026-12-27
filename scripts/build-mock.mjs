// 构建单文件原型：模板 + 安州样板数据 + 冷启动生成的区域数据 → prototype/mock.html
// 同时输出 dist/index.html 作为静态站点入口（Vercel 部署用）。
// 用法：node scripts/build-mock.mjs
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from "node:fs";

const root = new URL("../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");

const anzhou = JSON.parse(read("data/demo/anzhou.json"));
const regions = {};
for (const f of readdirSync(new URL("data/regions/", root))) {
  if (f.endsWith(".json") && !f.endsWith(".config.json")) {
    const r = JSON.parse(read(`data/regions/${f}`));
    regions[r.id] = r;
  }
}
const data = { iso: anzhou.iso, prof: anzhou.prof, matrix: anzhou.matrix, regions };
// 模板中的 /*__INCLUDE:<file>__*/ 替换为 prototype/src/<file> 的内容（样式与脚本按功能拆分）
const html = read("prototype/src/mock.template.html")
  .replace(/\/\*__INCLUDE:([\w.-]+)__\*\//g, (_, f) => read(`prototype/src/${f}`))
  .replace("/*__DATA__*/", () => JSON.stringify(data));
writeFileSync(new URL("prototype/mock.html", root), html);
mkdirSync(new URL("dist/", root), { recursive: true });
writeFileSync(new URL("dist/index.html", root), html);
process.stdout.write(`prototype/mock.html、dist/index.html 已生成（${(html.length / 1024).toFixed(0)} KB，区域：安州样板 + ${Object.keys(regions).join("、") || "无"}）\n`);
