const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const V=require('../presentation.js'),C=require('../core.js'),{harness}=require('./strain.test.cjs');
const base=[{type:'surface',x:[[1,2],[1,2]],y:[[1,1],[2,2]],z:[[1,1],[1,1]],surfacecolor:[[2,2],[2,2]],customdata:[[[0,0,.1],[0,90,.1]],[[90,0,.1],[90,90,.1]]]}];
const cache={captures:{Viridis:{top:{source:'data:image/png;base64,test',padX:0,padY:0},side:{source:'data:image/png;base64,test',padX:0,padY:0}}}};
test('independent font controls preserve geometry and angles in every view',()=>{
 for(const view of ['3d','top','side','combined']){
  const opts={view,renderMode:'capture',palette:'Viridis',unit:'nm',width:600};
  const a=V.figure(base,[4,4,2],opts,C.palettes,cache),b=V.figure(base,[4,4,2],{...opts,titleSizePercent:150,tickSizePercent:75},C.palettes,cache);
  for(const key of view==='3d'?['xaxis','yaxis','zaxis']:view==='combined'?['xaxis','yaxis','yaxis2']:['xaxis','yaxis']){
   const x=view==='3d'?a.layout.scene[key]:a.layout[key],y=view==='3d'?b.layout.scene[key]:b.layout[key];
   assert.equal(y.title.font.size,x.title.font.size*1.5);assert.equal(y.tickfont.size,x.tickfont.size*.75);assert.deepEqual(y.range,x.range);assert.equal(y.tickangle,x.tickangle);
  }
  assert.deepEqual(a.data,b.data);assert.deepEqual(a.layout.images,b.layout.images);
 }
});
test('invalid font settings reset or clamp to supported bounds',()=>{for(const v of [undefined,null,'',NaN,Infinity])assert.equal(V.fontPercent(v),100);assert.equal(V.fontPercent(5),50);assert.equal(V.fontPercent(300),200);});
test('HTML serializes selected font settings and includes working controls',()=>{
 const ctx=harness();vm.runInContext(`fontSettings.titleSizePercent=130;fontSettings.tickSizePercent=85;fontSettings.xyTicks=11;fontSettings.zTicks=4;fontSettings.zoomPercent=150;fontSettings.zStep=4;fontSettings.xyStep=10;
 const rows=[];for(const theta of [0,90])for(const phi of [0,90,180,270])rows.push({theta,phi,strain:2,sigma:.1});
 const radial=strainSurface({rows});state.pcr={name:'test.pcr'};state.result={kind:'strain',siz:{name:'test_strain_1.str',rows},phase:{id:1,name:'Test',spaceGroup:'P 1'},pattern:{id:1},unit:'A',representation:'str',view:'3d',grid:radial.grid,strBase:radial.base,strSpans:radial.spans,baseData:radial.base,plotSpans:radial.spans,metrics:{spans:radial.spans},audit:{checks:[],warnings:[]},map:null};`,ctx);
 const html=ctx.createExportHtml();assert.doesNotMatch(html,/id="exp-(xy|z)-ticks"/);assert.match(html,/fitWidth:true/);assert.match(html,/"zStep":4/);assert.match(html,/"xyStep":10/);assert.match(html,/"zoomPercent":150/);assert.match(html,/id="exp-zoom-percent"/);assert.match(html,/"xyTicks":11/);assert.match(html,/"zTicks":4/);assert.match(html,/"titleSizePercent":130/);assert.match(html,/"tickSizePercent":85/);assert.match(html,/id="exp-title-size" type="number"/);assert.match(html,/id="exp-tick-size" type="number"/);assert.match(html,/id="exp-font-reset"/);
 for(const m of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g))new vm.Script(m[1]);
});
test('PNG export uses the displayed layout with its selected font sizes',async()=>{
 const ctx=harness(),plot=ctx.document.getElementById('plot');
 plot._fullLayout={width:600,height:600};plot.layout=V.figure(base,[4,4,2],{view:'3d',unit:'nm',palette:'Viridis',titleSizePercent:130,tickSizePercent:85},C.palettes).layout;
 let call;ctx.Plotly={toImage:async(target,options)=>{call={target,options,title:target.layout.scene.xaxis.title.font.size,tick:target.layout.scene.xaxis.tickfont.size};return 'data:image/png;base64,test';}};
 ctx.Image=class{naturalWidth=1155;naturalHeight=1155;async decode(){}};
 ctx.document.createElement=()=>({getContext:()=>({fillRect(){},drawImage(){}}),toBlob:fn=>fn({arrayBuffer:async()=>new ArrayBuffer(0)})});
 vm.runInContext('pngWithDensity=()=>({});download=()=>{}',ctx);await ctx.exportPng();
 assert.equal(call.target,plot);assert.equal(call.title,17*1.3);assert.equal(call.tick,15*.85);assert.equal(call.options.width,600);assert.equal(call.options.height,600);assert.equal(call.options.scale,1155/600);
});
test('tick density controls keep XY and Z separate in 3D and projections',()=>{
 for(const view of ['3d','top','side','combined']){
  const f=V.figure(base,[4,4,2],{view,renderMode:'capture',palette:'Viridis',unit:'nm',xyTicks:11,zTicks:4},C.palettes,cache);
  if(view==='3d'){assert.equal(f.layout.scene.xaxis.nticks,11);assert.equal(f.layout.scene.yaxis.nticks,11);assert.equal(f.layout.scene.zaxis.nticks,4);}
  else{assert.equal(f.layout.xaxis.nticks,11);assert.equal(f.layout.yaxis.nticks,view==='side'?4:11);if(view==='combined'){assert.equal(f.layout.xaxis2.nticks,11);assert.equal(f.layout.yaxis2.nticks,4);}}
 }
 assert.equal(V.tickCount(0),0);assert.equal(V.tickCount(1),2);assert.equal(V.tickCount(100),20);
});
test('unequal XY spans use identical numeric steps across units and views',()=>{
 for(const unit of ['A','nm','um'])for(const normalized of [false,true])for(const view of ['3d','top','combined']){
  const fig=V.figure(base,[470,410,80],{view,unit,normalized,xyTicks:9,zTicks:3,renderMode:'capture',palette:'Viridis'},C.palettes,cache);
  const axes=view==='3d'?fig.layout.scene:fig.layout;
  assert.equal(axes.xaxis.tickmode,'linear');assert.equal(axes.yaxis.tickmode,'linear');assert.equal(axes.xaxis.dtick,axes.yaxis.dtick);assert.equal(axes.xaxis.tick0,axes.yaxis.tick0);assert.ok(axes.xaxis.dtick>0);
  if(view==='combined')assert.equal(axes.xaxis2.dtick,axes.xaxis.dtick);
  if(view==='3d')assert.equal(axes.zaxis.dtick,undefined);
 }
 const fig=V.figure(base,[470,410,80],{view:'3d',unit:'nm',xyTicks:9,palette:'Viridis'},C.palettes);assert.equal(fig.layout.scene.xaxis.dtick,5);
});
test('zoom changes view only and preserves camera orientation without compounding',()=>{
 for(const view of ['3d','top','side','combined']){
  const opts={view,renderMode:'capture',unit:'nm',palette:'Viridis'};
  const a=V.figure(base,[4,4,2],opts,C.palettes,cache),b=V.figure(base,[4,4,2],{...opts,zoomPercent:200},C.palettes,cache);
  assert.deepEqual(a.data,b.data);
  if(view==='3d'){assert.equal(b.layout.scene.camera.eye.x,a.layout.scene.camera.eye.x);for(const axis of ['x','y','z'])assert.equal(b.layout.scene.aspectratio[axis],a.layout.scene.aspectratio[axis]*2);const c=V.figure(base,[4,4,2],{...opts,zoomPercent:200,camera:b.layout.scene.camera},C.palettes);assert.deepEqual(c.layout.scene.camera,b.layout.scene.camera);}
  else{assert.equal(b.layout.xaxis.range[1]-b.layout.xaxis.range[0],(a.layout.xaxis.range[1]-a.layout.xaxis.range[0])/2);assert.deepEqual(a.layout.images,b.layout.images);}
 }
 const c={eye:{x:-2,y:3,z:1},up:{x:0,y:0,z:1},projection:{type:'orthographic'}};assert.deepEqual(V.zoomCamera(V.zoomCamera(c,100,150),150,100),c);
});
test('3D rendering explicitly applies zoom to the live Plotly camera',async()=>{
 const fig=V.figure(base,[4,4,2],{view:'3d',unit:'nm',palette:'Viridis',zoomPercent:150},C.palettes),target={},calls=[];
 const desired=JSON.parse(JSON.stringify(fig.layout.scene.camera));
 const plotly={react:async()=>{calls.push('react');fig.layout.scene.camera={eye:{x:9,y:9,z:9}};},relayout:async(t,update)=>{assert.equal(t,target);calls.push('relayout');assert.deepEqual(update['scene.camera'],desired);assert.deepEqual(update['scene.aspectratio'],fig.layout.scene.aspectratio);assert.equal(update['scene.aspectmode'],'manual');}};
 await V.draw(plotly,target,fig,{},'3d');assert.deepEqual(calls,['react','relayout']);
});
test('exact Z step produces minus four, zero and four and overrides approximate counts',()=>{
 for(const view of ['3d','side','combined']){
  const f=V.figure(base,[40,36,9],{view,unit:'A',palette:'Viridis',renderMode:'capture',xyTicks:9,zTicks:7,xyStep:10,zStep:4},C.palettes,cache);
  const axes=view==='3d'?f.layout.scene:f.layout,z=axes[view==='3d'?'zaxis':view==='combined'?'yaxis2':'yaxis'];
  assert.equal(z.tickmode,'linear');assert.equal(z.dtick,4);assert.equal(z.tick0,0);
  const labels=[];for(let i=Math.ceil(z.range[0]/z.dtick);i<=Math.floor(z.range[1]/z.dtick);i++)labels.push(i*z.dtick);assert.deepEqual(labels,[-4,0,4]);assert.equal(axes.xaxis.dtick,10);
 }
 assert.equal(V.tickStep(-1),0);assert.equal(V.tickStep(.25),.25);
});
test('wide exported 3D scenes enlarge uniformly without modifying data or axis values',()=>{
 const opts={view:'3d',unit:'nm',palette:'Viridis',width:1460,height:650};const a=V.figure(base,[40,36,9],opts,C.palettes),b=V.figure(base,[40,36,9],{...opts,fitWidth:true},C.palettes);
 assert.deepEqual(a.data,b.data);for(const axis of ['x','y','z']){assert.ok(Math.abs(b.layout.scene.aspectratio[axis]-a.layout.scene.aspectratio[axis]*1.5)<1e-12);assert.deepEqual(b.layout.scene[axis+'axis'].range,a.layout.scene[axis+'axis'].range);}
});
