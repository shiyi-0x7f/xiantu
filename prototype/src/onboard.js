/* ===== 商家入驻：可交互模拟（选择产地 → 拍照 → 确认信息 → 自动校验 → 上线） =====
   认领的是冷启动生成的「疑似产地」：认领后点位状态、产季即时更新到游客端与产销对接。
   「新建产地」需要增量计算路线，模拟中止于「待审核」，不改动地图数据。 */
const OB_STEPS=["选择产地","拍 4 张照片","确认信息","自动校验","上线"];
const OB_SHOTS=[
  {id:"door",ic:"🏷️",name:"门头招牌",bg:"linear-gradient(135deg,#7a4b2a,#c08552)",use:"识别主体名称"},
  {id:"field",ic:"🌳",name:"产地实景",bg:"linear-gradient(135deg,#1f6f5c,#6aa84f)",use:"读取拍摄定位"},
  {id:"prod",ic:"📦",name:"产品照片",bg:"linear-gradient(135deg,#6b8e23,#a4c639)",use:"识别品类"},
  {id:"lic",ic:"📄",name:"执照 / 授权",bg:"linear-gradient(135deg,#46505a,#8a96a3)",use:"核验主体与授权"},
];
const OB_MODES=["采摘接待","到店零售","批发","电商代发"];
// 不在地图上的新产地（示例，坐标为安州区黄土镇）
const OB_NEW={name:"示例家庭农场",lon:104.4328,lat:31.5452,town:"黄土",prod:{name:"红心猕猴桃",icon:"🥝",source:"安猕区域公共品牌",brand:"安猕"}};
const ob={step:0,rid:null,k:null,isNew:false,shots:{},months:new Set(),qty:"",modes:new Set(["采摘接待","到店零售"]),auth:true,timers:[]};
let obMap=null,obLayer=null;

const obNode=()=>ob.isNew?OB_NEW:REGIONS[ob.rid].P[ob.k];
const obProd=()=>obNode().prod;
const obBrand=()=>obProd().brand??(/地理标志|名特优新/.test(obProd().source)?obProd().name.replace(/（.*）/,""):null);
const obHash=s=>[...s].reduce((a,c)=>(a*31+c.charCodeAt(0))%9973,7);
const monthsText=ms=>{const a=[...ms].sort((x,y)=>x-y);return a.length?a.map(m=>m+" 月").join("、"):"未填写"};
function obCands(){const out=[];
  for(const r of Object.values(REGIONS))for(const [k,p] of Object.entries(r.P))if(p.status)out.push({rid:r.id,k,p,r});
  return out}
function obClear(){ob.timers.forEach(clearTimeout);ob.timers=[]}
function obReset(keepSel){obClear();Object.assign(ob,{step:0,shots:{},months:new Set(),qty:"",modes:new Set(["采摘接待","到店零售"]),auth:true});
  if(!keepSel){ob.rid=null;ob.k=null;ob.isNew=false}}

/* 从游客端「去认领」进入 */
function obStart(rid,k){obReset();ob.rid=rid;ob.k=k;ob.step=1;ob.direct=true;openTab("onboard");$("#onboard").scrollTop=0}
function obOpen(){
  if(!obMap){
    obMap=L.map("obMap",{zoomControl:false,attributionControl:false,scrollWheelZoom:false});
    L.tileLayer("https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}",{subdomains:"1234",maxZoom:18}).addTo(obMap);
    obLayer=L.layerGroup().addTo(obMap);
  }
  if(!ob.rid&&!ob.isNew){const c=obCands().find(x=>x.p.status==="suspected");if(c){ob.rid=c.rid;ob.k=c.k}}
  setTimeout(()=>{obMap.invalidateSize();obRender()},0);
  // 从游客端「认领」直接进入时用户目标明确，不弹引导
  if(ob.direct)ob.direct=false;else tourOnce("onboard");
}

/* ---------- 渲染 ---------- */
function obRender(){
  $("#obSteps").innerHTML=OB_STEPS.map((s,i)=>`<span class="${i<ob.step?"done":i===ob.step?"cur":""}"><i>${i<ob.step?"✓":i+1}</i>${s}</span>`).join("");
  ({0:obPick,1:obShoot,2:obConfirm,3:obVerify,4:obDone})[ob.step]();
  obDrawMap();
}
function obPhone(title,html){$("#obBar").textContent=title;$("#obBody").innerHTML=html}
function obTip(k,t,html){$("#obTip").className="ob-tip";$("#obTip").innerHTML=`<div class="k">${k}</div><b>${t}</b>${html}`}

function obPick(){
  const cands=obCands(),byR={};cands.forEach(c=>(byR[c.rid]??=[]).push(c));
  let h=`<div class="ob-h">你的产地在地图上吗？</div><p class="ob-sub">系统已自动识别出一批「疑似产地」，找到你的就点它</p><div class="ob-list">`;
  for(const [rid,list] of Object.entries(byR)){h+=`<div class="ob-grp">${REGIONS[rid].title}</div>`;
    h+=list.map(({k,p})=>{const sel=!ob.isNew&&ob.rid===rid&&ob.k===k,claimed=p.status==="claimed";
      return `<button class="ob-item" data-r="${rid}" data-k="${k}" aria-pressed="${sel}" ${claimed?"disabled":""}><span class="ic">${p.prod.icon}</span>
        <span><b>${p.name}</b><small>${p.prod.name.replace(/（.*）/,"")} · ${p.town||"?"}镇</small></span>
        <span class="st ${claimed?"ok":"warn"}">${claimed?"已认领":"待认领"}</span></button>`}).join("")}
  h+=`<button class="ob-item ob-new" data-new="1" aria-pressed="${ob.isNew}"><span class="ic">＋</span><span><b>不在列表里，新建产地</b><small>示例：${OB_NEW.name} · ${OB_NEW.prod.name}</small></span></button></div>
    <div class="ob-act"><button class="pri" id="obNext" ${ob.rid||ob.isNew?"":"disabled"}>${ob.isNew?"新建":"认领"}这个产地 →</button></div>`;
  obPhone("产地入驻 · 认领",h);
  $("#obBody").querySelectorAll(".ob-item:not(:disabled)").forEach(b=>b.onclick=()=>{
    if(b.dataset.new){ob.isNew=true;ob.rid=null;ob.k=null}else{ob.isNew=false;ob.rid=b.dataset.r;ob.k=b.dataset.k}obRender()});
  $("#obNext").onclick=()=>{ob.step=1;obRender()};
  const n=cands.filter(c=>c.p.status==="suspected").length;
  obTip("第 1 步 · 选择产地","先认领，再补充",`<p>冷启动时，平台用千舆搜索 + 公开名录（地理标志、名特优新）自动找出了 <b style="display:inline;font-size:13px">${n}</b> 处疑似产地。商家只要认领，不用从零填地址。</p>
    <ul><li>地图上的黄色闪烁点就是当前选中的产地</li><li>不在列表里也可以新建，需要审核后上线</li></ul>`);
}

function obShoot(){
  const nd=obNode(),done=OB_SHOTS.filter(s=>ob.shots[s.id]).length;
  const result={door:`OCR：${nd.name}`,field:`📍 ${nd.lat.toFixed(4)}, ${nd.lon.toFixed(4)}`,prod:`识别：${nd.prod.name.replace(/（.*）/,"")}`,lic:"执照 ✓"};
  const h=`<div class="ob-h">拍 4 张照片</div><p class="ob-sub">点格子拍照，系统自动识别（${done}/4）</p>
    <div class="photos">${OB_SHOTS.map(s=>ob.shots[s.id]
      ?`<div class="slot done" style="background:${s.bg}"><div class="big">${s.ic}</div><i><em>✓ ${result[s.id]}</em></i><span>${s.name}</span></div>`
      :`<button class="slot" data-s="${s.id}"><span class="big">📷</span><b style="font-size:13px">${s.name}</b><small>${s.use}</small></button>`).join("")}</div>
    <div class="ob-act"><button class="sec" id="obBack">上一步</button>${done<4?`<button class="sec" id="obAll">一键拍摄</button>`:""}<button class="pri" id="obNext" ${done<4?"disabled":""}>下一步 →</button></div>`;
  obPhone(nd.name,h);
  const shoot=(id,then)=>{const el=$(`#obBody .slot[data-s="${id}"]`);if(!el||ob.shots[id]){then?.();return}
    el.classList.add("flash","shooting");el.disabled=true;
    ob.timers.push(setTimeout(()=>{ob.shots[id]=true;obRender();then?.()},900))};
  $("#obBody").querySelectorAll(".slot[data-s]").forEach(b=>b.onclick=()=>shoot(b.dataset.s));
  const all=$("#obAll");if(all)all.onclick=()=>{all.disabled=true;const ids=OB_SHOTS.map(s=>s.id).filter(id=>!ob.shots[id]);
    const run=()=>{const id=ids.shift();if(id)shoot(id,run)};run()};
  $("#obBack").onclick=()=>{ob.step=0;obRender()};
  $("#obNext").onclick=()=>{ob.step=2;obRender()};
  obTip("第 2 步 · 拍照","4 张照片代替填表",`<ul><li><b style="display:inline;font-size:12.5px">门头招牌</b>：OCR 出主体名称</li>
    <li><b style="display:inline;font-size:12.5px">产地实景</b>：读取拍摄定位，作为产地坐标——乡村地址文本编码偏差可达 30 km，所以以照片定位为准</li>
    <li><b style="display:inline;font-size:12.5px">产品照片</b>：识别品类，对照公开名录</li>
    <li><b style="display:inline;font-size:12.5px">执照 / 授权</b>：核验主体，申请使用区域品牌</li></ul>`);
}

function obConfirm(){
  const nd=obNode(),brand=obBrand();
  const h=`<div class="ob-h">确认信息</div><p class="ob-sub">带「自动」的已从照片识别，只需补充产季</p>
    <div class="fld"><span>主体</span><b>${nd.name}<span class="auto">自动</span></b></div>
    <div class="fld"><span>位置</span><b>${nd.town}镇<span class="auto">自动</span></b></div>
    <div class="fld"><span>品类</span><b>${nd.prod.name.replace(/（.*）/,"")}<span class="auto">自动</span></b></div>
    <div style="padding:7px 2px;border-bottom:1px dashed var(--line);font-size:13px"><span style="color:var(--text-2)">产季（可多选）</span>
      <div class="mchips" id="obMonths">${[...Array(12)].map((_,i)=>`<button data-m="${i+1}" aria-pressed="${ob.months.has(i+1)}">${i+1}月</button>`).join("")}</div>
      <div class="ob-hint">公开名录只有产区、没有成熟期——这正是需要你补的</div></div>
    <div class="fld"><span>本季可供</span><input id="obQty" placeholder="如 20 吨" value="${ob.qty}"></div>
    <div class="fld"><span>经营方式</span><span class="modes">${OB_MODES.map(m=>`<button data-m="${m}" aria-pressed="${ob.modes.has(m)}">${m}</button>`).join("")}</span></div>
    ${brand?`<div class="fld"><span>申请使用「${brand}」</span><button class="sw" id="obAuth" role="switch" aria-checked="${ob.auth}" aria-label="申请品牌授权"></button></div>`:""}
    <div class="ob-act"><button class="sec" id="obBack">上一步</button><button class="pri" id="obNext">提交入驻</button></div>`;
  obPhone(nd.name,h);
  $("#obMonths").querySelectorAll("button").forEach(b=>b.onclick=()=>{const m=+b.dataset.m;ob.months.has(m)?ob.months.delete(m):ob.months.add(m);b.setAttribute("aria-pressed",ob.months.has(m))});
  $("#obBody").querySelectorAll(".modes button").forEach(b=>b.onclick=()=>{const m=b.dataset.m;ob.modes.has(m)?ob.modes.delete(m):ob.modes.add(m);b.setAttribute("aria-pressed",ob.modes.has(m))});
  $("#obQty").oninput=e=>ob.qty=e.target.value.trim();
  const sw=$("#obAuth");if(sw)sw.onclick=()=>{ob.auth=!ob.auth;sw.setAttribute("aria-checked",ob.auth)};
  $("#obBack").onclick=()=>{ob.step=1;obRender()};
  $("#obNext").onclick=()=>{if(!ob.months.size){const mc=$("#obMonths");mc.classList.remove("need");void mc.offsetWidth;mc.classList.add("need");
      toast("请至少选择一个产季月份，游客才知道什么时候来");return}
    ob.step=3;obRender()};
  obTip("第 3 步 · 确认信息","商家只补「只有自己知道的」",`<p>位置、品类、主体都由照片和千舆接口自动得到。商家只需要补充产季、可供量和经营方式——这些决定了游客什么时候来、采购企业能买多少。</p>`);
}

function obVerify(){
  obClear();
  const nd=obNode(),brand=obBrand(),r=ob.isNew?REGIONS.anzhou:REGIONS[ob.rid];
  const nRoutes=Object.keys(r.P).length-1,dist=30+obHash(nd.name)%120;
  const rows=[
    ["照片定位 → 逆地理编码","api","千舆 API",`<code>${nd.lon.toFixed(4)},${nd.lat.toFixed(4)}</code> → ${r.title.split(" · ")[0]} ${nd.town}镇`],
    ["周边 POI 去重","api","千舆 API",ob.isNew?"300 m 内无同类点位 → 新建产地":`命中「${nd.name}」，相距 ${dist} m → 合并认领`],
    ["地址校验","warn","实测结论","以照片定位为准；乡村地址文本编码偏差可达 30 km，不采用"],
    ["品类对照公开名录","ok","L2 名录",`${nd.prod.name.replace(/（.*）/,"")} · ${nd.prod.source}`],
    ["主体与品牌授权","warn","示意",brand&&ob.auth?`执照 OCR ✓ · 「${brand}」授权 → 待品牌方确认`:"执照 OCR ✓"],
    ["接入游客路线","api","千舆 API",ob.isNew?`新点位需增量计算 ${nRoutes} 条路线（约 ${nRoutes} 积分）`:`复用冷启动已算好的 ${nRoutes} 条路线，即时生效`],
  ];
  obPhone(nd.name,`<div class="ob-done"><div class="big">⏳</div><b>正在自动校验</b><p>右侧可以看到每一步在做什么</p></div>`);
  $("#obTip").innerHTML=`<h3 style="margin:0 0 10px;font-size:15px;color:var(--ink)">自动校验流水</h3>`+rows.map(([t,cls,tag,d],i)=>
    `<div class="ck-row wait" id="obr${i}"><span class="n">${i+1}</span><div><b>${t}</b><p>${d}</p></div><span class="st ${cls}">${tag}</span></div>`).join("");
  $("#obTip").className="checks";
  rows.forEach((_,i)=>{ob.timers.push(setTimeout(()=>{const e=$(`#obr${i}`);if(e)e.className="ck-row run"},i*650));
    ob.timers.push(setTimeout(()=>{const e=$(`#obr${i}`);if(e){e.className="ck-row ok";e.querySelector(".n").textContent="✓"}},i*650+520))});
  ob.timers.push(setTimeout(()=>{obApply();ob.step=4;obRender()},rows.length*650+500));
}

/* 认领生效：点位状态、产季、描述更新，游客端与产销对接同步可见 */
function obApply(){
  if(ob.isNew)return;
  const p=REGIONS[ob.rid].P[ob.k];
  p.status="claimed";p.months=[...ob.months].sort((a,b)=>a-b);
  p.badges=[["ok","已认领"],["gold",p.prod.source.replace(/（.*）/,"")]];
  p.desc=`${p.prod.icon} ${p.prod.name.replace(/（.*）/,"")} · ${p.town}镇 · ${[...ob.modes].join(" · ")||"产地"}`;
  p.score=Math.max(p.score,8);
  const box=$("#supList");
  box.querySelector(".sup.new")?.classList.remove("new");
  box.insertAdjacentHTML("afterbegin",`<div class="sup new"><span class="ic">${p.prod.icon}</span><div><b>${p.name}</b><p>${p.prod.name.replace(/（.*）/,"")} · ${monthsText(ob.months)} · 刚认领</p></div><div class="qty"><b>${ob.qty||"待填"}</b>本季可供</div></div>`);
  if(REGION.id===ob.rid&&state.plan){drawPois();drawPlan(false);renderItin(true)}
}

function obDone(){
  const nd=obNode(),inSeason=[...ob.months].includes(state.month);
  if(ob.isNew){
    obPhone(nd.name,`<div class="ob-done"><div class="big">📝</div><b>已提交，待审核</b><p>新产地需要补算路线后上线，通常 1 个工作日</p></div>
      <div class="ob-act"><button class="sec" id="obAgain">再演示一次</button></div>`);
  }else{
    obPhone(nd.name,`<div class="ob-done"><div class="big">🎉</div><b>认领成功，已上线</b><p>游客在「${REGIONS[ob.rid].title}」规划行程时就能看到你</p></div>
      <div class="fld"><span>状态</span><b style="color:var(--jade)">已认领</b></div><div class="fld"><span>产季</span><b>${monthsText(ob.months)}</b></div>
      <div class="ob-act"><button class="sec" id="obAgain">再认领一个</button><button class="pri" id="obView">去地图上看</button></div>`);
  }
  obTip("第 5 步 · 上线",ob.isNew?"进入审核队列":"认领前后对比",ob.isNew?`<p>新产地不在冷启动数据里，需要用千舆增量计算到周边点位的路线后才能进入游客行程；审核通过后同样出现在产销对接的供给池。</p>`
    :`<div class="ba"><div><b>认领前</b><span class="badge warn">疑似产地 · 待认领</span><br><small style="color:var(--text-3)">产季待补充 · 不参与撮合</small></div><div class="arrow">➜</div>
      <div><b>认领后</b><span class="badge ok">已认领</span> <span class="badge gold">${nd.prod.source.replace(/（.*）/,"")}</span><br><small style="color:var(--text-3)">产季 ${monthsText(ob.months)} · 进入供给池</small></div></div>
      ${inSeason?"":`<p style="margin-top:8px;font-size:12px">当前出发日期（${state.month} 月）不在你填的产季内，行程默认不排，但地图上可见、可手动加入。</p>`}
      <div class="ob-cta"><button class="btn-dark" id="obView2">🧭 在游客地图查看</button><button class="btn-light" id="obMatch">🤝 去产销对接</button></div>`);
  $("#obAgain").onclick=()=>{obReset();obRender()};
  const view=()=>{const rid=ob.rid,k=ob.k;openTab("visitor");if(REGION.id!==rid)setRegion(rid);
    setTimeout(()=>focusNode(k),REGION.id===rid?300:1100)};
  ["#obView","#obView2"].forEach(s=>{const b=$(s);if(b)b.onclick=view});
  const m=$("#obMatch");if(m)m.onclick=()=>openTab("match");
}

function obDrawMap(){
  if(!obMap)return;obLayer.clearLayers();
  const r=ob.isNew?REGIONS.anzhou:REGIONS[ob.rid||"anzhou"],sel=ob.rid||ob.isNew?obNode():null,pts=[];
  for(const [k,p] of Object.entries(r.P)){if(k==="start")continue;const c=CATS[p.cat];pts.push([p.lat,p.lon]);
    if(!ob.isNew&&k===ob.k)continue;
    L.marker([p.lat,p.lon],{icon:icon(`<div class="mk poi${p.cat==="pick"?"":" dim"}${p.status==="claimed"?" claimed":""}" style="--cc:${c.color}">${p.status==="claimed"?"✓":c.icon}</div>`,"",22),interactive:false}).addTo(obLayer)}
  if(sel){const claimed=sel.status==="claimed";
    L.marker([sel.lat,sel.lon],{icon:icon(`<div class="mk sel${claimed?" claimed":" pulse"}" style="--cc:${claimed?"var(--c-pick)":"var(--gold)"};--dc:var(--jade)">${claimed?"✓":sel.prod.icon}</div>`,"",34),zIndexOffset:1000,interactive:false})
      .bindTooltip(sel.name+(claimed?" · 已认领":ob.isNew?" · 新建":" · 待认领"),{permanent:true,direction:"right",className:"mk-label",offset:[18,0]}).addTo(obLayer);
    obMap.setView([sel.lat,sel.lon],12,{animate:false})}
  else if(pts.length)obMap.fitBounds(pts,{padding:[20,20]});
}
