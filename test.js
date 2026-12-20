const {test}=require('node:test');
const A=require('node:assert/strict');
const S=require('./engine');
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
