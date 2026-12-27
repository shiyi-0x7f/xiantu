/* ===== 移动端：上图下表固定分屏。条件控件平铺在行程上方，整页正常滚动，不用拖拽 ===== */
const M_CONDS=["#regionSw","#dates","#mcal","#daysSeg","#paceSeg","#chips"];
const M_HOMES=M_CONDS.map(sel=>{const el=$(sel);return [el,el.parentNode,el.nextSibling]});
$("#itin").insertAdjacentHTML("afterbegin",'<div class="mcond" id="mCond"></div>');
let mPlaced=false;

/* 手机上把规划面板里的条件控件搬到行程上方；回到宽屏时放回原处（控件本身与事件不变） */
function placeConds(mobile){
  if(mobile===mPlaced)return;mPlaced=mobile;
  if(mobile)M_CONDS.forEach(sel=>$("#mCond").appendChild($(sel)));
  else [...M_HOMES].reverse().forEach(([el,par,next])=>par.insertBefore(el,next));
}

/* 触屏上没有拖放：用 ↑ ↓ 调整顺序，到当天首尾时跨到相邻一天 */
function moveBy(k,dir){
  const pl=state.plan,di=pl.findIndex(d=>d.stops.some(s=>s.k===k)),i=pl[di].stops.findIndex(s=>s.k===k),n=pl[di].stops.length;
  if(dir<0){if(i>0)moveStop(k,di,i-1);else if(di>0)moveStop(k,di-1,pl[di-1].stops.length);else toast("已经是第一站")}
  else{if(i<n-1)moveStop(k,di,i+2);else if(di<pl.length-1)moveStop(k,di+1,0);else toast("已经是最后一站")}
}

function syncMobile(){placeConds(isMobile());map.invalidateSize()}
addEventListener("resize",syncMobile);
syncMobile();
