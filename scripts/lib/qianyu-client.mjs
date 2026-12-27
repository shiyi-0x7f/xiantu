// 千舆开放 API 最小客户端（脚本测试用）：读取 Key、同步调用、异步任务轮询。
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

export const GATEWAY = "https://aicloud.amap.com/rest/api/qianyu";
const POLL_INTERVAL_MS = 3000;
const POLL_TIMEOUT_MS = 10 * 60 * 1000;
const TASK_DONE = 2;
const TASK_FAILED = 3;

export function loadApiKey() {
  const envPath = join(dirname(fileURLToPath(import.meta.url)), "..", "..", ".env.dev");
  const line = readFileSync(envPath, "utf8")
    .split(/\r?\n/)
    .find((l) => l.startsWith("QIANYU_API_KEY="));
  const key = line?.slice("QIANYU_API_KEY=".length).trim();
  if (!key) throw new Error(`QIANYU_API_KEY 未在 ${envPath} 中配置`);
  return key;
}

async function unwrap(res, label) {
  const body = await res.json();
  if (!res.ok || body.code !== 0) {
    throw new Error(`[${label}] HTTP ${res.status} code=${body.code} ${body.message} traceId=${body.traceId ?? "-"}`);
  }
  return body.data;
}

export async function post(apiKey, subPath, request) {
  const res = await fetch(`${GATEWAY}/${subPath}`, {
    method: "POST",
    headers: { "content-type": "application/json", key: apiKey },
    body: JSON.stringify({ request }),
  });
  return unwrap(res, subPath);
}

export async function get(apiKey, subPath, params) {
  const qs = new URLSearchParams(params).toString();
  const res = await fetch(`${GATEWAY}/${subPath}?${qs}`, { headers: { key: apiKey } });
  return unwrap(res, subPath);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 提交异步任务并轮询至完成，返回 task/result 的 data。 */
export async function runTask(apiKey, submitPath, request, onProgress = () => {}) {
  const { taskId, taskType } = await post(apiKey, submitPath, request);
  onProgress({ taskId, taskType, statusName: "已提交" });
  const deadline = Date.now() + POLL_TIMEOUT_MS;
  while (Date.now() < deadline) {
    let status;
    try {
      status = await get(apiKey, "task/status", { taskId, taskType });
    } catch (err) {
      // 轮询遇网络抖动：任务仍在服务端执行（已计费），记录后继续轮询
      onProgress({ statusName: `轮询失败将重试：${err.message}` });
      await sleep(POLL_INTERVAL_MS);
      continue;
    }
    onProgress(status);
    if (status.status === TASK_DONE) return get(apiKey, "task/result", { taskId, taskType });
    if (status.status === TASK_FAILED) {
      throw new Error(`任务 ${taskId} 失败：${status.errorCode} ${status.errorMessage}`);
    }
    await sleep(POLL_INTERVAL_MS);
  }
  throw new Error(`任务 ${taskId} 轮询超时`);
}
