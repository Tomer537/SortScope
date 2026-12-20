'use strict';
const SortScope = (() => {
const LIMIT={source:12000,tokens:3000,depth:70,steps:700000,ops:45000,mem:512,maxN:128};
const builtins={
 bubble:`// Пузырёк с досрочным выходом
for (let end = n - 1; end > 0; end--) {
  let changed = 0;
  for (let j = 0; j < end; j++) {
    if (compare(read(j), read(j+1)) > 0) {
      swap(j, j+1);
      changed = 1;
    }
  }
  if (!changed) break;
}`,
 insertion:`// Сортировка вставками со сдвигами
for (let i = 1; i < n; i++) {
  let value = read(i);
  let j = i - 1;
  while (j >= 0 && compare(read(j), value) > 0) {
    write(j+1, read(j));
    j--;
  }
  write(j+1, value);
}`,
 custom:`// Пример: копируем вход в буфер, сортируем и возвращаем
let b = alloc(n);
for (let i = 0; i < n; i++) write(i, read(i), b);
for (let i = 1; i < n; i++) {
  let j = i;
  while (j > 0 && compare(read(j-1,b), read(j,b)) > 0) {
    swap(j-1, j, b);
    j--;
  }
}
for (let i = 0; i < n; i++) write(i, read(i,b));
free(b);`
};
const api=new Set(['read','write','compare','swap','alloc','free']);
const reserved=new Set([...api,'n','let','if','else','for','while','break']);
function parse(text){
 if(typeof text!=='string'||text.length>LIMIT.source) throw Error('Код длиннее 12 000 символов.');
 const matcher=/\/\/[^\n]*|\/\*[\s\S]*?\*\/|\s+|\d+|[A-Za-z_$][\w$]*|===|!==|<=|>=|\+\+|--|&&|\|\||[(){};,=+*%/!<>-]/gy;
 const tokens=[];
 for(let at=0,line=1;at<text.length;){
  matcher.lastIndex=at;const found=matcher.exec(text);
  if(!found) throw Error('Строка '+line+': недопустимый символ '+JSON.stringify(text[at])+'.');
  const v=found[0];if(!/^\s|^\/[/\*]/.test(v))tokens.push({v,line});line+=(v.match(/\n/g)||[]).length;
  at=matcher.lastIndex;if(tokens.length>LIMIT.tokens)throw Error('Слишком много элементов в коде.');
 }
 tokens.push({v:'<конец>',line:tokens.at(-1)?.line||1});
 let i=0,depth=0,loops=0;
 const t=()=>tokens[i].v, fail=m=>{throw Error('Строка '+tokens[i].line+': '+m);};
 const eat=v=>t()===v&&(i++,true);
 function need(v){if(!eat(v))fail('ожидается «'+v+'», найдено «'+t()+'».');}
 function name(){const v=t();if(!/^[A-Za-z_$]/.test(v)||reserved.has(v))fail('ожидается имя переменной.');i++;return v}
 function bounded(fn){if(++depth>LIMIT.depth)fail('слишком глубокая вложенность.');try{return fn()}finally{depth--}}
 const bp={'||':1,'&&':2,'===':3,'!==':3,'<':4,'>':4,'<=':4,'>=':4,'+':5,'-':5,'*':6,'/':6,'%':6};
 function expr(min=1){return bounded(()=>{
  let a;const v=t();
  if(eat('(')){a=expr();need(')')}
  else if(['!','-','+'].includes(v)){i++;a=['u',v,expr(7)]}
  else if(/^\d+$/.test(v)){i++;const num=Number(v);if(!Number.isSafeInteger(num))fail('целое слишком большое.');a=['num',num]}
  else if(/^[A-Za-z_$]/.test(v)){i++;
   if(eat('(')){if(!api.has(v))fail('неизвестная функция «'+v+'».');const args=[];if(!eat(')')){do{args.push(expr())}while(eat(','));need(')')}a=['call',v,args]}
   else a=['var',v];
  } else fail('ожидается выражение.');
  while((bp[t()]||0)>=min){const op=t();i++;a=['bin',op,a,expr(bp[op]+1)];}
  return a;
 })}
 function small(){
  if(eat('let')){const v=name();need('=');return ['let',v,expr()]}
  if(/^[A-Za-z_$]/.test(t())&&['=','++','--'].includes(tokens[i+1]?.v)){
   const v=name(),op=t();i++;
   return ['set',v,op==='='?expr():['bin',op[0],['var',v],['num',1]]];
  }
  return ['expr',expr()];
 }
 function body(){loops++;try{return statement()}finally{loops--}}
 function statement(){return bounded(()=>{
  if(eat('{')){const arr=[];while(!eat('}'))arr.push(statement());return ['block',arr]}
  if(eat('if')){need('(');const cond=expr();need(')');const yes=statement();return ['if',cond,yes,eat('else')?statement():null]}
  if(eat('while')){need('(');const cond=expr();need(')');return ['while',cond,body()]}
  if(eat('for')){need('(');const a=t()!==';'?small():null;need(';');const b=t()!==';'?expr():['num',1];need(';');const c=t()!==')'?small():null;need(')');return ['for',a,b,c,body()]}
  if(eat('break')){if(!loops)fail('break допустим только в цикле.');need(';');return ['break']}
  const s=small();need(';');return s;
 })}
 const tree=[];while(t()!=='<конец>')tree.push(statement());
 return ['block',tree];
}
function input(values){
 if(!Array.isArray(values)||values.length<2||values.length>128||values.some(v=>!Number.isInteger(v)||v < -9999||v>9999))throw Error('Нужно от 2 до 128 целых, каждое от −9999 до 9999.');
 return values.slice();
}
function run(tree, values, {trace=true}={}){
 const a=input(values), stores=new Map([[0,a]]), frames=[], m={read:0,write:0,compare:0,swap:0,alloc:0,free:0};
 let steps=0,ops=0,mem=0,peak=0,next=1;
 const fail=m=>{throw Error(m)};
 const fuel=()=>{if(++steps>LIMIT.steps)fail('Превышен лимит шагов. Проверьте условие цикла.')};
 function get(id,j){const x=stores.get(id);if(!x)fail('Буфер '+id+' отсутствует или уже освобождён.');if(j!==undefined&&(!Number.isInteger(j)||j<0||j>=x.length))fail('Индекс '+j+' выходит за границы массива длиной '+x.length+'.');return x}
 function call(op,args){
  if(++ops>LIMIT.ops)fail('Превышено 45 000 операций API.');
  const ar={read:[1,2],write:[2,3],compare:[2,2],swap:[2,3],alloc:[1,1],free:[1,1]}[op];
  if(args.length<ar[0]||args.length>ar[1])fail('Неверное количество аргументов '+op+'.');
  const [i,j,argId]=args; let id=argId??0, result=0, e={op};
  switch(op){
  case 'read': id=j??0;result=get(id,i)[i];Object.assign(e,{id,i,v:result});break;
  case 'write':get(id,i)[i]=j;Object.assign(e,{id,i,v:j});break;
  case 'swap':{const x=get(id,i);get(id,j);[x[i],x[j]]=[x[j],x[i]];Object.assign(e,{id,i,j});break;}
  case 'compare': result=Math.sign(i-j);Object.assign(e,{a:i,b:j});break;
  case 'alloc':
   if(!Number.isInteger(i)||i<1||mem+i>LIMIT.mem)fail('Можно выделить от одной до 512 дополнительных ячеек одновременно.');
   result=next++;stores.set(result,new Array(i).fill(0));mem+=i;peak=Math.max(peak,mem);Object.assign(e,{id:result,size:i});break;
  case 'free': if(i===0)fail('Нельзя освобождать входной массив.');mem-=get(i).length;stores.delete(i);e.id=i;break;
  }
  m[op]++;if(trace)frames.push(e);
  return result;
 }
 const safe=v=>{if(!Number.isSafeInteger(v))fail('Число вышло за диапазон безопасных целых или деление на ноль.');return v};
 const scope=[new Map([['n',a.length]])];
 function locate(v){for(let i=scope.length-1;i>=0;i--)if(scope[i].has(v))return scope[i];fail('Переменная «'+v+'» не объявлена.')}
 function val(x){fuel();const [tag,op,l,r]=x;
  if(tag==='num')return op;
  if(tag==='var')return locate(op).get(op);
  if(tag==='call')return call(op,l.map(val));
  if(tag==='u'){const v=val(l);return op==='!'?Number(!v):op==='-'?-v:v}
  const a=val(l);
  if(op==='&&')return a&&val(r);if(op==='||')return a||val(r);
  const b=val(r);
  switch(op){
   case '+':return safe(a+b);case '-':return safe(a-b);case '*':return safe(a*b);case '/':return safe(Math.trunc(a/b));case '%':return safe(a%b);
   case '<':return +(a<b);case '>':return +(a>b);case '<=':return +(a<=b);case '>=':return +(a>=b);
   case '===':return +(a===b);case '!==':return +(a!==b);
  }
  fail('Неизвестный оператор.');
 }
 function nested(fn){scope.push(new Map());try{return fn()}finally{scope.pop()}}
 function exec(x){if(!x)return false;fuel();const [tag,a,b,c,d]=x;
  switch(tag){
   case 'let':{const store=scope.at(-1);if(store.has(a))fail('Переменная «'+a+'» уже объявлена.');store.set(a,val(b));break;}
   case 'set':locate(a).set(a,val(b));break;
   case 'expr':val(a);break;
   case 'block':return nested(()=>{for(const s of a)if(exec(s))return true;return false});
   case 'if':return nested(()=>exec(val(a)?b:c));
   case 'while':while(val(a)){if(nested(()=>exec(b)))break;}break;
   case 'for':nested(()=>{exec(a);while(val(b)){if(nested(()=>exec(d)))break;exec(c)}});break;
   case 'break':return true;
  }
  return false;
 }
 exec(tree);
 const sorted=values.slice().sort((x,y)=>x-y).every((v,i)=>a[i]===v);
 return {result:a,frames,counts:m,peak,remaining:mem,ops,sorted};
}
function generate(n,kind='random'){
 let seed=217;const a=Array.from({length:n},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%151-35});
 if(kind==='ordered')return a.sort((x,y)=>x-y);
 if(kind==='reverse')return a.sort((x,y)=>y-x);
 return a;
}
function playback(values){return {cells:new Map([[0,values.slice()]]),counts:{read:0,write:0,compare:0,swap:0,alloc:0,free:0},live:0,peak:0}}
function apply(state,e){
 const cells=state.cells;
 if(e.op==='write')cells.get(e.id)[e.i]=e.v;
 if(e.op==='swap'){const a=cells.get(e.id);[a[e.i],a[e.j]]=[a[e.j],a[e.i]]}
 if(e.op==='alloc'){cells.set(e.id,new Array(e.size).fill(0));state.live+=e.size;state.peak=Math.max(state.peak,state.live)}
 if(e.op==='free'){state.live-=cells.get(e.id).length;cells.delete(e.id)}
 state.counts[e.op]++;
}
return {parse,run,input,generate,builtins,playback,apply,LIMIT};
})();
if(typeof module!=='undefined')module.exports=SortScope;
