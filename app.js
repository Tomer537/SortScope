'use strict';
const S=SortScope,$=id=>document.getElementById(id);
const names={bubble:'Пузырьковая',insertion:'Вставками',custom:'Свой код'};
const keyCounters={compare:'Сравнения',swap:'Обмены',write:'Записи',peak:'Пик ячеек'};
const moreCounters={read:'Чтения',alloc:'Выделения',free:'Освобождения',live:'Ячеек сейчас'};
let original=[],out=null,state=null,idx=0,mode='bars',playing=false,last=0,credit=0;
let active='bubble', dirtyInput=false, stageNodes=[], tab='visual';
const tabs=['visual','custom','growth'];
function setTab(which,focus=false){
 tab=which;
 for(const id of tabs){
  $('tab-'+id).setAttribute('aria-selected',id===which);
  $('tab-'+id).tabIndex=id===which?0:-1;
  $('panel-'+id).hidden=id!==which;
 }
 $('player').hidden=which==='growth';
 if(which==='growth')pause();
 if(focus)$('tab-'+which).focus();
}
for(const [i,id] of tabs.entries()){
 const b=$('tab-'+id);
 b.onclick=()=>setTab(id);
 b.onkeydown=e=>{
  const delta={ArrowLeft:-1,ArrowRight:1}[e.key];
  let next=delta===undefined?undefined:(i+delta+tabs.length)%tabs.length;
  if(e.key==='Home')next=0;if(e.key==='End')next=tabs.length-1;
  if(next!==undefined){e.preventDefault();setTab(tabs[next],true)}
 };
}
function readInput(){
 const text=$('values').value.trim();
 if(!/^-?\d+(?:(?:\s*[,;]\s*|\s+)-?\d+)*$/.test(text))throw Error('Введите целые числа через пробел, запятую или точку с запятой.');
 return S.input(text.split(/[\s,;]+/).map(Number));
}
function notice(x,error){$('status').textContent=x;$('status').classList.toggle('error',!!error)}
function editorNotice(x,error){$('editor-status').textContent=x;$('editor-status').classList.toggle('error',!!error)}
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
 $('play').disabled=!dirtyInput&&(!out||!out.frames.length);
 $('next').disabled=!out||!out.frames.length;
 const items={...state?.counts,live:state?.live??0,peak:state?.peak??0};
 function showCounters(id,counters){$(id).replaceChildren(...Object.entries(counters).map(([k,label])=>{
  const div=document.createElement('div'),b=document.createElement('b');div.className='metric';b.textContent=items[k]??0;div.append(b,label);return div;
 }))}
 showCounters('metrics',keyCounters);
 showCounters('more-metrics',moreCounters);
}
function seek(to){
 if(!out)return;
 to=Math.max(0,Math.min(out.frames.length,to));
 if(to<idx){state=S.playback(original);idx=0}
 while(idx<to)S.apply(state,out.frames[idx++]);render();
}
function build(which,quiet=false){
 pause();
 try{
  const fresh=readInput();
  const result=S.run(S.parse(which==='custom'?$('code').value:S.builtins[which]),fresh);
  original=fresh;out=result;active=which;dirtyInput=false;
  $('algorithm').value=which;
  $('active-algorithm').textContent=names[which];
  state=S.playback(original);idx=0;$('seek').max=out.frames.length;
  notice(out.sorted?(quiet?'Готово к запуску.':'Трасса готова: итог отсортирован.'):'Код не отсортировал исходные значения по возрастанию.',!out.sorted);
  if(out.remaining)$('status').textContent+=' В конце осталось занято ячеек: '+out.remaining+'.';
  if(which==='custom')editorNotice('Трасса в плеере ниже. Нажми «Пуск».',false);
  setupStage();render();
  return true;
 }catch(e){
  if(which==='custom')editorNotice(e.message,true);
  else notice(e.message,true);
  render();return false;
 }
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
 const h=$('growth-result'), type=$('growth-profile').value;
 const algs=$('growth-custom').checked?[['custom',$('code').value]]:[];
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
$('algorithm').onchange=()=>{
 const selected=$('algorithm').value;
 if(!build(selected,true))$('algorithm').value=active;
};
$('code').oninput=()=>{editorNotice('Код изменён. Построй новую трассу.');pause()};
$('values').oninput=()=>{dirtyInput=true;notice('Вход изменён. Нажми «Пуск», чтобы применить.');pause();render()};
$('generate').onclick=()=>{generate();build(active,true)};
$('restore').onclick=()=>{$('code').value=S.builtins.custom;editorNotice('Пример восстановлен. Построй трассу.');pause()};
$('run').onclick=()=>build('custom');$('growth').onclick=growth;
$('profile').onchange=()=>{$('growth-profile').value=$('profile').value};
$('bars').onclick=()=>setMode('bars');$('tiles').onclick=()=>setMode('tiles');
$('play').onclick=()=>{
 if(playing){pause();return}
 if(dirtyInput&&!build(active,true)){if(active==='custom')notice('Не удалось перестроить трассу. Проверь входные данные и код.',$('editor-status').classList.contains('error'));return;}
 if(!out?.frames.length)return;
 if(idx===out.frames.length)seek(0);
 playing=true;last=performance.now();$('play').textContent='Пауза';
};
$('seek').oninput=()=>{pause();seek(Number($('seek').value))};
$('rewind').onclick=()=>{pause();seek(0)};
$('back').onclick=()=>{pause();seek(idx-1)};
$('next').onclick=()=>{pause();seek(idx+1)};
$('bubble-source').value=S.builtins.bubble;$('insertion-source').value=S.builtins.insertion;
$('code').value=S.builtins.custom;generate();build('bubble',true);requestAnimationFrame(loop);
