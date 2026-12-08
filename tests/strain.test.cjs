const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const C=require('../core.js'),V=require('../presentation.js');
function harness(){
 const elements=new Map();const document={getElementById(id){if(!elements.has(id))elements.set(id,{value:id==='palette'?'Viridis':'',textContent:'',classList:{toggle(){}},options:[{}]});return elements.get(id);},querySelectorAll(){return [];}};
 const ctx=vm.createContext({Crystallite:C,CrystalView:V,FullProfGrid:require('../fullprof-grid.js'),document,console});
 vm.runInContext(fs.readFileSync(require.resolve('../app.js'),'utf8').split("$('files').addEventListener")[0]+'\n'+fs.readFileSync(require.resolve('../app.js'),'utf8').slice(fs.readFileSync(require.resolve('../app.js'),'utf8').indexOf('function softwareCitationHtml'))+'\n'+fs.readFileSync(require.resolve('../strain.js'),'utf8'),ctx);
 vm.runInContext('setBusy=()=>{};invalidate=()=>{state.result=null};renderPlot=async()=>true;renderMetrics=()=>{};report=(audit)=>{globalThis.audit=audit}',ctx);
 return ctx;
}
function synthetic(){let s='FILE containing strain along any direction\nUnit cell parameters\n3 3 5 90 90 120\nTheta Phi Strain Sigma\n';for(const t of [0,45,90])for(const p of [0,90,180,270,360])s+=`${t} ${p} ${2+Math.cos(t*Math.PI/180)**2} 0.1\n`;return s;}
test('STR radial geometry uses strain as radius, not half-size or nanometres',()=>{
 const ctx=harness(),str=ctx.parseStrain(synthetic(),'synthetic_strain_1.str'),r=ctx.strainSurface(str);
 assert.equal(r.base.length,2);assert.equal(r.base[0].z[0][0],3);assert.equal(r.spans[2],6);
 for(const unit of ['A','nm','um']){const fig=V.figure(r.base,r.spans,{view:'3d',unit,palette:'Viridis'},C.palettes);assert.equal(fig.data[0].z[0][0],3);assert.equal(fig.data[0].surfacecolor[0][0],3);assert.equal(fig.layout.scene.zaxis.title.text,'z (STR)');assert.match(fig.data[0].hovertext[0][0],/Strain 3 STR/);assert.doesNotMatch(fig.data[0].hovertext[0][0],/Dₕ|Å|nm/);}
});
test('STR with PCR generates and exports without a BIN/GGRID',async()=>{
 const ctx=harness(),str=ctx.parseStrain(synthetic(),'synthetic_strain_1.str');ctx.sample=str;
 await vm.runInContext("state.pcr={name:'synthetic.pcr'};generateStrain(sample,{id:1,name:'Synthetic',spaceGroup:'P 1',patterns:[{}]},{id:1,cell:sample.cell})",ctx);
 const r=vm.runInContext('state.result',ctx);assert.ok(r,JSON.stringify(ctx.audit));assert.equal(r.representation,'str');assert.equal(r.map,null);
 const html=ctx.createExportHtml();assert.match(html,/STR radial · r = STR value/);assert.match(html,/STR original values/);assert.match(html,/"grid":null/);assert.match(html,/&quot;metricsAngstrom&quot;:\s*null/);
 for(const m of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g))new vm.Script(m[1]);
});
test('incomplete STR angular coverage is rejected',()=>{const ctx=harness(),str=ctx.parseStrain(synthetic(),'synthetic_strain_1.str');str.rows=str.rows.filter(r=>r.theta!==90);assert.throws(()=>ctx.strainSurface(str),/\.str must span/);});
module.exports={harness};
