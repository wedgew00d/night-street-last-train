// Validate geometry emitted by the actual encounter renderer with either setting.
// No GPU needed. Browser tests exercise the real THREE scene and shader separately.
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process'),{join}=require('node:path');
for (const name of ['level','sim','run','karasu'])require('../js/'+name);
function harness(s) {
 let count=0,mesh;
 const world={
  lamps:[],
  box(){count++;},
  bake(){return mesh={geometry:{},position:{},userData:{ib:{array:new Float32Array(count*11),setUsage(){},updateRange:{}}}};}
 };
 const paint=Karasu.build({Color:class {setHex(){}}},world,s);
 let peak=0,mode='';
 return {
  draw(fx){
   paint(()=>fx);
   const n=mesh.geometry.instanceCount,ib=mesh.userData.ib;
   if(n>peak){peak=n;mode=s.duel.mode;}
   assert(n>=0&&n*11<=ib.array.length);
   if(n)assert.equal(ib.updateRange.count,n*11);
   for(let i=0;i<n*11;i++)assert(Number.isFinite(ib.array[i]));
   return n;
  },
  peak:()=>[peak,count,mode]
 };
}
for(const practice of [false,'gate']){
 const trace=execFileSync(process.execPath,[join(__dirname,practice?'gate.cjs':'play.cjs'),'--trace'],{encoding:'utf8'});
 const s=TrainRun.create(practice),h=harness(s);
 let saved=0;
 for(const i of JSON.parse(trace.trim().split('\n').at(-1))){
  TrainRun.step(s,i);s.events.length=0;
  const a=h.draw(true),b=h.draw(false);
  assert(a>=b);saved+=a-b;
 }
 assert(s.cleared&&saved>0);
 console.log('PASS terminal instance buffer, peak / capacity / mode',practice||'campaign',h.peak());
}
