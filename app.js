'use strict';
const S=SortScope,$=id=>document.getElementById(id);
const names={bubble:'Пузырьковая',insertion:'Вставками',custom:'Свой код'};
const theory={bubble:'Сравнения: лучший случай Θ(n) на отсортированном входе; средний и худший Θ(n²). Реализация с досрочным выходом.',insertion:'Сравнения: лучший случай Θ(n) на отсортированном входе; средний и худший Θ(n²). Реализация со сдвигами.'};
const counters={compare:'Сравнения',swap:'Обмены',read:'Чтения',write:'Записи',alloc:'Выделения',free:'Освобождения',live:'Ячеек сейчас',peak:'Пик ячеек'};
let original=[],out=null,state=null,idx=0,mode='bars',playing=false,last=0,credit=0,custom=S.builtins.custom;
let stageNodes=[];
function setAlgorithm(){
 const a=$('algorithm').value;
 $('code').value=a==='custom'?custom:S.builtins[a];
 $('code').readOnly=a!=='custom';
 $('restore').disabled=a!=='custom';
 $('theory').textContent=theory[a] || 'Свой алгоритм: только эмпирические результаты. Теоретический Big O не выводится.';
}
function readInput(){
 const text=$('values').value.trim();
 if(!/^-?\d+(?:(?:\s*[,;]\s*|\s+)-?\d+)*$/.test(text))throw Error('Введите целые числа через пробел, запятую или точку с запятой.');
 return S.input(text.split(/[\s,;]+/).map(Number));
}
function notice(x,error){$('status').textContent=x;$('status').classList.toggle('error',!!error)}
function pause(){playing=false;$('play').textContent='Пуск';credit=0}
function setupStage(){
 $('stage').className=mode==='bars'?'barview':'tileview';
 stageNodes=original.map(()=>{const e=document.createElement('span');e.className=mode==='bars'?'bar':'tile';return e});
 $('stage').replaceChildren(...stageNodes);
}
function format(e){
 if(!e)return 'Начало трассы. Операций ещё нет.';
 const a=e.id?'буфер '+e.id:'вход';
 const f={read:()=>a+'['+e.i+'] → '+e.v,write:()=>a+'['+e.i+'] ← '+e.v,swap:()=>a+': обмен '+e.i+' ↔ '+e.j,
 compare:()=> 'Сравнение: '+e.a+' и '+e.b,alloc:()=>a+': выделено '+e.size+' ячеек',free:()=>a+': освобождён'};
 return f[e.op]();
}
function render(){
 const e=out?.frames[idx-1], a=state?.cells.get(0)||[], max=Math.max(1,...a.map(Math.abs),...original.map(Math.abs));
 stageNodes.forEach((node,i)=>{
  const v=a[i];node.className=(mode==='bars'?'bar':'tile')+(v<0?' neg':'')+(e?.id===0&&(e.i===i||e.op==='swap'&&e.j===i)?' hot':'');
  if(mode==='bars')node.style.height=(9+91*Math.abs(v)/max)+'%';else node.style.height='';
  node.title='['+i+'] = '+v;node.textContent=mode==='tiles'||a.length<=28?v:'';
 });
 $('event').textContent=idx+' / '+(out?.frames.length||0)+' · '+format(e);
 $('seek').value=idx;
 $('seek').disabled=!out;
 $('back').disabled=$('rewind').disabled=!out||idx===0;
 $('play').disabled=$('next').disabled=!out||!out.frames.length;
 const items={...state?.counts,live:state?.live??0,peak:state?.peak??0};
 $('metrics').replaceChildren(...Object.entries(counters).map(([k,label])=>{
  const div=document.createElement('div'),b=document.createElement('b');div.className='metric';b.textContent=items[k]??0;div.append(b,label);return div;
 }));
}
function seek(to){
 if(!out)return;
 to=Math.max(0,Math.min(out.frames.length,to));
 if(to<idx){state=S.playback(original);idx=0}
 while(idx<to)S.apply(state,out.frames[idx++]);render();
}
function build(){
 pause();
 try{
  original=readInput();
  out=S.run(S.parse($('code').value),original);
  state=S.playback(original);idx=0;$('seek').max=out.frames.length;
  notice(out.sorted?'Вход корректен. Трасса готова: итог отсортирован.':'Вход корректен, но код не отсортировал исходные значения по возрастанию.',!out.sorted);
  if(out.remaining)$('status').textContent+=' В конце осталось занято ячеек: '+out.remaining+'.';
 }catch(e){out=null;original=[];state=null;idx=0;$('seek').max=0;notice(e.message,true)}
 setupStage();render();
}
function setMode(m){
 mode=m;for(const choice of ['bars','tiles'])$(choice).setAttribute('aria-pressed',mode===choice);
 setupStage();render();
}
function loop(t){
 const elapsed=Math.min(100,t-last);last=t;
 if(playing&&out){credit+=elapsed*Number($('speed').value)/1000;const k=Math.floor(credit);if(k){credit-=k;seek(idx+k)}if(idx>=out.frames.length)pause()}
 requestAnimationFrame(loop);
}
function growth(){
 const h=$('growth-result'), type=$('profile').value;
 const algs=[$('algorithm').value==='custom'?['custom',$('code').value]:null].filter(Boolean);
 algs.unshift(['bubble',S.builtins.bubble],['insertion',S.builtins.insertion]);
 const table=document.createElement('table');
 const add=(parent,items,tag)=>{const tr=document.createElement('tr');for(const item of items){const td=document.createElement(tag);td.textContent=item;tr.append(td)}parent.append(tr)};
 const head=document.createElement('thead'),body=document.createElement('tbody');
 add(head,['Алгоритм','16','32','64','128'],'th');
 for(const [a,code] of algs){
  const row=[names[a]+(a==='custom'?' · эмпирика':'')];
  let tree;try{tree=S.parse(code)}catch(e){row.push(...Array(4).fill(e.message));add(body,row,'td');continue}
  for(const n of [16,32,64,128]){
   try{const r=S.run(tree,S.generate(n,type),{trace:false});row.push(r.sorted?r.ops.toLocaleString('ru')+' оп. / '+r.peak+' яч.':'Не отсортировал')}
   catch(e){row.push(e.message)}
  }
  add(body,row,'td');
 }
 table.append(head,body);const scroll=document.createElement('div');scroll.className='scroller';scroll.append(table);h.replaceChildren(scroll);
}
function generate(){$('values').value=S.generate(16,$('profile').value).join(', ')}
$('algorithm').onchange=()=>{setAlgorithm();build()};$('code').oninput=()=>{if($('algorithm').value==='custom')custom=$('code').value;notice('Код изменён. Постройте новую трассу.');pause();};
$('values').oninput=()=>{notice('Вход изменён. Постройте новую трассу.');pause()};
$('generate').onclick=()=>{generate();build()};
$('restore').onclick=()=>{custom=S.builtins.custom;setAlgorithm();build()};
$('run').onclick=build;$('growth').onclick=growth;
$('bars').onclick=()=>setMode('bars');$('tiles').onclick=()=>setMode('tiles');
$('play').onclick=()=>{if(playing){pause();return}if(idx===out.frames.length)seek(0);playing=true;last=performance.now();$('play').textContent='Пауза'};
$('seek').oninput=()=>{pause();seek(Number($('seek').value))};
$('rewind').onclick=()=>{pause();seek(0)};
$('back').onclick=()=>{pause();seek(idx-1)};
$('next').onclick=()=>{pause();seek(idx+1)};
generate();setAlgorithm();build();requestAnimationFrame(loop);
