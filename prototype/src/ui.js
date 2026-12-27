/* ===== 提示条：操作反馈，可撤销 ===== */
const toastEl=document.createElement("div");toastEl.className="toast";toastEl.setAttribute("role","status");document.body.appendChild(toastEl);
let toastTimer=0;
function toast(msg,{undo,ms=5000}={}){
  clearTimeout(toastTimer);
  toastEl.innerHTML=`<span>${msg}</span>${undo?'<button class="u">撤销</button>':""}<button class="x" aria-label="关闭">✕</button>`;
  toastEl.classList.add("on");
  const close=()=>toastEl.classList.remove("on");
  toastEl.querySelector(".x").onclick=close;
  if(undo)toastEl.querySelector(".u").onclick=()=>{close();undo()};
  toastTimer=setTimeout(close,ms);
}

/* ===== 行程编辑：先存快照，改完给出可撤销提示 ===== */
function snapPlan(){return state.plan.map(d=>({stops:d.stops.map(s=>s.k),end:d.end.k}))}
function editPlan(label,fn){
  const snap=snapPlan(),wasEdited=state.edited;
  if(fn()===false)return;
  applyEdit();
  toast(label,{undo:()=>{state.plan.forEach((d,i)=>{d.stops=snap[i].stops.map(k=>({k}));d.end.k=snap[i].end});
    applyEdit();state.edited=wasEdited;renderItin(true)}});
}

/* ===== 地图与行程联动：点地图上的站点，行程里对应卡片滚到可见并闪一下 ===== */
const TOUCH=matchMedia("(hover:none)");
function revealCard(k){const el=document.querySelector(`#itinBody .stop[data-k="${k}"]`);if(!el||!$("#itin").classList.contains("open"))return;
  el.scrollIntoView({block:"center",behavior:"smooth"});el.classList.add("hl");setTimeout(()=>el.classList.remove("hl"),1400)}
/* Esc：关弹窗、关地图气泡、结束引导 */
addEventListener("keydown",e=>{if(e.key!=="Escape")return;
  document.querySelectorAll(".modal.open").forEach(m=>m.classList.remove("open"));map.closePopup();endTour()});

/* ===== 引导：高亮目标元素 + 说明气泡，可前后翻页、随时跳过 ===== */
const isMobile=()=>innerWidth<=760;
function showItin(){if(!$("#itin").classList.contains("open"))runPlan()}
const TOURS={
  visitor:[
    {el:"#regionSw",t:"先选区域",d:"「安州·北川」是人工补齐的样板；「江油」是千舆 API 40 秒自动生成的，产地等商家认领。"},
    {el:"#dates",t:"选出发日期",d:"下方「赶集日历」标出沿线乡镇哪天赶集，帮你避开冷清的日子。"},
    {el:"#chips",t:"选想怎么玩",d:"任何条件一改，右侧行程立刻重排。"},
    {el:"#itinBody",t:"随手改行程",d:"拖动卡片换顺序，✕ 删除，「＋ 添加途经点」按绕路时间推荐；点地图上的点也能加入。改错了随时撤销。",before:showItin},
    {el:"#roleTabs",t:"文旅部门 / 商家看这里",d:"客群洞察、产地入驻、产销对接。商家拍 4 张照片就能认领自己的产地。"},
  ],
  visitorMobile:[
    {el:"#mCond",t:"条件直接改",d:"区域、日期、天数节奏、玩法，点一下行程就重排。"},
    {el:"#itinBody",t:"随手调整",d:"每站右侧 ↑ ↓ 换顺序、✕ 删除，改错了能撤销；点卡片在地图上定位。"},
    {el:"#roleTabs",t:"文旅部门 / 商家看这里",d:"客群洞察、产地入驻、产销对接。"},
  ],
  producer:[
    {el:"#bizTabs",t:"三个视角",d:"客群洞察看「谁来了」，产地入驻让商家「上地图」，产销对接帮产地「卖出去」。"},
    {el:"#siteSeg",t:"切换分析对象",d:"品牌产地群合并去重，或单个产地对比旺季 / 淡季。数据来自千舆客群画像。"},
  ],
  onboard:[
    {el:"#bizTabs",t:"三个视角",d:"客群洞察看「谁来了」，产地入驻让商家「上地图」，产销对接帮产地「卖出去」。"},
    {el:"#obSteps",t:"跟着 5 步走一遍",d:"选择产地 → 拍照 → 确认 → 自动校验 → 上线。每一步右侧都有说明。"},
    {el:".phone",t:"在手机里操作",d:"这里模拟商家端。从列表里选一个「待认领」产地开始。"},
  ],
  match:[
    {el:"#bizTabs",t:"三个视角",d:"客群洞察看「谁来了」，产地入驻让商家「上地图」，产销对接帮产地「卖出去」。"},
    {el:"#supList",t:"产地供给",d:"已认领、已认证的产地进入供给池；刚在「产地入驻」认领的产地也会出现在这里。"},
    {el:"#demList",t:"采购需求",d:"按品类、产季、运距、客群自动打分，点「发起对接」模拟发出意向。"},
  ],
};
let tourEl=null;
function tour(name){
  const steps=TOURS[name==="visitor"&&isMobile()?"visitorMobile":name];if(!steps)return;endTour();
  tourEl=document.createElement("div");tourEl.className="tour";
  tourEl.innerHTML='<div class="tour-hole"></div><div class="tour-pop" role="dialog" aria-live="polite"></div>';
  document.body.appendChild(tourEl);
  let i=0;
  const show=()=>{const s=steps[i];s.before?.();
    setTimeout(()=>{const el=document.querySelector(s.el);if(!el){next();return}
      el.scrollIntoView({block:"nearest"});
      const r=el.getBoundingClientRect(),pad=6,hole=tourEl.querySelector(".tour-hole"),pop=tourEl.querySelector(".tour-pop");
      Object.assign(hole.style,{left:r.left-pad+"px",top:r.top-pad+"px",width:r.width+pad*2+"px",height:r.height+pad*2+"px"});
      pop.innerHTML=`<div class="k">${i+1} / ${steps.length}</div><b>${s.t}</b><p>${s.d}</p>
        <div class="ft"><span class="dots">${steps.map((_,j)=>`<i class="${j===i?"on":""}"></i>`).join("")}</span>
        <button class="skip">跳过</button>${i?'<button class="prev">上一步</button>':""}<button class="next">${i===steps.length-1?"开始体验":"下一步"}</button></div>`;
      // 气泡放在目标下方，放不下放上方，再不行放右侧；水平方向夹在视口内
      const pw=Math.min(300,innerWidth-24),ph=pop.offsetHeight;let top,left;
      if(r.bottom+pad+12+ph<innerHeight){top=r.bottom+pad+12;left=r.left}
      else if(r.top-pad-12-ph>0){top=r.top-pad-12-ph;left=r.left}
      else{top=Math.max(12,Math.min(r.top,innerHeight-ph-12));left=r.right+pad+12}
      left=Math.max(12,Math.min(left,innerWidth-pw-12));
      Object.assign(pop.style,{top:top+"px",left:left+"px"});
      pop.querySelector(".skip").onclick=endTour;pop.querySelector(".next").onclick=next;
      const pv=pop.querySelector(".prev");if(pv)pv.onclick=()=>{i--;show()};
      pop.querySelector(".next").focus();
    },s.before?380:0)};
  const next=()=>{if(++i>=steps.length)endTour();else show()};
  tourEl.onkeydown=e=>{if(e.key==="Escape")endTour()};
  show();
  try{localStorage.setItem("xiantu.tour."+name,"1")}catch(err){/* 隐私模式下无法记录，下次仍会提示 */}
}
function endTour(){if(tourEl){tourEl.remove();tourEl=null}}
function tourOnce(name){let seen=false;try{seen=!!localStorage.getItem("xiantu.tour."+name)}catch(err){seen=false}
  if(!seen)setTimeout(()=>tour(name),700)}
addEventListener("resize",()=>{if(tourEl)endTour()});
