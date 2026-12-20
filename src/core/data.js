'use strict';
const SortData=(()=>{
const LIMIT={source:12000,tokens:3000,depth:70,steps:700000,ops:45000,mem:512,maxN:128};
function input(values){
 if(!Array.isArray(values)||values.length<2||values.length>128||values.some(v=>!Number.isInteger(v)||v < -9999||v>9999))throw Error('Нужно от 2 до 128 целых, каждое от −9999 до 9999.');
 return values.slice();
}
function generate(n,kind='random'){
 let seed=217;const a=Array.from({length:n},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%151-35});
 if(kind==='ordered')return a.sort((x,y)=>x-y);
 if(kind==='reverse')return a.sort((x,y)=>y-x);
 return a;
}
return {input,generate,LIMIT};
})();
if(typeof module!=='undefined')module.exports=SortData;
