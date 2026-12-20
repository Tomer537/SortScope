'use strict';
// Store each language independently. The editor remains usable without storage.
const SortDrafts=(()=>{
 const prefix='SortScope.draft.v1.';
 function create(storage,samples,limit){
  const has=lang=>Object.hasOwn(samples,lang);
  const draft={...samples};
  for(const lang of Object.keys(samples)){
   try{
    const code=storage?.getItem(prefix+lang);
    if(typeof code==='string'&&code.length<=limit)draft[lang]=code;
   }catch{}
  }
  return {
   get:lang=>has(lang)?draft[lang]:undefined,
   save(lang,code){
    if(!has(lang)||typeof code!=='string'||code.length>limit)return false;
    draft[lang]=code;
    try{if(!storage)return false;storage.setItem(prefix+lang,code);return true;}catch{return false;}
   }
  };
 }
 return {create};
})();
if(typeof module!=='undefined')module.exports=SortDrafts;
