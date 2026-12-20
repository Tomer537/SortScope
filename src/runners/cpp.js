'use strict';
// C++ syntax for the bounded SortScope interpreter, not a native compiler.
const SortCpp=((runner)=>{
const sample=`// Вставки: сдвигаем элементы, пока не найдём место
for (int i = 1; i < n; ++i) {
    int value = read(i);
    int j = i - 1;
    while (j >= 0 && compare(read(j), value) > 0) {
        write(j + 1, read(j));
        --j;
    }
    write(j + 1, value);
}`;
return {
 sample,
 parse:source=>runner.parse(source,{cpp:true}),
 run:(tree,values,options)=>runner.run(tree,values,{...options,cpp:true})
};
})(typeof module!=='undefined'?require('./js'):SortJsRunner);
if(typeof module!=='undefined')module.exports=SortCpp;
