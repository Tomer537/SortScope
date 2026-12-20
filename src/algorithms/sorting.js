'use strict';
const SortBuiltins={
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
if(typeof module!=='undefined')module.exports=SortBuiltins;
