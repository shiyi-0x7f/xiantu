# amap · 高德探图者大赛

参赛资料与代码。当前内容：高德千舆·空间智能开放平台（https://lbsai.amap.com/open-api）API 文档的本地化。

## 目录

- `dev_docs/qianyu-open-api/api-reference.md` — 完整 API 文档（11 个开放能力：鉴权、参数、响应、示例、计费、MCP 配置）
- `dev_docs/qianyu-open-api/api-definitions.json` — 同一份定义的结构化 JSON，便于程序读取
- `scripts/qianyu-api-defs.mjs` — 接口定义数据源（转写自页面前端 bundle）
- `scripts/gen-qianyu-api-doc.mjs` — 由数据源生成上述文档

## 重新生成文档

需要 Node.js ≥ 18：

```bash
node scripts/gen-qianyu-api-doc.mjs
```

页面改版后，先对照新 bundle 更新 `scripts/qianyu-api-defs.mjs`，再运行上述命令。

## 调用千舆 API

1. 复制 `.env.dev.example` 为 `.env.dev`，填入 `QIANYU_API_KEY`（`.env.dev` 已 gitignore，勿提交）
2. 探测某城市的 POI 覆盖（每个关键词消耗 15 积分）：

```bash
node scripts/probe-poi.mjs 绵阳 猕猴桃合作社 采摘园 --out probe.json
```

3. 调用任意接口（`task/submit/*` 异步任务自动轮询结果）：

```bash
node scripts/run-task.mjs task/submit/isochrone req.json out.json
node scripts/run-task.mjs lbs/direction req.json out.json
```

## 区域冷启动与原型构建

```bash
# 用千舆 API + 公开名录自动生成一个区县的数据（约 40 秒、约 820 积分）
node scripts/bootstrap-region.mjs data/regions/jiangyou.config.json data/regions/jiangyou.json
# 构建单文件原型：prototype/src/mock.template.html + data/demo/anzhou.json + data/regions/*.json
# 输出 prototype/mock.html（本地打开）与 dist/index.html（部署入口）
node scripts/build-mock.mjs
```

- `prototype/src/`：`mock.template.html`（主模板）+ 按功能拆分的 `ui.*`（可撤销提示、操作引导）、`onboard.*`（商家入驻模拟）、`mobile.*`（手机上图下表分屏、触屏编辑），构建时内联为单文件
- `data/regions/<id>.config.json`：区县配置（出发点、名录特产、文旅关键词、各类名额）
- `data/market-days/mianyang.json`：绵阳各区县赶集日（公开汇总）
- `data/demo/anzhou.json`：安州样板的实测数据（路线矩阵、等时圈、客群画像）

## 作品方案

见 `dev_docs/proposal.md`（「鲜途」：空间智能 + 智慧文旅；全域本地游 + 产地入驻 + 产销撮合 + 数据服务）。可交互原型：浏览器直接打开 `prototype/mock.html`（需联网加载地图瓦片）。

## 部署（Vercel 静态站点）

页面是纯静态单文件，所有千舆数据在构建时已预先计算并内嵌，**线上不调用千舆 API、不需要也不应配置 API Key**。

- `vercel.json`：构建命令 `node scripts/build-mock.mjs`，输出目录 `dist/`
- `.vercelignore`：排除 `.env.*`、`dev_docs/`、`data/videos/` 与本地构建产物等，不上传密钥和大文件

```bash
vercel        # 首次（本机已装 Vercel CLI；未装可用 pnpm dlx vercel）：登录并关联项目，生成预览地址
vercel --prod # 发布正式地址
```

也可以把仓库推到 GitHub 后在 Vercel 控制台导入，Framework 选 Other，其余沿用 `vercel.json`。

注意：`*.vercel.app` 在中国大陆部分网络下访问不稳定，面向国内评委演示建议绑定自定义域名；地图瓦片来自高德、Leaflet 来自 unpkg，需联网。
