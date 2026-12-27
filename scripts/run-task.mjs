// 调用千舆 API（同步接口或异步任务），结果写入 JSON 文件。
// 用法：node scripts/run-task.mjs <subPath> <request.json 路径> <输出 json 路径>
//   subPath 以 task/submit/ 开头时自动轮询任务结果，例如：
//   node scripts/run-task.mjs task/submit/isochrone req.json out.json
//   node scripts/run-task.mjs lbs/direction req.json out.json

import { readFileSync, writeFileSync } from "node:fs";
import { loadApiKey, post, runTask } from "./lib/qianyu-client.mjs";

async function main() {
  const [subPath, reqPath, outPath] = process.argv.slice(2);
  if (!subPath || !reqPath || !outPath) {
    throw new Error("用法：node scripts/run-task.mjs <subPath> <request.json> <out.json>");
  }
  const apiKey = loadApiKey();
  const request = JSON.parse(readFileSync(reqPath, "utf8"));
  const started = Date.now();
  const data = subPath.startsWith("task/submit/")
    ? await runTask(apiKey, subPath, request, (s) =>
        process.stdout.write(`  ${s.taskId ? `taskId=${s.taskId} ` : ""}${s.statusName ?? s.status} ${s.phase ?? ""} ${s.percent ?? ""}\n`),
      )
    : await post(apiKey, subPath, request);
  writeFileSync(outPath, JSON.stringify(data, null, 2), "utf8");
  process.stdout.write(`完成 ${subPath}，耗时 ${((Date.now() - started) / 1000).toFixed(1)}s → ${outPath}\n`);
}

main().catch((err) => {
  process.stderr.write(`${err.stack ?? err}\n`);
  process.exit(1);
});
