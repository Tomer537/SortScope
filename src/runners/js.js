'use strict';
const SortJsRunner=((data,trace)=>{
const {input,LIMIT}=data;
const {api:operations,recorder}=trace;
const api=new Set(Object.keys(operations));
const commonReserved=[...api,'n','let','if','else','for','while','break'];
const cppReserved=('alignas alignof and and_eq asm auto bitand bitor bool case catch char char8_t char16_t char32_t class compl concept const consteval constexpr constinit const_cast continue co_await co_return co_yield decltype default delete do double dynamic_cast enum explicit export extern false float friend goto inline int long mutable namespace new noexcept not not_eq nullptr operator or or_eq private protected public register reinterpret_cast requires return short signed sizeof static static_assert static_cast struct switch template this thread_local throw true try typedef typeid typename union unsigned using virtual void volatile wchar_t xor xor_eq').split(' ');
function parse(text,{cpp=false}={}){
 const reserved=new Set(cpp?[...commonReserved,...cppReserved]:commonReserved);
 if(typeof text!=='string'||text.length>LIMIT.source) throw Error('Код длиннее 12 000 символов.');
 const jsMatcher=/\/\/[^\n]*|\/\*[\s\S]*?\*\/|\s+|\d+|[A-Za-z_$][\w$]*|===|!==|<=|>=|\+\+|--|&&|\|\||[(){};,=+*%/!<>-]/gy;
 const cppMatcher=/\/\/[^\n]*|\/\*[\s\S]*?\*\/|\s+|\d+|[A-Za-z_][A-Za-z_0-9]*|==|!=|<=|>=|\+\+|--|\+=|-=|&&|\|\||[(){};,=+*%/!<>-]/gy;
 const matcher=cpp?cppMatcher:jsMatcher,tokens=[];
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
 const bp={'||':1,'&&':2,...(cpp?{'==':3,'!=':3}:{'===':3,'!==':3}),'<':4,'>':4,'<=':4,'>=':4,'+':5,'-':5,'*':6,'/':6,'%':6};
 const declaration=cpp?'int':'let';
 function expr(min=1){return bounded(()=>{
  let a;const v=t();
  if(eat('(')){a=expr();need(')')}
  else if(['!','-','+'].includes(v)){i++;a=['u',v,expr(7)]}
  else if(/^\d+$/.test(v)){i++;const num=Number(v);if(!Number.isSafeInteger(num)||(cpp&&(num>2147483647||/^0\d/.test(v))))fail(cpp?'в C++ здесь допустимо десятичное целое без ведущих нулей в диапазоне int32.':'целое слишком большое.');a=['num',num]}
  else if(cpp&&(v==='true'||v==='false')){i++;a=['num',+(v==='true')]}
  else if(/^[A-Za-z_$]/.test(v)){i++;
   if(eat('(')){if(!api.has(v))fail('неизвестная функция «'+v+'».');const args=[];if(!eat(')')){do{args.push(expr())}while(eat(','));need(')')}a=['call',v,args]}
   else {if(cpp&&v!=='n'&&reserved.has(v))fail('неподдерживаемое выражение «'+v+'».');a=['var',v];}
  } else fail('ожидается выражение.');
  while((bp[t()]||0)>=min){const op=t();i++;a=['bin',op,a,expr(bp[op]+1)];}
  return a;
 })}
 function small(){
  if(eat(declaration)){const v=name();need('=');return ['let',v,expr()]}
  if(cpp&&['++','--'].includes(t())){
   const op=t()[0];i++;const v=name();return ['set',v,['bin',op,['var',v],['num',1]]];
  }
  if(/^[A-Za-z_$]/.test(t())&&(cpp?['=','++','--','+=','-=']:['=','++','--']).includes(tokens[i+1]?.v)){
   const v=name(),op=t();i++;
   return ['set',v,op==='='?expr():['bin',op[0],['var',v],op[1]==='='?expr():['num',1]]];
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
function run(tree, values, {trace=true,cpp=false}={}){
 const machine=recorder(input(values),trace,LIMIT);
 const {call, array:a}=machine;
 let steps=0;
 const fail=m=>{throw Error(m)};
 const fuel=()=>{if(++steps>LIMIT.steps)fail('Превышен лимит шагов. Проверьте условие цикла.')};
 const safe=v=>{if(!Number.isSafeInteger(v)||(cpp&&(v< -2147483648||v>2147483647)))fail(cpp?'Переполнение int32 или деление на ноль.':'Число вышло за диапазон безопасных целых или деление на ноль.');return v};
 const scope=[new Map([['n',a.length]])],unset=Symbol('unset');
 function locate(v){for(let i=scope.length-1;i>=0;i--)if(scope[i].has(v))return scope[i];fail('Переменная «'+v+'» не объявлена.')}
 function val(x){fuel();const [tag,op,l,r]=x;
  if(tag==='num')return op;
  if(tag==='var'){const v=locate(op).get(op);if(v===unset)fail('Переменная «'+op+'» ещё не инициализирована.');return v;}
  if(tag==='call')return call(op,l.map(val));
  if(tag==='u'){const v=val(l);return op==='!'?Number(!v):op==='-'?safe(-v):v}
  const a=val(l);
  if(op==='&&'){const v=a&&val(r);return cpp?+!!v:v}if(op==='||'){const v=a||val(r);return cpp?+!!v:v}
  const b=val(r);
  switch(op){
   case '+':return safe(a+b);case '-':return safe(a-b);case '*':return safe(a*b);case '/':return safe(Math.trunc(a/b));case '%':if(cpp&&a===-2147483648&&b===-1)fail('Переполнение int32.');return safe(a%b);
   case '<':return +(a<b);case '>':return +(a>b);case '<=':return +(a<=b);case '>=':return +(a>=b);
   case '==':case '===':return +(a===b);case '!=':case '!==':return +(a!==b);
  }
  fail('Неизвестный оператор.');
 }
 function nested(fn){scope.push(new Map());try{return fn()}finally{scope.pop()}}
 function exec(x){if(!x)return false;fuel();const [tag,a,b,c,d]=x;
  switch(tag){
   case 'let':{const store=scope.at(-1);if(store.has(a))fail('Переменная «'+a+'» уже объявлена.');if(cpp)store.set(a,unset);store.set(a,val(b));break;}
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
 return {...machine.result(),sorted};
}
return {parse,run};
})(typeof module!=='undefined'?require('../core/data'):SortData,
   typeof module!=='undefined'?require('../core/trace'):SortTrace);
if(typeof module!=='undefined')module.exports=SortJsRunner;
