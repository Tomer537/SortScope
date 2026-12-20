'use strict';
const SortApp={start(){
const S=SortScope,$=id=>document.getElementById(id);
const names={bubble:'Пузырьковая',insertion:'Вставками',custom:'Свой код'};
let original=[],out=null,state=null,idx=0,mode='bars',playing=false,last=0,credit=0;
let active='bubble', dirtyInput=false, tab='visual';
const tabs=['visual','custom','growth'];
const samples={js:S.builtins.custom,python:SortPython.sample,cpp:SortCpp.sample};
const getStorage=()=>{try{return window.localStorage}catch{return null}};
const draft=SortDrafts.create(getStorage(),samples,S.LIMIT.source);
const languageNames={js:'JavaScript',python:'Python',cpp:'C++'};
const runners={js:S,python:SortPython,cpp:SortCpp};
let language='js',appliedCustom=null;
const selectedRunner=()=>runners[language];
function showSource(){
 const snippet=SortSources[active];
 $('algorithm-source').hidden=tab!=='visual'||!snippet;
 if(!snippet)return;
 const lang=$('source-language').value;
 const description=lang==='js'?'Код, который выполняет плеер.':'Та же последовательность операций в синтаксисе '+languageNames[lang]+'.';
 $('source-caption').textContent=names[active]+'. '+description;
 $('source-code').textContent=snippet[lang];
}
function setTab(which,focus=false){
 tab=which;
 for(const id of tabs){
  $('tab-'+id).setAttribute('aria-selected',id===which);
  $('tab-'+id).tabIndex=id===which?0:-1;
  $('panel-'+id).hidden=id!==which;
 }
 $('player').hidden=which==='growth';
 showSource();
 if(which==='growth')pause();
 $('workspace').dataset.tab=which;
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
function inputNotice(x,error=false){
 $('input-status').textContent=x;$('input-status').classList.toggle('error',error);
 $('values').setAttribute('aria-invalid',String(error));
}
function saveDraft(){
 const saved=draft.save(language,$('code').value);
 $('draft-status').textContent=saved?'Черновик сохранён в этом браузере.':'Черновик сохранён до закрытия страницы.';
 return saved;
}
function applyInput(){
 const ok=build(active,true,true);
 if(ok)inputNotice('Массив применён. Нажми «Пуск».');
 return ok;
}
function editorNotice(x,error){$('editor-status').textContent=x;$('editor-status').classList.toggle('error',!!error)}
function pause(){playing=false;$('play').textContent=idx&&idx===out?.frames.length?'Повторить':'Пуск';credit=0}
function setupStage(){SortRenderer.setupStage(original,mode)}
function render(){SortRenderer.render({out,state,idx,original,mode,dirtyInput})}
function seek(to){
 if(!out)return;
 to=Math.max(0,Math.min(out.frames.length,to));
 if(to<idx){state=S.playback(original);idx=0}
 while(idx<to)S.apply(state,out.frames[idx++]);
 if(!playing)$('play').textContent=idx===out.frames.length?'Повторить':'Пуск';
 render();
}
function build(which,quiet=false,reuse=false){
 pause();
 try{
  let fresh;
  try{fresh=readInput();if($('values').getAttribute('aria-invalid')==='true')inputNotice('Вход проверен.');}
  catch(e){inputNotice(e.message,true);throw e;}
  const custom=which==='custom'?(reuse&&appliedCustom?appliedCustom:{language,source:$('code').value}):null;
  const runner=custom?runners[custom.language]:S;
  const result=runner.run(runner.parse(custom?custom.source:S.builtins[which]),fresh);
  if(custom)appliedCustom=custom;
  original=fresh;out=result;active=which;dirtyInput=false;
  $('algorithm').value=which;
  $('active-algorithm').textContent=names[which]+(which==='custom'?' · '+languageNames[custom.language]:'');
  state=S.playback(original);idx=0;$('seek').max=out.frames.length;$('play').textContent='Пуск';
  notice(out.sorted?(quiet?'Готово к запуску.':'Трасса готова: итог отсортирован.'):'Код не отсортировал исходные значения по возрастанию.',!out.sorted);
  if(out.remaining)$('status').textContent+=' В конце осталось занято ячеек: '+out.remaining+'.';
  if(custom&&!reuse)editorNotice('Трасса в плеере ниже. Нажми «Пуск».',false);
  setupStage();render();showSource();
  return true;
 }catch(e){
  if(which==='custom'&&!reuse)editorNotice(e.message,true);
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
 if(playing&&out){credit+=elapsed*Number($('speed').value)/1000;const k=Math.floor(credit);if(k){credit-=k;seek(idx+k)}if(idx>=out.frames.length){pause();$('play').textContent='Повторить'}}
 requestAnimationFrame(loop);
}
function growth(){
 const h=$('growth-result'), type=$('growth-profile').value;
 const algs=$('growth-custom').checked?[['custom',$('code').value,selectedRunner()]]:[];
 algs.unshift(['bubble',S.builtins.bubble],['insertion',S.builtins.insertion]);
 const table=document.createElement('table');
 const add=(parent,items,tag)=>{const tr=document.createElement('tr');for(const item of items){const td=document.createElement(tag);td.textContent=item;tr.append(td)}parent.append(tr)};
 const head=document.createElement('thead'),body=document.createElement('tbody');
 add(head,['Алгоритм','16','32','64','128'],'th');
 for(const [a,code,runner=S] of algs){
  const row=[names[a]+(a==='custom'?' · '+languageNames[language]+' · эмпирика':'')];
  let tree;try{tree=runner.parse(code)}catch(e){row.push(...Array(4).fill(e.message));add(body,row,'td');continue}
  for(const n of [16,32,64,128]){
   try{const r=runner.run(tree,S.generate(n,type),{trace:false});row.push(r.sorted?r.ops.toLocaleString('ru')+' оп. / '+r.peak+' яч.':'Не отсортировал')}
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
$('code-language').onchange=()=>{
 saveDraft();
 language=$('code-language').value;
 $('code').value=draft.get(language);
 $('draft-status').textContent='Черновик хранится в этом браузере, если доступно локальное хранилище.';
 for(const id of Object.keys(runners))$('help-'+id).hidden=language!==id;
 pause();editorNotice('Выбран '+languageNames[language]+'. Построй новую трассу.');
};
$('code').oninput=()=>{saveDraft();editorNotice('Код изменён. Построй новую трассу.');pause()};
$('values').oninput=()=>{dirtyInput=true;inputNotice('Нажми «Применить массив» или «Пуск».');notice('Вход изменён, шаги ещё не пересчитаны.');pause();render()};
$('apply-input').onclick=applyInput;
$('generate').onclick=()=>{generate();applyInput()};
$('restore').onclick=()=>{$('code').value=samples[language];saveDraft();editorNotice('Пример восстановлен. Построй трассу.');pause()};
$('run').onclick=()=>build('custom');$('growth').onclick=growth;
$('profile').onchange=()=>{$('growth-profile').value=$('profile').value};
$('bars').onclick=()=>setMode('bars');$('tiles').onclick=()=>setMode('tiles');
$('play').onclick=()=>{
 if(playing){pause();return}
 if(dirtyInput&&!build(active,true,true))return;
 if(!out?.frames.length)return;
 if(idx===out.frames.length)seek(0);
 playing=true;last=performance.now();$('play').textContent='Пауза';
};
$('seek').oninput=()=>{pause();seek(Number($('seek').value))};
$('rewind').onclick=()=>{pause();seek(0)};
$('back').onclick=()=>{pause();seek(idx-1)};
$('next').onclick=()=>{pause();seek(idx+1)};
$('source-language').onchange=showSource;
$('algorithm-source').open=matchMedia('(min-width: 930px)').matches;
$('code').value=draft.get(language);generate();build('bubble',true);requestAnimationFrame(loop);
}};
