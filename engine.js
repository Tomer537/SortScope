'use strict';
// Shared entry point for the browser and the Node tests.
const SortScope = ((data,trace,runner,builtins)=>({
 ...runner,...data,builtins,playback:trace.playback,apply:trace.apply
}))(typeof module!=='undefined'?require('./src/core/data'):SortData,
   typeof module!=='undefined'?require('./src/core/trace'):SortTrace,
   typeof module!=='undefined'?require('./src/runners/js'):SortJsRunner,
   typeof module!=='undefined'?require('./src/algorithms/sorting'):SortBuiltins);
if(typeof module!=='undefined')module.exports=SortScope;
