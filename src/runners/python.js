'use strict';
// An interpreter for SortScope's integer-only Python subset; never executes host code.
const SortPython=((data,trace)=>{
const {input,LIMIT}=data;
const api=new Set(Object.keys(trace.api));
const reserved=new Set(('False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield range n').split(' ').concat([...api]));
const ident=/^[A-Za-z_]\w*$/;
const error=(line,msg)=>{throw Error('Строка '+line+': '+msg)};
const prec={or:1,and:2,'==':3,'!=':3,'<':3,'<=':3,'>':3,'>=':3,'+':4,'-':4,'*':5,'//':5,'%':5};
const slot=name=>ident.test(name)&&!reserved.has(name);
const sample=`# Сортировка вставками: элементы сдвигаются вправо
for i in range(1, n):
    value = read(i)
    j = i - 1
    while j >= 0 and compare(read(j), value) > 0:
        write(j + 1, read(j))
        j -= 1
    write(j + 1, value)`;
function parse(source){
 if(typeof source!=='string'||source.length>LIMIT.source)throw Error('Код длиннее 12 000 символов.');
 let total=0,i=0;
 const lines=[];
 for(const [index,raw] of source.split(/\r?\n/).entries()){
  const line=index+1,s=raw.split('#')[0].trimEnd();
  if(!s.trim())continue;
  const indent=s.match(/^ */)[0].length;
  const matcher=/[ ]+|[A-Za-z_]\w*|\d+|\/\/|==|!=|<=|>=|\+=|-=|[(),:=+*%<>-]/gy,t=[];
  for(let col=indent;col<s.length;){
   matcher.lastIndex=col;const m=matcher.exec(s);
   if(!m)error(line,'неподдерживаемый символ '+JSON.stringify(s[col])+'.');
   col=matcher.lastIndex;
   if(m[0][0]!==' '){t.push(m[0]);if(++total>LIMIT.tokens)error(line,'слишком много элементов в коде.');}
  }
  lines.push({line,indent,t});
 }
 function statement(item,level,loops){
  const {line,t}=item,fail=m=>error(line,m);
  let p=0,depth=0;
  const peek=()=>t[p],eat=x=>peek()===x&&(p++,true);
  const need=x=>{if(!eat(x))fail('ожидается «'+x+'».')};
  const end=()=>{if(p!==t.length)fail('лишний или неподдерживаемый элемент «'+peek()+'».')};
  function expr(min=1){
   if(++depth>LIMIT.depth)fail('слишком глубокое выражение.');
   let a,v=peek();
   if(eat('(')){a=expr();need(')')}
   else if(v==='not'&&min<=3){p++;a=['not',expr(3)]}
   else if(v==='+'||v==='-'){p++;a=['unary',v,expr(6)]}
   else if(/^\d+$/.test(v??'')){p++;if(!/^(?:0|[1-9]\d*)$/.test(v)||!Number.isSafeInteger(Number(v)))fail('ожидается безопасное целое без ведущих нулей.');a=['num',Number(v)]}
   else if(v==='True'||v==='False'){p++;a=['num',v==='True'?1:0]}
   else if(ident.test(v??'')){
    p++;
    if(eat('(')){if(!api.has(v))fail('функция «'+v+'» не поддерживается.');a=['call',v,args()]}
    else {if(v!=='n'&&!slot(v))fail('«'+v+'» не поддерживается в выражении.');a=['var',v]}
   }else fail('ожидается выражение.');
   let chain;
   while((prec[peek()]||0)>=min){
    const op=peek(),k=prec[op];p++;
    const b=expr(k+1);
    if(k===3){if(!chain){chain=['chain',a,[]];a=chain}chain[2].push([op,b]);}
    else {a=['bin',op,a,b];chain=null;}
   }
   depth--;return a;
  }
  function args(){
   const a=[];
   if(!eat(')')){do{if(peek()===')')break;a.push(expr())}while(eat(','));need(')')}
   return a;
  }
  function child(nesting){
   need(':');end();const next=lines[i];
   if(!next||next.indent<=item.indent)fail('после двоеточия нужен блок с отступом.');
   return block(next.indent,level+1,nesting);
  }
  if(eat('if')){
   const condition=expr(),yes=child(loops);
   let no=[];
   if(lines[i]?.indent===item.indent&&lines[i].t[0]==='else'){
    const other=lines[i++];
    if(other.t.length!==2||other.t[1]!==':')error(other.line,'ожидается else:');
    if(!lines[i]||lines[i].indent<=item.indent)error(other.line,'после else: нужен блок с отступом.');
    no=block(lines[i].indent,level+1,loops);
   }
   return [line,'if',condition,yes,no];
  }
  if(eat('while')){const condition=expr();return [line,'while',condition,child(loops+1)]}
  if(eat('for')){
   const name=t[p++];if(!slot(name??''))fail('неподходящее имя счётчика.');
   need('in');need('range');need('(');const range=args();
   if(range.length<1||range.length>3)fail('range принимает от 1 до 3 аргументов.');
   return [line,'for',name,range,child(loops+1)];
  }
  if(eat('break')){end();if(!loops)fail('break работает только в цикле.');return [line,'break']}
  if(eat('pass')){end();return [line,'pass']}
  if(slot(t[0])&&['=','+=','-='].includes(t[1])){p=2;const value=expr();end();return [line,'set',t[0],t[1],value]}
  const value=expr();end();return [line,'expr',value];
 }
 function block(indent,level,loops){
  const body=[];
  while(i<lines.length&&lines[i].indent>=indent){
   const item=lines[i++];
   if(level>LIMIT.depth)error(item.line,'слишком глубокая вложенность блоков.');
   if(item.indent!==indent)error(item.line,'неожиданный отступ.');
   body.push(statement(item,level,loops));
  }
  return body;
 }
 return block(0,0,0);
}
function run(ast,values,{trace:save=true}={}){
 const machine=trace.recorder(input(values),save,LIMIT),env=new Map([['n',values.length]]);
 let steps=0,line=1;
 const fail=m=>error(line,m);
 const tick=()=>{if(++steps>LIMIT.steps)fail('Превышен лимит шагов. Проверьте условие цикла.')};
 const safe=x=>{if(!Number.isSafeInteger(x))fail('Число вышло за диапазон безопасных целых.');return x};
 const get=k=>{if(!env.has(k))fail('Переменная «'+k+'» не определена.');return env.get(k)};
 const cmp=(op,a,b)=>+({'==':a===b,'!=':a!==b,'<':a<b,'<=':a<=b,'>':a>b,'>=':a>=b}[op]);
 function value([tag,a,b,c]){
  tick();
  if(tag==='num')return a;
  if(tag==='var')return get(a);
  if(tag==='not')return +!value(a);
  if(tag==='unary')return a==='-'?-value(b):value(b);
  if(tag==='chain'){
   let left=value(a);
   for(const [op,next] of b){const right=value(next);if(!cmp(op,left,right))return 0;left=right;}
   return 1;
  }
  if(tag==='call'){
   const args=b.map(value);
   try{return machine.call(a,args)}catch(e){fail(e.message)}
  }
  const x=value(b);
  if(a==='and')return x&&value(c);
  if(a==='or')return x||value(c);
  const y=value(c);
  if(a==='+')return safe(x+y);
  if(a==='-')return safe(x-y);
  if(a==='*')return safe(x*y);
  if(y===0)fail('Деление на ноль.');
  const X=BigInt(x),Y=BigInt(y),r=X%Y;
  const shift=r!==0n&&((X<0n)!==(Y<0n));
  return Number(a==='%'?(shift?r+Y:r):(X/Y-(shift?1n:0n)));
 }
 function block(body){
  for(const [at,op,a,b,c] of body){
   line=at;tick();
   if(op==='set'){const prev=b==='='?0:get(a),v=value(c);env.set(a,b==='='?v:safe(b==='+='?prev+v:prev-v));}
   else if(op==='expr')value(a);
   else if(op==='break')return true;
   else if(op==='if'){if(block(value(a)?b:c))return true;}
   else if(op==='while'){while((line=at,value(a))){if(block(b))break;}}
   else if(op==='for'){
    const r=b.map(value),[start,end,step]=r.length===1?[0,r[0],1]:[r[0],r[1],r[2]??1];
    if(!step)fail('Шаг range не может быть нулём.');
    for(let i=BigInt(start),e=BigInt(end),d=BigInt(step);d>0n?i<e:i>e;i+=d){
     line=at;tick();env.set(a,Number(i));if(block(c))break;
    }
   }
  }
  return false;
 }
 block(ast);
 const result=machine.result();
 return {...result,sorted:values.slice().sort((x,y)=>x-y).every((v,i)=>result.result[i]===v)};
}
return {parse,run,sample};
})(typeof module!=='undefined'?require('../core/data'):SortData,
   typeof module!=='undefined'?require('../core/trace'):SortTrace);
if(typeof module!=='undefined')module.exports=SortPython;
