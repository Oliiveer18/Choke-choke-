(() => {
'use strict';
const $=id=>document.getElementById(id), notice=$('notice');
let renderer;
try {renderer=new THREE.WebGLRenderer({canvas:$('view'),antialias:true,alpha:false})}
catch {notice.textContent='3D NO DISPONIBLE · REINTENTAR';notice.onclick=()=>location.reload();return}
const T=THREE, scene=new T.Scene(), camera=new T.PerspectiveCamera(54,1,.4,125);
scene.background=new T.Color(0x76999e);
scene.fog=new T.Fog(0x76999e,45,68);
function resize(){
 const w=$('view').clientWidth,h=$('view').clientHeight;
 renderer.setPixelRatio(Math.min(2,devicePixelRatio,1600/h));
 renderer.setSize(w,h,false);camera.aspect=w/h;
 camera.fov=2*Math.atan(.386/Math.max(.43,camera.aspect))*180/Math.PI;camera.updateProjectionMatrix();
}
resize();addEventListener('resize',resize);
scene.add(new T.HemisphereLight(0xfffaff,0x9799cd,1.75));
const sun=new T.DirectionalLight(0xffebc3,2.38);
sun.position.set(-15,23,-16);sun.target.position.set(0,0,-8);
scene.add(sun,sun.target);sun.castShadow=true;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
Object.assign(sun.shadow.camera,{left:-19,right:19,top:21,bottom:-21,near:1,far:65});
sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.035;sun.shadow.bias=-.00025;
let seed=71;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const clamp=T.MathUtils.clamp, pi=Math.PI;
const matte=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
const gloss=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0x555966,shininess:28});
const unlit=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
// Batch each rigid part into a single geometry, retaining painted face colors.
let pos=[],col=[];
function tri(a,b,c,hex){
 const color=new T.Color(hex);
 pos.push(...a,...b,...c);
 for(let i=0;i<3;i++)col.push(color.r,color.g,color.b);
}
function quad(a,b,c,d,k){tri(a,b,c,k);tri(a,c,d,k)}
function solid(x,y,z,w,h,d,k,rz=0,rx=0,ry=0,geometry){
 const g=geometry||new T.BoxGeometry(w,h,d);
 g.rotateZ(rz);g.rotateX(rx);g.rotateY(ry);g.translate(x,y,z);
 const v=g.index?g.toNonIndexed():g;
 pos.push(...v.attributes.position.array);
 const color=new T.Color(k);
 for(let i=0;i<v.attributes.position.count;i++)col.push(color.r,color.g,color.b);
}
function finish(group,mat=matte,shadow=true){
 const g=new T.BufferGeometry();
 for(const [name,data] of [['position',pos],['color',col]])g.setAttribute(name,new T.Float32BufferAttribute(data,3));
 g.computeVertexNormals();pos=[];col=[];
 const mesh=new T.Mesh(g,mat);mesh.castShadow=shadow;mesh.receiveShadow=true;group.add(mesh);return mesh;
}
function texture(w,h,paint){
 const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h);
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapT=t.wrapS=T.RepeatWrapping;t.anisotropy=4;return t;
}
const contact=texture(128,128,c=>{
 const grad=c.createRadialGradient(64,64,20,64,64,64);
 grad.addColorStop(0,'#00091eff');grad.addColorStop(.65,'#000a20bb');grad.addColorStop(1,'#000a2000');
 c.fillStyle=grad;c.fillRect(0,0,128,128);
});
function plane(parent,w,l,x,y,z,material){
 const p=new T.Mesh(new T.PlaneGeometry(w,l),material);p.rotation.x=-pi/2;p.position.set(x,y,z);parent.add(p);p.receiveShadow=true;return p;
}
const black=0x141d2e, tire=0x0b1019, silver=0xacbed0,glass=0x163754;
function car(paint,van=false,hero=false){
 const group=new T.Group();
 // Transverse profiles describe the sill, shoulder and crown at each axle.
 function shell(rows,color){
 let prev;
 for(const [z,w,b,t] of rows){
 const ring=[[-w*.91,b,z],[-w,b+.12,z],[-w,t-.105,z],[-w*.83,t,z],[0,t+.036,z],[w*.83,t,z],[w,t-.105,z],[w,b+.12,z],[w*.91,b,z]];
 if(prev)for(let i=0;i<8;i++)quad(prev[i],prev[i+1],ring[i+1],ring[i],color);
 if(!prev||z===rows.at(-1)[0])for(let i=1;i<8;i++)tri(ring[0],ring[i],ring[i+1],color);
 prev=ring;
 }}
 shell([[-2.24,.78,.21,.65],[-1.95,.99,.15,.78],[-1.28,1.04,.15,.91],[-.65,.98,.15,.9],[.4,.98,.15,.91],[1.22,1.08,.15,1.01],[1.91,1.03,.15,.97],[2.17,.9,.22,.85]],paint);
 if(van){
 solid(0,1.29,.49,1.96,1.72,3.32,paint);
 solid(0,1.13,-1.23,1.84,.93,.8,glass,0,.24);
 for(let i=-3;i<=3;i++)solid(i*.235,2.16,.5,.055,.028,2.97,0xc0c7d0);
 solid(0,1.24,2.16,.025,1.74,.03,black);
 }else{
 shell([[-1.17,.86,.72,.925],[-.34,.73,.77,1.397],[.52,.72,.81,1.42],[1.51,.85,.82,1.015]],glass);
 shell([[-.38,.73,1.31,1.409],[.09,.75,1.32,1.46],[.54,.73,1.3,1.435]],paint);
 for(const side of [-1,1]){
 quad([side*.84,.97,1.54],[side*.73,1.45,.52],[side*.68,1.45,.52],[side*.61,1.03,1.54],paint);
 solid(side*.756,1.145,.32,.052,.505,.071,black,side*.18);
 quad([side*.87,.95,-1.15],[side*.75,1.429,-.34],[side*.68,1.429,-.34],[side*.79,.956,-1.15],paint);
 }
 }
 solid(0,.35,2.14,1.79,.27,.15,black);
 solid(0,.555,2.173,.44,.145,.035,0xf6f2dd);
 solid(0,.714,2.156,1.77,.164,.069,tire);
 solid(0,.176,0,1.93,.11,3.98,black);
 for(const side of [-1,1]){
 solid(side*1.061,1.01,-.74,.244,.134,.218,black,0,0,-side*.28);
 solid(side*1.076,1.068,-.74,.22,.07,.217,paint,0,0,-side*.28);
 solid(side*.99,.213,0,.074,.127,2.03,black);
 solid(side*.61,.306,2.23,.316,.114,.063,silver);
 solid(side*.61,.306,2.267,.257,.081,.013,tire);
 for(const z of [-1.4,1.407])for(const [r,x,k] of [[.382,.921,tire],[.267,1.05,silver],[.215,1.06,black],[.093,1.074,silver]]){
 solid(side*x,.387,z,0,0,0,k,pi/2,0,0,new T.CylinderGeometry(r,r,r>.3?.269:.026,16));
 }
 if(!van){
 solid(side*.55,.88,-1.65,.465,.067,.174,black,0,-.17);
 solid(side*.666,.786,-2.015,.423,.086,.16,0xe4faff,0,-.2,side*-.22);
 solid(side*.99,.811,.22,.042,.047,.224,black);
 }
 if(hero)solid(side*.581,1.105,1.867,.058,.33,.109,black,0,.25);
 }
 if(hero){
 for(const s of [-1,1]){
 const band=(z,h,x)=>[s*x,h,z];
 const rows=[[-2.2,.711],[-1.95,.832],[-1.28,.96],[-1.16,.957],[-.38,1.465],[.09,1.516],[.54,1.49],[1.51,1.061],[1.91,1.019],[2.16,.899]];
 for(let i of [0,1,2,4,5,7,8]){
 const [z,y]=rows[i],[z2,y2]=rows[i+1];
 quad(band(z,y,.035),band(z,y-.009,.233),band(z2,y2-.009,.233),band(z2,y2,.035),black);
 }
 }
 solid(0,1.262,1.87,1.965,.083,.192,black,0,.085);
 for(const s of [-1,1])solid(.965*s,1.256,1.87,.045,.147,.287,paint);
 for(let i=0;i<4;i++)solid(0,1.34-i*.086,.78+i*.2,1.19,.04,.083,black,0,.42);
 for(let i=-2;i<=2;i++)solid(i*.124,.213,2.198,.032,.154,.167,tire);
 }
 finish(group,gloss);
 for(const s of [-1,1]){
 solid(s*.578,.73,2.198,.569,.069,.023,0xff2642);
 solid(s*.816,.688,2.198,.09,.115,.024,0xff482e);
 solid(s*.579,.755,2.214,.532,.021,.014,0xffc0a3);
 if(van)solid(s*.913,.934,2.162,.097,.424,.04,0xdd1335);
 }
 finish(group,unlit,false);
 plane(group,3.46,6.53,0,.025,0,new T.MeshBasicMaterial({map:contact,transparent:true,depthWrite:false,opacity:.81}));
 scene.add(group);return group;
}
const player=car(0xffbb03,false,true);
const traffic=[car(0xf6f0dc,true),car(0xed3036),car(0x156ac5),car(0x27c6ac),car(0xff6436)];
const lanes=[-5.4,-1.8,1.8,5.4];
const road=texture(1024,2048,(c,w,h)=>{
 const pix=c.createImageData(w,h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 const i=(y*w+x)*4,u=Math.abs(((x-52+920)%230)-115);
 const k=rand()*21+rand()*12-16+Math.sin(x*.15)+Math.sin(x*.057)*2-9*Math.exp(-((u-51)**2)/220)-Math.max(0,43-Math.min(x,w-x))*.67;
 pix.data.set([67+k,74+k,87+k,255],i);
 }
 c.putImageData(pix,0,0);
 for(let i=0;i<1100;i++){
 c.fillStyle=i%2?'#ffffff08':'#09112710';c.fillRect(rand()*w,rand()*h,rand()*2,rand()*185);
 }
 for(let i=0;i<18;i++){
 let x=rand()*w,y=rand()*h;c.beginPath();c.moveTo(x,y);
 for(let j=0;j<20;j++)c.lineTo(x+=rand()*14-4,y+=rand()*14-6);
 c.strokeStyle='#171d313d';c.lineWidth=1.5;c.stroke();
 }
 for(const x of [282,512,742])for(let y=0;y<h;y+=512){
 c.fillStyle='#efeede';c.fillRect(x-5,y,10,190);
 c.fillStyle='#fff9bd';c.fillRect(x-4,y+205,8,6);
 }
 for(const x of [44,980]){c.fillStyle='#fff4c9';c.fillRect(x-5,0,10,h)}
 for(const x of [167,397,627,857]){
 c.fillStyle='#e3e3da99';c.fillRect(x-9,700,18,125);
 c.beginPath();c.moveTo(x,610);c.lineTo(x+45,728);c.lineTo(x,698);c.lineTo(x-45,728);c.fill();
 }
});
road.repeat.set(1,6);
plane(scene,16,192,0,0,-58,new T.MeshLambertMaterial({map:road}));
const water=texture(256,256,c=>{
 c.fillStyle='#16aabc';c.fillRect(0,0,256,256);
 for(let i=0;i<490;i++){c.fillStyle=i%4?'#098bb437':'#bbffef66';c.fillRect(rand()*256,rand()*256,rand()*22,rand()*2)}
});
water.repeat.set(7,12);plane(scene,260,320,0,-3,0,new T.MeshBasicMaterial({map:water}));
function palm(x,z,h){
 solid(x,h/2,z,0,0,0,0x966145,0,0,0,new T.CylinderGeometry(.13,.22,h,7));
 for(let i=0;i<14;i++){
 const a=i*2.39,l=1.9+rand()*1.7;
 function point(t,s){return [x+l*t*Math.cos(a)-s*Math.sin(a),h+Math.sin(t*pi)*.61-t*(i%3)*.51-Math.abs(s)*.47,z+l*t*Math.sin(a)+s*Math.cos(a)]}
 const green=[0x39814b,0x78a944,0x255847,0x589336][i%4];
 for(let j=0;j<9;j++){
 const t=j/9,w=.39*Math.sin(t*2.9);
 for(const s of [-1,1])quad(point(t,0),point(t+.09,0),point(t+.155,s*w*.86),point(t+.07,s*w),s===1?green:green+0x101307);
 }
 }
}
function section(n){
 const g=new T.Group();
 solid(-15,-.28,0,14,.5,16,0xc99469);
 for(const s of [-1,1]){
 solid(8.42*s,.1,0,1,.24,16,0xbab9ad);
 for(let j=0;j<8;j++){
 const z=j*2-7;
 solid(8.04*s,.32,z,.32,.61,1.992,j%4===0?0xf9a51e:0xd9d8c8);
 solid(8.08*s,.79,z,.137,.61,.112,0x506075);
 solid(7.958*s,.94,z,.095,.135,.194,0xff9a0f);
 }
 for(let i=0;i<8;i++){const z=i*2-7;solid(8*s,.78,z,.123,.23,2,0x67778c);
 solid(7.964*s,.887,z,.152,.055,2,0xd7e6ea);
 solid(7.964*s,.686,z,.159,.05,2,0xafbdc4);}
 }
 const s=n%2?1:-1;
 solid(s*8.46,2.9,-4,.122,5.8,.122,0x334456);
 solid(s*7.7,5.93,-4,1.64,.116,.122,0x48576a,-s*.2);
 solid(s*6.66,6.09,-4,.86,.161,.32,0x283546);
 solid(s*6.66,6,-4,.76,.063,.27,0xffedb5);
 for(let j=0;j<14;j++){
 const r=.47+rand()*.84;
 solid(-9.85-rand()*2,.46,rand()*16-8,0,0,0,[0x417941,0x85aa3d,0x387947][j%3],rand(),0,0,new T.DodecahedronGeometry(r));
 }
 palm(-10.2,2,4.4+n%3);
 if(n%2===0)palm(10.73,5,3.85);
 for(let j=0;j<10;j++)solid(9.6+rand()*1.1,-1.89,rand()*16-8,0,0,0,[0x966553,0xc69972,0x785348][j%3],rand(),rand(),0,new T.DodecahedronGeometry(1.05+rand()*.9));
 const mesh=finish(g);
 const attr=mesh.geometry.attributes.position;
 g.userData={attr,original:attr.array.slice(),dirty:false};
 scene.add(g);return g;
}
// Short independent steel panels bend in world space and reset only after recycling.
const sections=Array.from({length:7},(_,i)=>section(i));
const cones=[];
for(let i=0;i<6;i++){
 const cone=new T.Group();
 solid(0,.05,0,.54,.1,.54,black);
 for(const [y,r1,r2,h,k] of [[.23,.158,.22,.28,0xff5605],[.45,.112,.158,.16,0xfffce8],[.63,.055,.112,.2,0xff5605]]){
 solid(0,y,0,0,0,0,k,0,0,0,new T.CylinderGeometry(r1,r2,h,10));
 }
 finish(cone);scene.add(cone);cones.push(cone);
}
function dent(x,z){
 for(const g of sections){
 const local=z-g.position.z;
 if(Math.abs(local)>10)continue;
 const data=g.userData,v=data.attr,o=data.original;
 for(let i=0;i<v.count;i++){
 const px=o[3*i],py=o[3*i+1],pz=o[3*i+2];
 if(Math.abs(px-x)>.55||py<.61||py>1.16)continue;
 const f=Math.max(0,1-Math.abs(pz-local)/2.45);
 v.setX(i,px+Math.sign(x)*Math.min(.61,Math.abs(v.getX(i)-px)+.43*f));
 v.setY(i,Math.max(.41,v.getY(i)-.23*f));
 }
 v.needsUpdate=data.dirty=true;
 }
}
let distance=0,speed=33,vx=0,charge=1,shake=0,boost=0,paused=false,started=false;
player.position.x=-1.8;
traffic.forEach((v,i)=>v.position.set(lanes[[3,0,2,1,3][i]],0,[-10,-16,-24,-39,-53][i]));
const held=new Set();
function start(){if(!started){started=true;notice.textContent=''}}
function hold(key,yes){
 if(yes&&!paused){start();held.add(key)}else held.delete(key);
 $(key).classList.toggle('on',held.has(key));
}
for(const key of ['left','right','nitro']){
 const btn=$(key);
 btn.onpointerdown=e=>{btn.setPointerCapture(e.pointerId);hold(key,true)};
 btn.onlostpointercapture=btn.onpointercancel=btn.onpointerup=()=>hold(key,false);
}
function pause(){
 if(!started){start();return}
 paused=!paused;
 for(const k of held)hold(k,false);
 $('pause').textContent=paused?'▶':'Ⅱ';notice.textContent=paused?'CONTINUAR':'';
}
$('pause').onclick=pause;notice.onclick=()=>paused?pause():start();
const keys={ArrowLeft:'left',ArrowRight:'right',Space:'nitro',KeyA:'left',KeyD:'right'};
onkeydown=e=>{if(keys[e.code]){e.preventDefault();hold(keys[e.code],true)}if(e.code==='Escape'&&!e.repeat)pause()};
onkeyup=e=>{if(keys[e.code])hold(keys[e.code],false)};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&started&&!paused)pause()});
window.onblur=()=>{if(started&&!paused)pause()};
const sparks=new T.InstancedMesh(new T.BoxGeometry(.05,.06,.33),new T.MeshBasicMaterial({color:0xffbd31}),52);
sparks.frustumCulled=false;scene.add(sparks);
const debris=Array.from({length:52},()=>({life:0})),dummy=new T.Object3D();
let ptr=0;
function strike(x,z,sign){
 shake=.16;if(Math.abs(x)>7.5)dent(x,z);
 for(let i=0;i<18;i++)Object.assign(debris[ptr++%52],{x,y:.54,z,vx:sign*rand()*5,vy:1+rand()*5,vz:3+rand()*12,life:.14+rand()*.31});
}
function simulate(dt){
 const turbo=held.has('nitro')&&charge>0;
 charge=clamp(charge+(turbo?-.38:held.has('nitro')?0:.14)*dt,0,1);
 boost+=((turbo?1:0)-boost)*dt*6;
 speed+=((turbo?58:34)-speed)*dt*2;
 distance+=speed*dt;
 shake=Math.max(0,shake-dt);
 const steer=Number(held.has('right'))-Number(held.has('left'));
 vx+=(steer*10-vx)*dt*10;
 const p=player.position;p.x+=vx*dt;
 if(Math.abs(p.x)>6.86){
 const sign=Math.sign(p.x);p.x=sign*6.86;vx=-sign*2;
 if(!shake)strike(sign*7.83,0,-sign);
 speed=Math.max(14,speed-40*dt);
 }
 player.rotation.y=-vx*.022;player.rotation.z=vx*.006;
 traffic.forEach((car,i)=>{
 const q=car.position;
 q.z+=(speed-(car.userData.hit?7:15+i*1.6))*dt;
 if(car.userData.hit){
 q.x+=car.userData.slide*dt;car.rotation.y+=dt*car.userData.slide*.57;
 if(Math.abs(q.x)>6.86){const s=Math.sign(q.x);q.x=s*6.86;car.userData.slide*=-.23;strike(7.7*s,q.z,-s)}
 }else if(Math.abs(p.x-q.x)<2.02&&Math.abs(q.z)<4.34){
 const s=Math.sign(q.x-p.x)||1;car.userData.hit=true;car.userData.slide=s*(turbo?11:7);
 speed*=turbo ? .91 : .64;vx=-s*4;strike(q.x,q.z+2,s);
 }
 if(q.z>16){
 const far=Math.min(...traffic.map(v=>v.position.z));
 q.z=Math.min(-42,far-10-rand()*6);q.x=lanes[Math.floor(rand()*4)];
 car.rotation.y=0;car.userData.hit=false;
 }
 });
 for(const c of cones){
 const q=c.position,d=c.userData;
 if(!d.flying&&[player,...traffic].some(v=>Math.abs(v.position.x-q.x)<1.17&&Math.abs(v.position.z-q.z)<2.35)){
 d.flying=true;d.vy=4;d.vx=-Math.sign(q.x)*(3+rand()*3);
 }
 if(d.flying){
 q.x+=d.vx*dt;d.vx*=1-dt*1.65;
 q.y+=d.vy*dt;d.vy-=17*dt;
 if(q.y<.24&&d.vy<0){q.y=.24;d.vy*=-.39}
 c.rotation.z=Math.sign(d.vx)*Math.min(pi/2,Math.abs(c.rotation.z)+dt*7);c.rotation.y+=dt*d.vx;
 }
 }
 for(const a of debris)if(a.life>0){
 a.life-=dt;a.x+=a.vx*dt;a.y+=a.vy*dt;a.vy-=17*dt;a.z+=a.vz*dt;
 }
}
function draw(){
 let count=0;
 for(const a of debris)if(a.life>0){
 dummy.position.set(a.x,a.y,a.z);
 dummy.rotation.set(-a.vy*.08,a.vx*.085,0);dummy.updateMatrix();sparks.setMatrixAt(count++,dummy.matrix);
 }
 sparks.count=count;sparks.instanceMatrix.needsUpdate=true;
 road.offset.y=(distance%32)/32;water.offset.y=(distance%15)/15;
 sections.forEach((g,i)=>{
 const next=(i*16+distance)%112-87,d=g.userData;
 if(next<g.position.z&&d.dirty){d.attr.array.set(d.original);d.attr.needsUpdate=true;d.dirty=false}
 g.position.z=next;
 });
 cones.forEach((c,i)=>{
 const z=(distance+85-(i%3)*2.8-Math.floor(i/3)*47)%112-90;
 if(!c.userData.initial||z<c.position.z){
 c.position.set((i<3?1:-1)*(7.24-(i%3)*.28),0,z);
 c.rotation.set(0,0,0);c.userData={initial:true};
 }
 c.position.z=z;
 });
 const x=player.position.x*.37;
 camera.position.set(x+shake*(rand()-.5),18.35+boost*1.2,8.6+boost);
 camera.lookAt(x,0,-7.05-boost*2);
 $('speed').textContent=Math.round(speed*3.6);$('meters').textContent=Math.floor(distance)+' m';
 $('fuel').style.width=100*charge+'%';
 renderer.render(scene,camera);
}
let last=0;
function frame(now){
 let dt=Math.min(.09,(now-last)/1000);last=now;
 if(!paused&&started){
 while(dt>.000001){const step=Math.min(dt,1/90);simulate(step);dt-=step}
 draw();
 }
 requestAnimationFrame(frame);
}
notice.style.top='53%';notice.textContent='TOCA PARA CONDUCIR';
$('view').onwebglcontextlost=e=>{e.preventDefault();if(started&&!paused)pause();notice.textContent='RECUPERANDO 3D…'};
$('view').onwebglcontextrestored=()=>{draw();notice.textContent=paused?'CONTINUAR':started?'':'TOCA PARA CONDUCIR'};
addEventListener('resize',draw);
draw();requestAnimationFrame(frame);
})();
