// 根据本地 qianyu-api-defs.mjs 生成高德千舆开放 API 文档（Markdown + JSON）。
// 用法：node scripts/gen-qianyu-api-doc.mjs [输出目录，默认 dev_docs/qianyu-open-api]
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  APIS, COMMON_RESPONSE, GATEWAY, PREFIX, REQUEST_ID, SOURCE_CHUNK, UNDOCUMENTED, INPUTS, outputOf,
} from "./qianyu-api-defs.mjs";

const OUT_DIR = path.resolve(process.argv[2] ?? "dev_docs/qianyu-open-api");
const REQ = { true: "必填", false: "可选", conditional: "条件必填" };

function fieldRows(fields, prefix, input) {
  return fields.flatMap((f) => {
    const name = prefix + f.name;
    const row = input
      ? `| \`${name}\` | \`${f.type}\` | ${REQ[String(f.required ?? false)]} | ${f.zh} |`
      : `| \`${name}\` | \`${f.type}\` | ${f.zh} |`;
    const sub = f.children ? fieldRows(f.children, name + (f.type.endsWith("[]") ? "[]." : "."), input) : [];
    return [row, ...sub];
  });
}

function table(fields, input, prefix = "") {
  const head = input ? "| 参数 | 类型 | 必填 | 说明 |\n|---|---|---|---|" : "| 字段 | 类型 | 说明 |\n|---|---|---|";
  return [head, ...fieldRows(fields, prefix, input)].join("\n");
}

function billing(api) {
  const p = api.unitCredits;
  if (api.code === "regeocode") return `每个成功解析的坐标 ${p} 积分`;
  if (api.code === "text_search") return `每个成功查询项 ${p} 积分`;
  if (api.category === "任务查询") return `每次查询 ${p} 积分`;
  return api.asyncTask ? `每个成功任务 ${p} 积分` : `每次成功调用 ${p} 积分`;
}

const body = (api) => (api.method === "GET" ? api.request : { request: api.request });
const json = (v) => "```json\n" + JSON.stringify(v, null, 2) + "\n```";

// 与页面「复制调用示例」生成逻辑一致
function sampleCurl(api) {
  const url = GATEWAY + api.path;
  const q = (s) => "'" + s.replaceAll("'", "'\\''") + "'";
  const isGet = api.method === "GET";
  const data = isGet
    ? Object.entries(api.request).map(([k, v]) => "--data-urlencode " + q(`${k}=${v}`))
    : ["-H 'Content-Type: application/json'", "--data-binary " + q(JSON.stringify(body(api), null, 2))];
  return [`curl ${isGet ? "-G" : "-X POST"} "${url}"`, '-H "key: ${QIANYU_API_KEY}"', ...data].join(" \\\n  ");
}

function samplePython(api) {
  const isGet = api.method === "GET";
  return [
    "import os, requests",
    "",
    `url = "${GATEWAY}${api.path}"`,
    `params = ${JSON.stringify(body(api), null, 4)}`,
    `response = requests.${api.method.toLowerCase()}(url,`,
    '    headers={"key": os.environ["QIANYU_API_KEY"]},',
    isGet ? "    params=params," : "    json=params,",
    "    timeout=30)",
    "print(response.json())",
  ].join("\n");
}

function renderApi(api, idx) {
  const o = outputOf(api.code);
  // 与官网一致：POST 业务参数带 request. 前缀，requestId 置后
  const inputs =
    api.method === "GET"
      ? INPUTS[api.code]
      : [...INPUTS[api.code].map((x) => ({ ...x, name: "request." + x.name })), REQUEST_ID];
  const lines = [
    `## ${idx}. ${api.name}（${api.code}）`,
    "",
    api.description,
    "",
    `- **接口**：\`${api.method} ${GATEWAY}${api.path}\``,
    `- **MCP 工具名**：\`${api.code}\``,
    `- **分类**：${api.category}　**调用方式**：${api.asyncTask ? "异步任务" : "同步返回"}`,
    `- **计费**：${billing(api)}${api.billingNote ? `（${api.billingNote}）` : ""}`,
    "",
    ...(api.asyncTask
      ? [
          "> **异步任务的调用顺序**：提交后保存回执中的 `taskId` 和 `taskType`。用它们[查询任务状态](#10-查询任务状态get_task_status)，成功完成后再[获取任务结果](#11-获取任务结果get_task_result)。两次查询均不另收费。",
          "",
        ]
      : []),
    "### 输入参数",
    "",
    api.method === "GET"
      ? "参数通过 URL 查询字符串传入。"
      : "请求体为 JSON。业务参数放在必填的 `request` 对象中，`requestId` 是可选的顶层字段。",
    "",
    table(inputs, true),
    "",
    "**输入示例**",
    "",
    ...(api.category === "任务查询"
      ? ["请把示例中的 `<taskId>` 和 `<taskType>` 替换为同一次异步提交回执中的值。", ""]
      : []),
    json(body(api)),
    "",
    "### 输出参数",
    "",
    api.asyncTask
      ? "成功提交时 `data` 返回任务回执，最终业务数据由「获取任务结果」接口返回。"
      : "成功时 `code` 为 0，业务结果在 `data` 中。以下是 `data` 的业务字段。",
    "",
    table(o.fields, false, "data."),
  ];
  if (o.delivery) lines.push("", `**任务完成后返回**（taskType = \`${o.delivery.type}\`）：${o.delivery.zh}`);
  lines.push(
    "", "**输出示例**（格式示例，实际值随请求变化）", "", json(o.example), "",
    "**cURL**", "", "```bash\n" + sampleCurl(api) + "\n```", "",
    "**Python**", "", "```python\n" + samplePython(api) + "\n```", "",
  );
  return lines.join("\n");
}

function anchor(api, idx) {
  // GitHub 风格锚点：小写、去标点、空格转 -
  return `${idx}-${api.name}${api.code}`.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/\s/g, "-");
}

function renderDoc() {
  const cats = ["基础服务", "空间分析", "任务查询"];
  const mcp = { mcpServers: { "qianyu-mcp-public": { url: `${GATEWAY}${PREFIX}/mcp`, type: "http", headers: { key: "<your-api-key>" } } } };
  return [
    "# 高德千舆 · 空间智能开放平台 API 文档",
    "",
    `> 来源：https://lbsai.amap.com/open-api （探图者大赛可调用接口），转写自前端 bundle \`${SOURCE_CHUNK}\`（2026-12-02 抓取）。`,
    "> 本文件由 `node scripts/gen-qianyu-api-doc.mjs` 生成，请勿手改；数据源为 `scripts/qianyu-api-defs.mjs`。",
    "",
    "## 接入概览",
    "",
    `- **网关域名**：\`${GATEWAY}\`，统一前缀 \`${PREFIX}\``,
    "- **鉴权**：HTTP 请求头 `key: <API Key>`。Key 在 https://lbsai.amap.com/open-api 登录后创建，仅用于服务端调用，勿暴露到前端。",
    "- **请求格式**：`GET` 接口参数走 URL 查询字符串；`POST` 接口请求体为 JSON：`{ \"requestId\"?: string, \"request\": { ...业务参数 } }`。",
    "- **坐标系**：全部为 GCJ-02；字符串坐标格式 `经度,纬度`。",
    `- **能力数**：${cats.map((c) => `${c} ${APIS.filter((a) => a.category === c).length}`).join(" · ")}`,
    "",
    "### 公共响应字段",
    "",
    "响应体统一为 `{ code, message, traceId?, data }`。HTTP 成功响应 `code` 为 0；失败时查看 `code` 与 `message`。",
    "",
    table(COMMON_RESPONSE, false),
    "",
    "### 幂等参数（所有 POST 接口）",
    "",
    table([REQUEST_ID], true),
    "",
    "### 异步任务调用顺序",
    "",
    "1. 调用 `task/submit/*` 提交任务，保存回执中的 `taskId` 和 `taskType`；",
    "2. 调用 `task/status` 查询进度（`status`：0 排队、1 运行、2 完成、3 失败）；",
    "3. 完成后调用 `task/result` 获取结果。两次查询均不另收费。",
    "",
    "### MCP 接入",
    "",
    "将以下配置粘贴到 MCP 客户端，把 `<your-api-key>` 替换为自己的 Key（MCP 工具名即各接口的 code）：",
    "",
    json(mcp),
    "",
    "## 能力索引",
    "",
    "| # | 能力 | MCP 工具 | 分类 | 接口 | 方式 | 计费 |",
    "|---|---|---|---|---|---|---|",
    ...APIS.map((a, i) => `| ${i + 1} | [${a.name}](#${anchor(a, i + 1)}) | \`${a.code}\` | ${a.category} | \`${a.method} ${a.path}\` | ${a.asyncTask ? "异步" : "同步"} | ${billing(a)} |`),
    "",
    ...APIS.map((a, i) => renderApi(a, i + 1)),
    "## 附录：未公开文档的能力",
    "",
    "以下能力仅出现在页面用量记录的名称映射中，**没有**公开参数文档，可能尚未对外开放，调用前请确认：",
    "",
    "| 代码 | 名称 | 路径 |",
    "|---|---|---|",
    ...UNDOCUMENTED.map(([c, n, p]) => `| \`${c}\` | ${n} | \`${PREFIX}/${p}\` |`),
    "",
  ].join("\n");
}

await mkdir(OUT_DIR, { recursive: true });
await writeFile(path.join(OUT_DIR, "api-reference.md"), renderDoc(), "utf8");
const defs = {
  source: SOURCE_CHUNK, gateway: GATEWAY, commonResponse: COMMON_RESPONSE, requestId: REQUEST_ID,
  apis: APIS.map((a) => ({ ...a, billing: billing(a), input: INPUTS[a.code], output: outputOf(a.code) })),
  undocumented: UNDOCUMENTED.map(([code, name, p]) => ({ code, name, path: `${PREFIX}/${p}` })),
};
await writeFile(path.join(OUT_DIR, "api-definitions.json"), JSON.stringify(defs, null, 2) + "\n", "utf8");
console.log(`已生成 ${APIS.length} 个接口文档 -> ${OUT_DIR}`);
