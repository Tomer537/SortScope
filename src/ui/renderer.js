'use strict';
const SortRenderer=($=>{
const keyCounters={compare:'Сравнения',swap:'Обмены',write:'Записи',peak:'Пик ячеек'};
const moreCounters={read:'Чтения',alloc:'Выделения',free:'Освобождения',live:'Ячеек сейчас'};
const stage=$('stage');
let stageNodes=[];
const ranges={};
for(const [id,names] of [['metrics',keyCounters],['more-metrics',moreCounters]]){
 const slots=Object.entries(names).map(([key,title])=>{
  const div=document.createElement('div'),count=document.createElement('b');
  div.className='metric';count.textContent='0';div.append(count,title);ranges[key]=count;return div;
 });
 $(id).replaceChildren(...slots);
}
function setupStage(original,mode){
 stage.className=mode==='bars'?'barview':'tileview';
 document.querySelector('.zero-guide').hidden=mode!=='bars';
 stageNodes=original.map(()=>{
  const node=document.createElement('span'), fill=document.createElement('span'), label=document.createElement('span');
  node.className=mode==='bars'?'bar':'tile';
  fill.className='bar-fill';label.className='bar-label';
  if(mode==='bars')node.append(fill,label);
  return {node,fill,label};
 });
 stage.replaceChildren(...stageNodes.map(x=>x.node));
}
function format(e){
 if(!e)return 'Начало трассы. Операций ещё нет.';
 const a=e.id?'буфер '+e.id:'вход';
 const f={read:()=>a+'['+e.i+'] → '+e.v,write:()=>a+'['+e.i+'] ← '+e.v,swap:()=>a+': обмен '+e.i+' ↔ '+e.j,
 compare:()=> 'Сравнение: '+e.a+' и '+e.b,alloc:()=>a+': выделено '+e.size+' ячеек',free:()=>a+': освобождён'};
 return f[e.op]();
}
function render({out,state,idx,original,mode,dirtyInput}){
 const e=out?.frames[idx-1], a=state?.cells.get(0)||[];
 const lo=Math.min(0,...a,...original),hi=Math.max(0,...a,...original);
 const pad=Math.max(1,(hi-lo)*.12), bottom=lo-pad, span=hi-lo+2*pad;
 const pct=value=>(value-bottom)/span*100;
 stage.style.setProperty('--zero',pct(0)+'%');
 stageNodes.forEach(({node,fill,label},i)=>{
  const v=a[i],hot=e?.id===0&&(e.i===i||e.op==='swap'&&e.j===i);
  node.className=(mode==='bars'?'bar':'tile')+(v<0?' neg':'')+(hot?' hot':'');
  if(mode==='bars'){
   fill.style.height=(Math.abs(v)/span*100)+'%';
   fill.style.bottom=pct(Math.min(0,v))+'%';
   label.style.bottom=pct(v)+'%';
   label.textContent=a.length<=22?v:'';
  } else node.textContent=v;
  node.title='['+i+'] = '+v;
 });
 $('event').textContent=idx+' / '+(out?.frames.length||0)+' · '+format(e);
 $('seek').value=idx;
 $('seek').disabled=!out;
 $('back').disabled=$('rewind').disabled=!out||idx===0;
 $('play').disabled=!dirtyInput&&(!out||!out.frames.length);
 $('next').disabled=!out||idx>=out.frames.length;
 const items={...state?.counts,live:state?.live??0,peak:state?.peak??0};
 for(const [key,element] of Object.entries(ranges))element.textContent=items[key]??0;
}
return {setupStage,render};
})(id=>document.getElementById(id));
