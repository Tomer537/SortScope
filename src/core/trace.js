'use strict';
const SortTrace=(()=>{
const api=Object.freeze({
 read:[1,2],write:[2,3],compare:[2,2],swap:[2,3],alloc:[1,1],free:[1,1]
});
const fresh=()=>({counts:{read:0,write:0,compare:0,swap:0,alloc:0,free:0},live:0,peak:0});
function record(metrics,e,freed=0){
 metrics.counts[e.op]++;
 if(e.op==='alloc'){metrics.live+=e.size;metrics.peak=Math.max(metrics.peak,metrics.live)}
 if(e.op==='free')metrics.live-=freed;
}
function recorder(a,trace,LIMIT){
 const stores=new Map([[0,a]]), frames=[], metrics=fresh();
 let ops=0,next=1;
 const fail=m=>{throw Error(m)};
 function get(id,j){const x=stores.get(id);if(!x)fail('Буфер '+id+' отсутствует или уже освобождён.');if(j!==undefined&&(!Number.isInteger(j)||j<0||j>=x.length))fail('Индекс '+j+' выходит за границы массива длиной '+x.length+'.');return x}
 function call(op,args){
  if(++ops>LIMIT.ops)fail('Превышено 45 000 операций API.');
  const ar=api[op];
  if(args.length<ar[0]||args.length>ar[1])fail('Неверное количество аргументов '+op+'.');
  const [i,j,argId]=args; let id=argId??0, result=0, e={op}, freed=0;
  switch(op){
  case 'read': id=j??0;result=get(id,i)[i];Object.assign(e,{id,i,v:result});break;
  case 'write':get(id,i)[i]=j;Object.assign(e,{id,i,v:j});break;
  case 'swap':{const x=get(id,i);get(id,j);[x[i],x[j]]=[x[j],x[i]];Object.assign(e,{id,i,j});break;}
  case 'compare': result=Math.sign(i-j);Object.assign(e,{a:i,b:j});break;
  case 'alloc':
   if(!Number.isInteger(i)||i<1||metrics.live+i>LIMIT.mem)fail('Можно выделить от одной до 512 дополнительных ячеек одновременно.');
   result=next++;stores.set(result,new Array(i).fill(0));Object.assign(e,{id:result,size:i});break;
  case 'free': if(i===0)fail('Нельзя освобождать входной массив.');freed=get(i).length;stores.delete(i);e.id=i;break;
  }
  record(metrics,e,freed);if(trace)frames.push(e);
  return result;
 }
 return {array:a,call,result:()=>({result:a,frames,counts:metrics.counts,peak:metrics.peak,remaining:metrics.live,ops})};
}
function playback(values){return {cells:new Map([[0,values.slice()]]),...fresh()}}
function apply(state,e){
 const cells=state.cells;
 let freed=0;
 if(e.op==='write')cells.get(e.id)[e.i]=e.v;
 if(e.op==='swap'){const a=cells.get(e.id);[a[e.i],a[e.j]]=[a[e.j],a[e.i]]}
 if(e.op==='alloc')cells.set(e.id,new Array(e.size).fill(0));
 if(e.op==='free'){freed=cells.get(e.id).length;cells.delete(e.id)}
 record(state,e,freed);
}
return {api,recorder,playback,apply};
})();
if(typeof module!=='undefined')module.exports=SortTrace;
