'use strict';
// Each example uses the same instrumented operations as the animation.
const SortSources=((js,python,cpp)=>({
 bubble:{
  js:js.bubble,
  python:`# Пузырьковая сортировка с досрочным выходом
for end in range(n - 1, 0, -1):
    changed = False
    for j in range(end):
        if compare(read(j), read(j + 1)) > 0:
            swap(j, j + 1)
            changed = True
    if not changed:
        break`,
  cpp:`// Пузырьковая сортировка с досрочным выходом
for (int end = n - 1; end > 0; --end) {
    int changed = 0;
    for (int j = 0; j < end; ++j) {
        if (compare(read(j), read(j + 1)) > 0) {
            swap(j, j + 1);
            changed = 1;
        }
    }
    if (!changed) break;
}`
 },
 insertion:{js:js.insertion,python:python.sample,cpp:cpp.sample}
}))(typeof module!=='undefined'?require('./sorting'):SortBuiltins,
   typeof module!=='undefined'?require('../runners/python'):SortPython,
   typeof module!=='undefined'?require('../runners/cpp'):SortCpp);
if(typeof module!=='undefined')module.exports=SortSources;
