const {test}=require('node:test');
const A=require('node:assert/strict');
const S=require('../engine');
const run=(code,a=[2,1],opts)=>S.run(S.parse(code),a,opts);
test('All examples match numeric sort without changing inputs',()=>{
 for(const n of [16,32,64,128])for(const kind of ['random','ordered','reverse'])for(const code of Object.values(S.builtins)){
  const a=S.generate(n,kind), copy=a.slice(), r=run(code,a);
  A.equal(r.sorted,true);
  A.deepEqual(r.result,copy.slice().sort((x,y)=>x-y));A.deepEqual(a,copy);
 }
});
test('Bubble exact counters and opcode ordering',()=>{
 const r=run(S.builtins.bubble,[2,1]);A.deepEqual(r.counts,{read:2,write:0,compare:1,swap:1,alloc:0,free:0});
 A.deepEqual(r.frames.map(f=>f.op),['read','read','compare','swap']);A.equal(r.peak,0);
});
test('Insertion exact counters',()=>{
 A.deepEqual(run(S.builtins.insertion,[2,1]).counts,{read:3,write:2,compare:1,swap:0,alloc:0,free:0});
});
test('Replay reconstructs the state, counts and intermediate peak',()=>{
 const a=[2,-1,2,0];
 const r=run(S.builtins.custom,a), s=S.playback(a);
 r.frames.forEach(f=>S.apply(s,f));
 A.deepEqual(s.cells.get(0),r.result);A.deepEqual(s.counts,r.counts);A.equal(s.peak,4);A.equal(s.live,0);
});
test('Peak measures overlap and free, not allocation totals',()=>{
 const r=run('let a=alloc(3); let b=alloc(4); free(a); let c=alloc(2); free(b);');
 A.equal(r.peak,7);A.equal(r.remaining,2);A.equal(r.counts.alloc,3);
});
test('Invalid array ops and id handling',()=>{
 for(const code of ['read(-1);','read(2);','swap(0,2);','write(0);','read(0,21);','free(0);','let a=alloc(1);free(a);free(a);','alloc(513);','alloc(0);','let a=alloc(510);alloc(3);'])A.throws(()=>run(code));
 A.deepEqual(run('let a=alloc(2);write(0,8,a);write(1,7,a);swap(0,1,a);write(0,read(0,a));', [9,8]).result,[7,8]);
});
test('Unsafe or unsupported code cannot run',()=>{
 for(const code of ['window.location;','fetch(1);','globalThis;','constructor(1);','document;','eval(1);','new Date();','let n=1;','alert(1);','while(1){}','while(1) read(0);','console.log(1);','let i=1/0;','break;','read(0)[0];','1 '.repeat(4000),'{'.repeat(100)+'}'.repeat(100)])A.throws(()=>run(code));
 A.throws(()=>run('while(1){}'),/лимит шагов/);
 A.throws(()=>run('while(1) read(0);'),/45 000/);
});
test('Validate range, preserve multiset, reject a false positive',()=>{
 for(const a of [[],[1,2.1],Array(130).fill(1),[1,10000]])A.throws(()=>S.input(a));
 A.equal(run('write(0,0);write(1,0);').sorted,false);
 A.equal(run('let x=1;').sorted,false);
 A.equal(run('let x=1;',[1,2]).sorted,true);
});
test('Non-tracing growth runs have same counts/peak and no trace',()=>{
 const a=S.generate(32), r=run(S.builtins.custom,a), q=run(S.builtins.custom,a,{trace:false});
 A.deepEqual(q.frames,[]);A.deepEqual(q.counts,r.counts);A.equal(q.peak,r.peak);A.deepEqual(q.result,r.result);
 for(const code of [S.builtins.bubble,S.builtins.insertion])A.equal(run(code,S.generate(32,'ordered')).counts.compare,31);
});
test('Restricted flow control and short circuit are deterministic',()=>{
 const r=run('for(let i=0;i<5;i++){if(i===2)break;} if(0 && read(99)) swap(0,1); else swap(1,0);');
 A.equal(r.counts.read,0);A.equal(r.counts.swap,1);A.equal(r.sorted,true);
});
test('Replay and execution agree for every built-in across input profiles',()=>{
 for(const profile of ['random','ordered','reverse'])for(const code of Object.values(S.builtins)){
  const input=S.generate(24,profile);
  const traced=run(code,input), replay=S.playback(input);
  for(const frame of traced.frames)S.apply(replay,frame);
  A.deepEqual(replay.cells.get(0),traced.result);
  A.deepEqual(replay.counts,traced.counts);
  A.equal(replay.peak,traced.peak);
  A.equal(replay.live,traced.remaining);
  A.equal(traced.frames.length,traced.ops);
 }
});
const Py=require('../src/runners/python');
const pyRun=(code,a=[2,1],args)=>Py.run(Py.parse(code),a,args);
test('Python insertion sort emits the same trace as JavaScript',()=>{
 for(const a of [[2,1],[3,1,1,-1],S.generate(128,'reverse')]){
  const py=pyRun(Py.sample,a),js=run(S.builtins.insertion,a);
  A.deepEqual(py,js);
  A.deepEqual(pyRun(Py.sample,a,{trace:false}),{...js,frames:[]});
 }
});
test('Python descending range, short circuit, chain and signed integer division',()=>{
 A.equal(pyRun(`for i in range(3, -1, -1):
    if i == 2:
        break
if not 1 < 2 and read(99):
    pass
else:
    if -7 // 3 == -3 and -7 % 3 == 2 and 2 > 1 >= 1:
        swap(0, 1)`).sorted,true);
});
test('Python uses the shared additional buffer metrics',()=>{
 const r=pyRun(`b = alloc(n)
for i in range(n):
    write(i, read(i), b)
write(0, read(1, b))
write(1, read(0, b))
free(b)`);
 A.equal(r.sorted,true);A.equal(r.peak,2);A.equal(r.remaining,0);
 const model=S.playback([2,1]);r.frames.forEach(f=>S.apply(model,f));A.deepEqual(model.counts,r.counts);
});
test('Python reports unsupported syntax, invalid operations, and bounded loops',()=>{
 for(const code of ['import os','open(0)','obj.attr','x = [1]','def f():\n    pass','for i in range(2):\npass','if True:\n\tpass','x = 1\n  pass','break','x += 1','for i in range(0,2,0):\n    pass','x = 1 // 0','while True:\n    pass','while True:\n    read(0)','read(-1)']){
  A.throws(()=>pyRun(code),/Строка \d+:/);
 }
});
const Cpp=require('../src/runners/cpp');
const cppRun=(code,a=[2,1],args)=>Cpp.run(Cpp.parse(code),a,args);
test('C++ insertion sort matches the Python and JavaScript trace',()=>{
 for(const a of [[2,1],[-1,-1,3,2],S.generate(128,'reverse')]){
  const expected=pyRun(Py.sample,a);
  A.deepEqual(cppRun(Cpp.sample,a),expected);
  A.deepEqual(cppRun(Cpp.sample,a,{trace:false}),{...expected,frames:[]});
 }
});
test('C++ arithmetic, boolean conversion, scope, and short circuit',()=>{
 const r=cppRun(`
  int x = -7 / 3;
  x -= 1;
  ++x;
  if (x != -2 || -7 % 3 != -1) { read(20); }
  int truth = 2 && 9;
  for (int x = 1; x <= 2; x++) {
    if (truth == true && !(false && read(99))) { swap(0, 1); break; }
  }
  if (x != -2) { read(21); }
 `);
 A.equal(r.sorted,true);A.equal(r.ops,1);
});
test('C++ rejects unsupported syntax and uninitialized or unbounded code',()=>{
 for(const code of ['#include <vector>','int x;', 'int f() {}','int ab = 01;', 'let x=2;', 'int x=read[1];','if (n === 2) { swap(0,1); }','int x=x;', 'int x=2147483647; ++x;', 'int x = 1/0;', 'for (;;) {}']){
  A.throws(()=>cppRun(code));
 }
});
test('The default JavaScript dialect keeps its existing syntax',()=>{
 A.throws(()=>run('int x=2;'));A.throws(()=>run('let x=2; if(x == 2) swap(0,1);'));
 A.equal(run('let x=2; if (x === 2) swap(0,1);').sorted,true);
});
const Sources=require('../src/algorithms/sources');
test('Both source previews reproduce the animated operations in all three languages',()=>{
 for(const id of ['bubble','insertion']){
  A.equal(Sources[id].js,S.builtins[id]);
  for(const profile of ['random','ordered','reverse'])for(const a of [[2,1],[1,1,-1,0,6],S.generate(128,profile)]){
   const expected=run(Sources[id].js,a);
   A.deepEqual(pyRun(Sources[id].python,a),expected);
   A.deepEqual(cppRun(Sources[id].cpp,a),expected);
  }
 }
});
const Drafts=require('../src/ui/drafts');
test('Editor drafts stay independent after reopening the page',()=>{
 const bytes=new Map(),storage={getItem:k=>bytes.get(k)??null,setItem:(k,v)=>bytes.set(k,v)};
 const samples={js:'// js',python:'# py',cpp:'// cpp'};
 const first=Drafts.create(storage,samples,12000);
 A.equal(first.save('js',''),true);
 A.equal(first.save('python','# my draft'),true);
 const next=Drafts.create(storage,samples,12000);
 A.equal(next.get('js'),'');
 A.equal(next.get('python'),'# my draft');
 A.equal(next.get('cpp'),'// cpp');
 A.equal(next.save('__proto__','invalid'),false);
});
test('Editor drafts still work in memory when storage access fails',()=>{
 const fake={getItem(){throw Error('disabled')},setItem(){throw Error('disabled')}};
 const d=Drafts.create(fake,{python:'example'},30);
 A.equal(d.get('python'),'example');
 A.equal(d.save('python','# edit'),false);
 A.equal(d.get('python'),'# edit');
 A.equal(d.save('python','x'.repeat(31)),false);
 A.equal(d.get('python'),'# edit');
});
