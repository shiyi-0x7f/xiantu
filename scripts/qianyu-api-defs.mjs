// 高德千舆开放 API 定义（转写自 https://lbsai.amap.com/open-api 前端 bundle
// assets/OpenApiPage-67405a77.js，2026-12-02 抓取）。仅含静态数据，不执行任何远程代码。
// 页面改版后：重新下载该 chunk，对照 `function V(` / `function d(` / `Nt=` / `Zo=` 处更新本文件。

export const SOURCE_CHUNK = "assets/OpenApiPage-67405a77.js";
export const GATEWAY = "https://aicloud.amap.com";
export const PREFIX = "/rest/api/qianyu";

const BILLING_NOTE = {
  regeocode: "AOI 补查包含在单价内",
  text_search: "批量查询按项累加，空结果也算成功",
};

function api(code, name, description, category, subPath, unitCredits, request) {
  return {
    code,
    name,
    description,
    category,
    method: category === "任务查询" ? "GET" : "POST",
    unitCredits,
    path: `${PREFIX}/${subPath}`,
    request,
    asyncTask: subPath.startsWith("task/submit/"),
    billingNote: BILLING_NOTE[code],
  };
}

// 页面示例里 startTime/endTime 取「7 天前」的 yyyyMMdd
const sampleDay = "<yyyyMMdd>";
const sampleArea = { location: "116.4,39.9", radius: 500 };
const sampleTime = { startTime: sampleDay, endTime: sampleDay };
const sampleLines = [
  { title: "第一天", pointInfoList: [{ name: "故宫博物院", poiId: "B000A8UIN8", lon: 116.397029, lat: 39.917839 }] },
];
const sampleTask = { taskId: "<taskId>", taskType: "<taskType>" };

export const APIS = [
  api("geo", "地理编码", "将地址转换为 GCJ-02 经纬度。", "基础服务", "lbs/geo", 15, { address: "北京市东城区景山前街4号" }),
  api("regeocode", "逆地理编码", "查询坐标对应的地址，可批量查询并获取所在 AOI。", "基础服务", "lbs/regeocode", 15, { longitude: 116.397, latitude: 39.917 }),
  api("text_search", "关键词地点搜索", "按关键词和城市搜索地点，支持批量查询。", "基础服务", "lbs/text-search", 15, { keywords: "故宫博物院", city: "北京" }),
  api("direction", "路线规划", "规划步行、驾车或公交路线。", "基础服务", "lbs/direction", 1, { mode: "walking", origin: "116.4,39.9", destination: "116.41,39.91" }),
  api("ip_location", "IP 定位", "查询公网 IP 所属的省市。", "基础服务", "lbs/ip-location", 1, { ip: "202.38.64.1" }),
  api("personal_map", "个人地图", "将行程和地点生成可分享的地图与二维码链接。", "基础服务", "lbs/personal-map", 1, { orgName: "北京一日游", sceneType: 2, lineList: sampleLines }),
  api("isochrone", "等时圈", "计算从起点出发，在指定时间内可到达的范围。", "空间分析", "task/submit/isochrone", 250, { location: sampleArea.location, travelTimeMinutes: 15 }),
  api("single_location_profile", "单地点客群画像", "查询单个地点的到访规模与人群画像。", "空间分析", "task/submit/traffic-profile", 500, { area: sampleArea, ...sampleTime }),
  api("crowd_aggregate_profile", "多地点合并画像", "合并多个地点的到访人群，去重后生成整体画像。", "空间分析", "task/submit/crowd-profile", 500, { locations: [{ area: sampleArea }, { area: { location: "116.41,39.91", radius: 500 } }], ...sampleTime }),
  api("get_task_status", "查询任务状态", "使用提交回执中的任务标识查询状态和进度。", "任务查询", "task/status", 0, sampleTask),
  api("get_task_result", "获取任务结果", "使用原任务标识获取结果或下载引用。", "任务查询", "task/result", 0, sampleTask),
];

// 仅出现在用量记录名称映射中、无公开参数文档的能力
export const UNDOCUMENTED = [
  ["grid_traffic_stats", "网格客流统计", "task/submit/grid/traffic-stats"],
  ["road_traffic_count", "道路车流统计", "task/submit/road-traffic-count"],
  ["brand_search", "品牌编码查询", "api/brand/search"],
  ["poi_category_stats", "POI 分类统计", "task/submit/poi-category-stats"],
  ["poi_brand_stats", "品牌 POI 统计", "task/submit/poi-brand-stats"],
  ["grid_poi_category_stats", "网格 POI 分类统计", "task/submit/grid/poi-category-stats"],
  ["grid_poi_brand_stats", "网格品牌 POI 统计", "task/submit/grid/poi-brand-stats"],
  ["area_select", "公交线路缓冲区", "task/submit/area-select"],
  ["stay_statistics", "POI 驻留统计", "task/submit/stay-statistics"],
  ["crowd_batch_profile", "多范围分别画像", "task/submit/batch-profile"],
  ["crowd_set_count", "人群集合人数统计", "task/submit/crowd-set-operation/count"],
];

// ---------- 字段定义 ----------
const f = (name, type, zh, required, children) => ({ name, type, zh, required, children });

export const REQUEST_ID = f("requestId", "string", "调用方指定的幂等编号，1–128 个字符，不含空白。重试同一请求时复用原编号和参数。", false);
const taskId = f("taskId", "string", "提交回执中的任务编号。", true);
const taskType = f("taskType", "string", "提交回执中的任务类型，查询时可原样传入。", false);
const lngLat = [
  f("longitude", "number", "GCJ-02 经度，−180 至 180。", true),
  f("latitude", "number", "GCJ-02 纬度，−90 至 90。", true),
];
const lineFields = [
  f("title", "string", "路线名称。", true),
  f("pointInfoList", "object[]", "按行程排序的 1–16 个点位。", true, [
    f("name", "string", "地点名称。", true),
    f("lon", "number", "该点的 GCJ-02 经度。", true),
    f("lat", "number", "该点的 GCJ-02 纬度。", true),
    f("poiId", "string", "使用关键词地点搜索返回的 id，与该点的名称和坐标取自同一条结果。", false),
  ]),
];
export const COMMON_RESPONSE = [
  f("code", "integer", "业务状态码，0 表示成功。"),
  f("message", "string", "成功时为 success，失败时为错误说明。"),
  f("traceId", "string", "请求追踪编号，有值时返回。"),
  f("data", "object", "该接口返回的业务数据，具体内容见「输出参数」。"),
];
const city = f("city", "string", "城市名称或行政区编码，可用于缩小查询范围。", false);
const keywords = f("keywords", "string", "地点关键词，1–100 个字符。", true);
const location = f("location", "string", "中心点 GCJ-02 坐标，按经度、纬度排列，用英文逗号分隔。", true);
const transportMode = f("transportModeCode", "integer", "1 步行距离，2 步行导航，3 自行车，4 电动车，5 驾车距离，6 公交。", false);
const travelTime = f("travelTimeMinutes", "integer", "出行时长，单位为分钟，范围 1–60。", true);
const calcMethod = f("calculateMethod", "integer", "1 射线，2 网格，3 融合。", false);
const profileKeys = f("profileKeys", "string[]", "选择要返回的画像维度，如 sex、age、occupation。", false);
const area = f("area", "object", "选择一种范围表示方式。圆形使用 location 和 radius，其他方式见子字段。", true, [
  { ...location, required: false },
  f("radius", "number", "圆形半径，100–10000 米。圆形模式须同时提供 location。", false),
  f("poiId", "string", "以指定 POI 或 AOI 的围栏作为范围。", false),
  f("polygon", "string", "至少三个经纬度点，点之间用分号分隔。", false),
  f("geojson", "object", "Polygon、MultiPolygon、Feature 或 FeatureCollection 对象，最大 64 KiB。", false),
  transportMode,
  { ...travelTime, required: false },
  calcMethod,
]);
const timeRange = (fmt, note) => [
  f("startTime", "string", `开始时间，格式 ${fmt}。${note}`, true),
  f("endTime", "string", `结束时间，格式 ${fmt}，不得早于开始时间。`, true),
];
const TIME_FMT = "yyyyMMdd / yyyyMMddHH";
const dailyHours = [
  f("dailyStartHour", "integer", "每日起始小时，0–23，与 dailyEndHour 成对传入。", false),
  f("dailyEndHour", "integer", "每日结束小时，0–23，可跨午夜。", false),
];
const locationsAgg = f("locations", "object[]", "1–200 个范围，合并人群后去重。", true, [
  f("label", "string", "结果中回显的范围标签，同一批次的标签不能重复。", false),
  area,
  f("startTime", "string", "可覆盖公共时间窗口，须与 endTime 成对。", false),
  f("endTime", "string", "覆盖窗口的结束时间，与起点保持相同粒度。", false),
  ...dailyHours,
]);

export const INPUTS = {
  geo: [f("address", "string", "结构化地址，1–256 个字符，建议写到门牌号。", true), city],
  regeocode: [
    ...lngLat.map((x) => ({ ...x, required: "conditional" })),
    f("locations", "object[]", "批量模式传 1–10 个坐标，与顶层 longitude、latitude 二选一。", "conditional", lngLat),
    f("withAoi", "boolean", "同时查询所在 AOI 及可用边界，默认 false。", false),
  ],
  text_search: [
    { ...keywords, required: "conditional" },
    city,
    f("page", "integer", "HTTP 单查页码，从 1 开始，只能访问前 200 条。", false),
    f("offset", "integer", "HTTP 单查每页 1–25 条，默认 20。", false),
    f("cityLimit", "boolean", "单查是否限定城市，传 true 时必须指定 city。", false),
    f("queries", "object[]", "批量模式传 1–10 项，与 keywords 及分页参数互斥。每项最多返回 5 个候选。", "conditional", [keywords, city]),
  ],
  direction: [
    f("mode", "string", "出行方式：walking 步行、driving 驾车、transit 公交。", true),
    f("origin", "string", "起点 GCJ-02 坐标，经度,纬度。", true),
    f("destination", "string", "终点 GCJ-02 坐标，经度,纬度。", true),
    f("city", "string", "公交模式必须提供出发城市。", "conditional"),
  ],
  ip_location: [f("ip", "string", "IP 地址字面值，建议使用公网 IPv4。", true)],
  personal_map: [
    f("orgName", "string", "地图或行程标题，1–256 个字符。", true),
    f("lineList", "object[]", "1–20 条路线，完整地图 JSON 最大 64 KiB。", true, lineFields),
    f("sceneType", "integer", "1 点和路线（默认），2 仅点位，3 仅路线。", false),
  ],
  isochrone: [
    location,
    travelTime,
    { ...transportMode, zh: transportMode.zh + "默认 1。" },
    { ...calcMethod, zh: calcMethod.zh + "默认 2。" },
    f("smooth", "boolean", "平滑边界，默认 false。", false),
    f("excludeWater", "boolean", "剔除水域，默认 false。", false),
    f("originName", "string", "起点标签，1–128 个字符，会随结果返回。", false),
  ],
  single_location_profile: [
    area,
    ...timeRange(TIME_FMT, "最近一年内，截止 T−2。日期起点按 00 时、终点按 23 时。"),
    profileKeys,
    f("exact", "boolean", "精确去重，默认 true，最多 744 小时时差。false 时仅支持完整自然日，最多 62 天。", false),
    f("lowConf", "boolean", "包含低置信度维度，默认 false；显式选择相关维度会自动启用。", false),
  ],
  crowd_aggregate_profile: [locationsAgg, ...timeRange(TIME_FMT, "起止粒度须一致，最多 90 个自然日。"), profileKeys],
  get_task_status: [taskId, taskType],
  get_task_result: [taskId, taskType],
};

// ---------- 输出定义 ----------
const id = f("id", "string", "地点标识。");
const name = f("name", "string", "地点或区域名称。");
const locStr = f("location", "string", "GCJ-02 经纬度字符串，格式为经度,纬度。");
const coordinate = f("coordinate", "object", "结构化 GCJ-02 坐标。", undefined, lngLat);
const formatted = f("formattedAddress", "string", "完整地址文本。");
const adcode = f("adcode", "string", "行政区划编码。");
const citycode = f("citycode", "string", "城市编码。");
const region = [
  f("province", "string", "省级行政区名称。"),
  f("city", "string", "城市名称。"),
  f("district", "string", "区县名称。"),
];
const mapStatus = [f("status", "string", "地图服务的状态标识。"), f("infocode", "string", "地图服务的业务状态码。")];
const itemError = f("error", "string", "该项失败时的错误说明。");
const notExecuted = f("notExecuted", "boolean", "标记该项未执行。");
const searchResult = [
  ...mapStatus,
  f("info", "string", "地图服务的状态说明。"),
  f("count", "integer", "匹配的地点数。"),
  f("pois", "object[]", "本页候选地点。", undefined, [
    id, name,
    f("type", "string", "POI 类别名称。"),
    f("typeCode", "string", "POI 分类编码。"),
    f("address", "string", "地点地址。"),
    locStr,
    f("region", "object", "所属省市区。", undefined, region),
  ]),
  f("suggestion", "object", "搜索建议，包含关键词和可能的城市。", undefined, [
    f("keywords", "string[]", "建议关键词。"),
    f("cities", "object[]", "可能匹配的城市。", undefined, [
      name,
      f("cityCode", "string", "城市编码。"),
      f("adCode", "string", "行政区划编码。"),
      f("count", "integer", "该城市的匹配数。"),
    ]),
  ]),
];
const taskBase = [
  taskId,
  f("status", "integer", "0 排队、1 运行、2 完成、3 失败。其他状态结合 phase 和 statusName 判断。"),
  f("statusName", "string", "任务状态名称。"),
  f("phase", "string", "当前执行阶段。"),
  f("errorCode", "string", "失败原因编码，有值时返回。"),
  f("errorMessage", "string", "失败原因说明。"),
  f("retryable", "boolean", "服务端是否将此次失败标记为可重试。"),
];
const ASYNC_DELIVERY = {
  isochrone: { type: "ISOCHRONE_TASK", zh: "等时圈边界 polygon，可用于下一次围栏分析。" },
  single_location_profile: { type: "PROFILE_SQL_TASK", zh: "指定地点的到访规模与所选画像维度。" },
  crowd_aggregate_profile: { type: "CROWD_PROFILE_TASK", zh: "所有地点合并去重后的一份人群画像。" },
};
const out = (fields, data, delivery) => ({ fields, delivery, example: { code: 0, message: "success", data } });
const sampleCoord = { longitude: 116.397, latitude: 39.917 };
const sampleAddr = { formattedAddress: "北京市东城区景山前街4号", province: "北京市", city: "北京市", district: "东城区", adcode: "110101", citycode: "010" };

const SYNC_OUTPUTS = {
  geo: out(
    [
      f("count", "integer", "匹配的地址数量。"),
      f("geocodes", "object[]", "地址匹配结果。", undefined, [
        coordinate, locStr, formatted, adcode, citycode, ...region,
        f("level", "string", "匹配精度，例如门牌号、道路或区县。"),
      ]),
    ],
    { count: 1, geocodes: [{ ...sampleAddr, location: "116.397,39.917", coordinate: sampleCoord, level: "门牌号" }] },
  ),
  regeocode: out(
    [
      f("count", "integer", "返回的点位项数。"),
      f("results", "object[]", "按输入顺序返回的点位结果。", undefined, [
        coordinate, itemError, notExecuted,
        f("address", "object", "主地址查询成功时返回。", undefined, [
          formatted, ...region, adcode, citycode,
          f("country", "string", "国家名称。"),
          f("township", "string", "乡镇或街道。"),
          f("towncode", "string", "乡镇编码。"),
          f("aoiGeometryTruncated", "boolean", "AOI 边界数据是否被截断。"),
          f("aois", "object[]", "请求 AOI 时可用的区域信息。", undefined, [
            id, name, locStr,
            f("area", "string", "区域面积字段。"),
            f("polygonPath", "number[][]", "边界顶点的经纬度对。"),
          ]),
        ]),
      ]),
    ],
    { count: 1, results: [{ coordinate: sampleCoord, address: { ...sampleAddr, country: "中国" } }] },
  ),
  text_search: out(
    [
      f("result", "object", "单查返回的搜索结果。", undefined, searchResult),
      f("count", "integer", "批量模式返回的查询项数。"),
      f("results", "object[]", "批量模式按查询顺序返回各项。", undefined, [
        f("keywords", "string", "该项的关键词。"),
        region[1],
        f("result", "object", "成功项，字段与单查 result 相同。"),
        itemError, notExecuted,
      ]),
    ],
    {
      result: {
        status: "1", info: "OK", infocode: "10000", count: 1,
        pois: [{ id: "B000A8UIN8", name: "故宫博物院", address: "景山前街4号", location: "116.397029,39.917839", region: { province: "北京市", city: "北京市", district: "东城区" } }],
        suggestion: { keywords: [], cities: [] },
      },
    },
  ),
  direction: out(
    [
      ...mapStatus,
      f("route", "object", "路线业务数据，字段随交通方式变化。", undefined, [
        f("origin", "string", "起点经纬度。"),
        f("destination", "string", "终点经纬度。"),
        f("paths", "object[]", "步行或驾车候选路线。", undefined, [
          f("distance", "string", "路线距离，单位米。"),
          f("duration", "string", "预计耗时，单位秒。"),
          f("steps", "object[]", "分段导航数据，可包含 instruction、road、polyline。"),
        ]),
        f("transits", "object[]", "公交方案，可包含费用、耗时与换乘分段。"),
      ]),
    ],
    { status: "1", infocode: "10000", route: { origin: "116.4,39.9", destination: "116.41,39.91", paths: [{ distance: "1600", duration: "1200", steps: [{ instruction: "沿道路向北步行" }] }] } },
  ),
  ip_location: out(
    [
      f("ip", "string", "查询的 IP 地址。"),
      ...region.slice(0, 2),
      adcode,
      f("rectangle", "string", "城市对应矩形范围的坐标串。"),
      f("isp", "string", "网络运营商，可能为空。"),
    ],
    { ip: "202.38.64.1", province: "安徽省", city: "合肥市", adcode: "340100" },
  ),
  personal_map: out(
    [
      f("schemaUrl", "string", "打开个人地图的分享链接。"),
      f("qrCodeUrl", "string", "二维码链接，有值时可使用。"),
      f("lineList", "object[]", "返回的路线和地点。", undefined, lineFields),
    ],
    { schemaUrl: "<schemaUrl>", qrCodeUrl: "<qrCodeUrl>", lineList: sampleLines },
  ),
  get_task_status: out(
    [
      ...taskBase,
      f("type", "string", "任务类型；本接口的响应字段名为 type。"),
      f("percent", "integer", "整体进度百分比。"),
      f("phasePercent", "integer", "当前阶段进度百分比。"),
      f("createTimeStr", "string", "任务创建时间文本。"),
      f("finishTimeStr", "string", "任务结束时间文本。"),
      f("executionTime", "number", "执行耗时，单位秒，可能含小数。"),
    ],
    { taskId: "<taskId>", status: 2, statusName: "已完成", phase: "DONE", type: "ISOCHRONE_TASK", percent: 100, executionTime: 2.5 },
  ),
  get_task_result: out(
    [...taskBase, f("result", "object", "任务的最终产物，字段随 taskType 变化。可能包含业务数据或文件下载引用。")],
    { taskId: "<taskId>", status: 2, statusName: "已完成", result: { count: 10 } },
  ),
};

export function outputOf(code) {
  const d = ASYNC_DELIVERY[code];
  if (d) {
    return out([taskId, { ...taskType, zh: "任务类型，用于后续状态及结果查询。" }], { taskId: "<taskId>", taskType: d.type }, d);
  }
  return SYNC_OUTPUTS[code];
}
