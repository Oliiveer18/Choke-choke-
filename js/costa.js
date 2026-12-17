(() => {
'use strict';
const $=id=>document.getElementById(id), notice=$('notice');
let renderer;
try {renderer=new THREE.WebGLRenderer({canvas:$('view'),antialias:true,alpha:false})}
catch {notice.textContent='3D NO DISPONIBLE · REINTENTAR';notice.onclick=()=>location.reload();return}
const T=THREE, scene=new T.Scene(), camera=new T.PerspectiveCamera(54,1,.4,125);
scene.background=new T.Color(0xf3d7ad);
scene.fog=new T.Fog(0xf3d7ad,41,85);
function resize(){
 const w=$('view').clientWidth,h=$('view').clientHeight;
 renderer.setPixelRatio(Math.min(2,devicePixelRatio,1600/h));
 renderer.setSize(w,h,false);camera.aspect=w/h;
 camera.fov=2*Math.atan(.386/Math.max(.43,camera.aspect))*180/Math.PI;camera.updateProjectionMatrix();
}
resize();addEventListener('resize',resize);
scene.add(new T.HemisphereLight(0xd3e5ff,0xa68792,1.82));
const sun=new T.DirectionalLight(0xffe1b4,3.45);
sun.position.set(-24,18,-23);sun.target.position.set(0,0,-8);
scene.add(sun,sun.target);sun.castShadow=true;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
Object.assign(sun.shadow.camera,{left:-19,right:19,top:21,bottom:-21,near:1,far:65});
sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.035;sun.shadow.bias=-.00025;
let seed=71;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const clamp=T.MathUtils.clamp, pi=Math.PI;
const matte=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
const gloss=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0x555966,shininess:28});
// Analytic sky reflection. The sky band rolls over the crown as the car steers.
const travel={value:0};
gloss.onBeforeCompile=shader=>{
 shader.uniforms.uTravel=travel;
 shader.vertexShader='varying vec3 localP;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n localP=position;');
 shader.fragmentShader='varying vec3 localP; uniform float uTravel;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
 vec3 n=normalize(normal);
 vec3 r=inverseTransformDirection(reflect(-normalize(vViewPosition),n),viewMatrix);
 float glass=1.-smoothstep(.006,.025,length(diffuseColor.rgb-vec3(.0097,.0409,.0976)));
 float paint=step(.16,max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b));
 float edge=pow(1.-clamp(dot(n,normalize(vViewPosition)),0.,1.),2.);
 float stripe=localP.x*.72+localP.z*.41+r.x*2.+r.z+.15*sin(uTravel*.38);
 float band=smoothstep(.62,.99,cos(stripe*3.1));
 vec3 sky=mix(vec3(.065,.13,.21),vec3(.69,.85,.98),smoothstep(.15,.98,r.y));
 float shine=pow(max(0.,dot(r,normalize(vec3(-.72,.56,-.56)))),20.);
 outgoingLight*=.79+.2*smoothstep(.15,1.13,localP.y);
 outgoingLight+=sky*(.035+.16*edge+.08*band)*paint;
 outgoingLight=mix(outgoingLight,sky*(.19+.44*band+.4*edge),glass*.74);
 outgoingLight+=vec3(1.,.79,.43)*shine*(.4+paint);
 #include <opaque_fragment>`);
};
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
// Painted coastal horizon behind the real-time foreground.
const sky=texture(1024,512,(c,w,h)=>{
 const haze=c.createLinearGradient(0,0,0,h);
 for(const [p,color] of [[0,'#3b719d'],[.355,'#80b3c4'],[.47,'#ffdea2'],[.5,'#f9b979'],[1,'#589ca4']])haze.addColorStop(p,color);
 c.fillStyle=haze;c.fillRect(0,0,w,h);
 for(let layer=0;layer<3;layer++){
 c.fillStyle=['#b58d81','#917778','#ad8577'][layer];
 c.beginPath();c.moveTo(0,h);
 for(let i=0;i<=w;i++){
 const a=i/w*2*pi;
 const y=247+layer*12+21*Math.sin(a*4+layer)+9*Math.sin(a*11+layer)+4*Math.cos(a*34)+Math.cos(a*88)*2;
 c.lineTo(i,y);
 }
 c.lineTo(w,h);c.fill();
 }
});
const backdrop=new T.Mesh(new T.SphereGeometry(102,40,22),new T.MeshBasicMaterial({map:sky,side:T.BackSide,fog:false,depthWrite:false}));
scene.add(backdrop);

const contact=texture(128,128,c=>{
 const grad=c.createRadialGradient(64,64,20,64,64,64);
 grad.addColorStop(0,'#00091eff');grad.addColorStop(.65,'#000a20bb');grad.addColorStop(1,'#000a2000');
 c.fillStyle=grad;c.fillRect(0,0,128,128);
});
function plane(parent,w,l,x,y,z,material){
 const p=new T.Mesh(new T.PlaneGeometry(w,l),material);p.rotation.x=-pi/2;p.position.set(x,y,z);parent.add(p);p.receiveShadow=true;return p;
}
const black=0x141d2e, tire=0x0b1019, silver=0xacbed0,glass=0x193958;
function car(paint,van=false,hero=false,style=0){
 const group=new T.Group();
 // Transverse profiles describe the sill, shoulder and crown at each axle.
 function shell(rows,color){
 let prev;
 for(const [z,w,b,t] of rows){
 const half=[[.88,b],[.97,b+.06],[1,b+.13],[1,t-.155],[.982,t-.096],[.94,t-.043],[.83,t],[.56,t+.019],[.29,t+.032]];
 const ring=[...half.map(([a,y])=>[-a*w,y,z]),[0,t+.041,z],...half.reverse().map(([a,y])=>[a*w,y,z])];
 if(prev)for(let i=0;i<ring.length-1;i++)quad(prev[i],prev[i+1],ring[i+1],ring[i],color);
 if(!prev||z===rows.at(-1)[0])for(let i=1;i<ring.length-1;i++)tri(ring[0],ring[i],ring[i+1],color);
 prev=ring;
 }}
 shell([[-2.29,.55,.215,.625],[-2.235,.814,.19,.68],[-1.95,.99,.15,.78],[-1.28,1.04,.15,.91],[-.65,.98,.15,.9],[.4,.98,.15,.91],[1.22,1.08,.15,1.01],[1.91,1.03,.15,.97],[2.11,.962,.18,.89],[2.17,.84,.22,.85]],paint);
 if(van){
 solid(0,1.29,.49,1.96,1.72,3.32,paint);
 solid(0,1.13,-1.23,1.84,.93,.8,glass,0,.24);
 for(let i=-3;i<=3;i++)solid(i*.235,2.16,.5,.055,.028,2.97,0xc0c7d0);
 solid(0,1.24,2.16,.025,1.74,.03,black);
 }else{
 if(style===2||style===3){
 const high=style===2?1.64:1.52;
 shell([[-1.22,.87,.7,.98],[-.44,.795,.78,high],[1.26,.81,.81,high],[1.96,.89,.82,1.02]],glass);
 shell([[-.47,.8,high-.12,high+.022],[.28,.84,high-.1,high+.069],[1.24,.83,high-.12,high+.042]],paint);
 for(const side of [-1,1]){
 solid(side*.84,1.16,.33,.06,.65,.116,black);
 solid(side*.818,1.31,1.26,.097,.625,.166,paint);
 if(style===2)solid(side*.608,high+.114,.385,.066,.059,1.65,black);
 }
 solid(0,high+.028,1.335,1.59,.07,.224,paint);
 }else{
 shell([[-1.17,.86,.72,.925],[-.34,.73,.77,1.397],[.52,.72,.81,1.42],[1.51,.85,.82,1.015]],glass);
 shell([[-.38,.73,1.31,1.409],[.09,.75,1.32,1.46],[.54,.73,1.3,1.435]],paint);
 for(const side of [-1,1]){
 quad([side*.84,.97,1.54],[side*.73,1.45,.52],[side*.68,1.45,.52],[side*.61,1.03,1.54],paint);
 solid(side*.756,1.145,.32,.052,.505,.071,black,side*.18);
 quad([side*.87,.95,-1.15],[side*.75,1.429,-.34],[side*.68,1.429,-.34],[side*.79,.956,-1.15],paint);
 }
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
 for(let i=0;i<4;i++)solid(0,1.384-i*.086,.78+i*.2,1.19,.024,.049,tire,0,.42);
 for(let i=-2;i<=2;i++)solid(i*.124,.213,2.198,.032,.154,.167,tire);
 }
 if(hero){
 for(const side of [-1,1]){
 solid(side*.87,.96,1.446,.118,.049,.46,paint,0,.065);
 solid(side*.871,.455,2.175,.183,.053,.041,0xe52316);
 solid(side*.55,.833,-1.69,.359,.04,.109,tire,0,-.17);
 }
 }
 finish(group,gloss);
 for(const s of [-1,1]){
 solid(s*.578,.73,2.198,.569,.102,.023,0xff1839);
 solid(s*.866,.801,2.128,.23,.093,.092,0xff283a,0,0,-s*.55);
 if(hero)solid(s*.349,1.257,1.974,.665,.038,.023,0xff3621);
 solid(s*.816,.688,2.198,.09,.115,.024,0xff482e);
 solid(s*.579,.755,2.214,.532,.021,.014,0xffc0a3);
 if(van)solid(s*.913,.934,2.162,.097,.424,.04,0xdd1335);
 }
 finish(group,unlit,false);
 plane(group,3.46,6.53,0,.025,0,new T.MeshBasicMaterial({map:contact,transparent:true,depthWrite:false,opacity:.81}));
 scene.add(group);return group;
}
// Shared, bounded tyre ribbons. Endpoints are stored in road coordinates.
const strips=100, trailGeo=new T.BufferGeometry(),trailPos=new T.BufferAttribute(new Float32Array(strips*18),3);
trailGeo.setAttribute('position',trailPos.setUsage(T.DynamicDrawUsage));
const tyres=new T.Mesh(trailGeo,new T.MeshBasicMaterial({color:0x15141c,side:T.DoubleSide,transparent:true,opacity:.46,depthWrite:false}));
tyres.frustumCulled=false;scene.add(tyres);
let cursor=0;
function tracks(v,active){
 const u=v.userData;
 if(!active){u.trace=null;return}
 const a=v.rotation.y,x=v.position.x+Math.sin(a)*1.32,z=v.position.z+Math.cos(a)*1.32-distance;
 const back=u.trace;
 if(back&&Math.hypot(x-back.x,z-back.z)<.33)return;
 u.trace={x,z,a};
 if(!back)return;
 for(const side of [-.79,.79]){
 const index=cursor++%strips*6;
 for(let j=0;j<6;j++){
 const src=j===0||j===1||j===3?back:u.trace;
 const w=side+(j===1||j===2||j===4 ? .092:-.092);
 trailPos.setXYZ(index+j,src.x+Math.cos(src.a)*w,.019,src.z-Math.sin(src.a)*w);
 }
 }
 trailGeo.setDrawRange(0,Math.min(cursor,strips)*6);
 trailPos.needsUpdate=true;
}
trailGeo.setDrawRange(0,0);
const player=new T.Group();scene.add(player);
const wheels=[];
let launch=0,ready=false;
plane(player,3.8,6.98,0,.048,0,new T.MeshBasicMaterial({map:contact,transparent:true,opacity:.93,depthWrite:false}));
const traffic=[car(0xf6f0dc,true),car(0xd62832,false,false,1),car(0x235996,false,false,2),car(0x208576,false,false,3),car(0xf46d32)];
traffic[1].scale.set(.94,.96,.93);
traffic[2].scale.set(1.05,1.08,1.08);
traffic[3].scale.set(.9,1,.84);
traffic[4].scale.set(.96,.91,1.03);
const lanes=[-5.4,-1.8,1.8,5.4];
const road=texture(1024,2048,(c,w,h)=>{
 const pix=c.createImageData(w,h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 const i=(y*w+x)*4,u=Math.abs(((x-52+920)%230)-115);
 const k=rand()*33+rand()*23-28+Math.sin(x*.15)+Math.sin(x*.057)*2-13*Math.exp(-((u-51)**2)/410)-Math.max(0,93-Math.min(x,w-x))*.37;
 pix.data[i]=83+k;pix.data[i+1]=83+k;pix.data[i+2]=87+k;pix.data[i+3]=255;
 }
 c.putImageData(pix,0,0);
 for(let i=0;i<320;i++){
 const x=rand()*w,y=rand()*h,r=10+rand()*122;
 const grad=c.createRadialGradient(x,y,0,x,y,r);
 grad.addColorStop(0,i%2?'#121b3421':'#ffe2ac13');grad.addColorStop(1,'#59595900');
 c.fillStyle=grad;c.fillRect(x-r,y-r,2*r,2*r);
 }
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
 for(const x of [397,627]){
 c.fillStyle='#e3e3da99';c.fillRect(x-9,700,18,125);
 c.beginPath();c.moveTo(x,610);c.lineTo(x+45,728);c.lineTo(x,698);c.lineTo(x-45,728);c.fill();
 }
for(const side of [0,1]){
 c.save();if(side){c.translate(w,0);c.scale(-1,1)}
 for(let i=0;i<64;i++){c.fillStyle='#2627357a';c.fillRect(12,i*32,23,9)}
 for(let i=0;i<900;i++){c.fillStyle=i%2?'#36252555':'#f3d9ac42';c.fillRect(rand()**2*99,rand()*h,rand()*4,rand()*5)}
 c.restore();
 }
 for(let i=0;i<19000;i++){c.fillStyle='#28263939';c.fillRect(rand()*w,rand()*h,1+rand()*3,rand()*6)}
 for(const x of [122,225]){
 c.beginPath();c.moveTo(x,1060);c.bezierCurveTo(x-3,1320,x+115,1360,x+121,1760);
 c.strokeStyle='#141b2d1f';c.lineWidth=11;c.stroke();c.strokeStyle='#22233749';c.lineWidth=3;c.stroke();
 }
});
road.repeat.set(1,6);
const asphalt=new T.MeshPhongMaterial({map:road,specular:0x383432,shininess:9});
plane(scene,16,192,0,0,-58,asphalt);
const water=texture(256,256,c=>{
 c.fillStyle='#188f9a';c.fillRect(0,0,256,256);
 for(let i=0;i<490;i++){c.fillStyle=i%4?'#098bb437':'#bbffef66';c.fillRect(rand()*256,rand()*256,rand()*22,rand()*2)}
});
water.repeat.set(16,24);
const ocean=new T.MeshBasicMaterial({map:water});
ocean.onBeforeCompile=shader=>{
 shader.uniforms.uTravel=travel;
 shader.fragmentShader='uniform float uTravel;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
 float x=(vMapUv.x-8.)*16.25;
 float z=vMapUv.y*6.28318;
 float wave=sin(z*3.+x*.8)+.39*sin(z*9.+x*2.7)+.21*sin(z*17.-x*3.);
 float depth=smoothstep(10.,19.,x+wave);
 outgoingLight=mix(outgoingLight*vec3(1.6,1.7,1.34),outgoingLight*vec3(.48,.62,.94),depth);
 float foam=abs(x-11.8+.69*wave+.24*sin(uTravel*.16));
 outgoingLight+=vec3(.61,.74,.72)*(1.-smoothstep(.04,.66,foam));
 #include <opaque_fragment>`);
};
plane(scene,260,320,0,-3,0,ocean);
// A crown is made from curved ribs with alternating tapered leaflets.
function palm(x,z,h){
 const lean=rand()*1.5-.85;
 for(let i=0;i<5;i++){
 const a=i/5,b=(i+1)/5,dx=lean*(b*b-a*a);
 solid(x+lean*(b*b+a*a)/2,h*(a+b)/2,z,0,0,0,i%2?0x865437:0x72503a,-Math.atan2(dx,h/5),0,0,new T.CylinderGeometry(.13+.09*(1-b),.154+.09*(1-a),Math.hypot(dx,h/5)+.01,8));
 }
 x+=lean;
 const dir=rand()*6.28;
 for(let i=0;i<14;i++){
 const a=dir+i*2.399,l=1.64+i*.099+rand()*.63,fall=i*.14-.87;
 const cx=Math.cos(a),sz=Math.sin(a),sweep=rand()-.5;
 function point(t,w,drop=0){
 const off=w+sweep*t*t;
 return [x+l*t*cx-off*sz,h+t*(2.5-fall)-2.5*t*t-drop,z+l*t*sz+off*cx];
 }
 const k=[0x40804b,0x8cad40,0x639f45,0x388151,0xabba48][i%5];
 for(let j=0;j<13;j++){
 const t=j/13,w=(.31+rand()*.19)*Math.pow(Math.sin((t+.04)*pi),.68);
 const root=point(t,0),tip=point(t+1/13,0);
 for(const side of [-1,1]){
 const tone=side===1?k:k-0x121808;
 const end=point(t+.14,side*w,w*.61);
 tri(root,tip,end,tone);
 tri(root,end,point(t+.064,w*side*.78,w*.32),tone+0x071002);
 }
 }
 }
}
// Layered, alpha-tested individual leaf sprays cover the bank without a draw call per shrub.
const leaves=texture(512,512,c=>{
 for(let layer=0;layer<5;layer++){
 const r=194-layer*24;
 for(let j=0;j<165;j++){
 const a=rand()*pi*2,d=Math.sqrt(rand())*r;
 const x=256+d*Math.cos(a)-layer*6,y=256+d*Math.sin(a)-layer*6;
 const hue=74+rand()*53,L=19+layer*6+rand()*10;
 for(let m=0;m<6;m++){
 const rot=m*1.04+rand()*.4,size=9+rand()*19;
 c.fillStyle='hsl('+hue+',42%,'+(L+m*1.5)+'%)';
 c.beginPath();c.ellipse(x+Math.cos(rot)*size*.62,y+Math.sin(rot)*size*.62,size,size*.4,rot,0,pi*2);c.fill();
 }
 }
 }
});
const bushMat=new T.MeshLambertMaterial({map:leaves,side:T.DoubleSide,alphaTest:.47,vertexColors:true});
function bushBank(g,n){
 const uv=[];
 for(let i=0;i<58;i++){
 const x=-9.2-rand()*5.6,z=rand()*16-8,r=.4+rand()**2*1.5;
 const k=[0xb6d486,0xeffc98,0x79b08e,0xffdb83][(i+n)%4];
 for(let j=0;j<4;j++){
 const a=j*2.4+i,tilt=j===3?.17:1.13;
 function corner(u,v){
 const dx=r*u,dy=r*v*Math.cos(tilt);
 return [x+dx*Math.cos(a)-dy*Math.sin(a),r*(.58+v*Math.sin(tilt)),z+dx*Math.sin(a)+dy*Math.cos(a)];
 }
 quad(corner(-1,-1),corner(1,-1),corner(1,1),corner(-1,1),k);
 uv.push(0,0,1,0,1,1,0,0,1,1,0,1);
 }
 }
 finish(g,bushMat).geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
}
function section(n){
 const g=new T.Group();
 solid(-15,-.28,0,14,.5,16,0x755a41);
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
 const railEnd=pos.length/3;
 const s=n%2?1:-1;
 solid(s*8.46,2.9,-4,.122,5.8,.122,0x334456);
 solid(s*7.7,5.93,-4,1.64,.116,.122,0x48576a,-s*.2);
 solid(s*6.66,6.09,-4,.86,.161,.32,0x283546);
 solid(s*6.66,6,-4,.76,.063,.27,0xffedb5);
 for(let j=0;j<29;j++){
 const r=.5+rand()*1.7;
 solid(-12-rand()*6,.13+rand()*.72,rand()*16-8,0,0,0,[0x634737,0xb7764b,0x91503e][j%3],rand(),rand(),0,new T.DodecahedronGeometry(r));
 }
 palm(-10.2-rand(),rand()*10-5,4.1+rand()*2.9);
 if(n%3===0)palm(-11.63,6,3.8);
 if(n%2===0)palm(9.54,rand()*10-6,3.5+rand()*1.33);
 for(let j=0;j<23;j++){
 const r=.36+rand()*1.52;
 solid(9.1+rand()*1.74,-2.16,rand()*16-8,0,0,0,[0x745143,0xcca875,0x91685a,0x614946][j%4],rand(),rand(),0,new T.IcosahedronGeometry(r,1));
 }
 const mesh=finish(g);
 const attr=mesh.geometry.attributes.position;
 g.userData={railEnd,attr,original:attr.array.slice(0,railEnd*3),dirty:false};
 bushBank(g,n);scene.add(g);return g;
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
 for(let i=0;i<data.railEnd;i++){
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
traffic.forEach((v,i)=>v.position.set(lanes[[3,0,2,1,3][i]],0,[-24,-16,-32,-48,-62][i]));
const held=new Set();
function start(){
 if(!ready||started)return;
 started=true;notice.textContent='';document.body.classList.remove('garage');
}
$('go').onclick=start;
function hold(key,yes){
 if(ready&&yes&&!paused){start();held.add(key)}else held.delete(key);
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
 // Damp yaw and load transfer separately from input.
 const follow=1-Math.exp(-dt*13);
 player.rotation.y+=(-vx*.023-player.rotation.y)*follow;
 player.rotation.z+=((steer*10-vx)*.009+vx*.003-player.rotation.z)*follow;
 player.rotation.x+=(((turbo?58:34)-speed)*.0016-player.rotation.x)*follow;
 player.position.y=.006*Math.sin(distance*1.1)+.009*Math.sin(distance*.57);
 tracks(player,Math.abs(steer*10-vx)>6||shake>.02);
 traffic.forEach((car,i)=>{
 const q=car.position;
 let cruise=15+i*1.6;
 // Match the slower vehicle ahead before the two bumpers touch.
 if(!car.userData.hit)for(const other of traffic){
 const gap=q.z-other.position.z;
 if(gap>0&&gap<10&&Math.abs(q.x-other.position.x)<2.06&&!other.userData.hit)
 cruise=Math.min(cruise,Math.max(0,(gap-5.3)*4));
 }
 q.z+=(speed-(car.userData.hit?7:cruise))*dt;
 if(car.userData.hit){
 q.x+=car.userData.slide*dt;car.rotation.y+=dt*car.userData.slide*.57;
 if(Math.abs(q.x)>6.86){const s=Math.sign(q.x);q.x=s*6.86;car.userData.slide*=-.23;strike(7.7*s,q.z,-s)}
 }else if(Math.abs(p.x-q.x)<1.01*(1+car.scale.x)&&Math.abs(q.z)<2.17*(1+car.scale.z)){
 const s=Math.sign(q.x-p.x)||1;car.userData.hit=true;car.userData.slide=s*(turbo?11:7);
 speed*=turbo ? .91 : .64;vx=-s*4;strike(q.x,q.z+2,s);
 }
 tracks(car,car.userData.hit&&Math.abs(car.userData.slide)>1);
 if(q.z>16){
 car.userData.trace=null;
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
 tyres.position.z=distance;
 road.offset.y=(distance%32)/32;water.offset.y=(distance%320)*24/320;travel.value=distance%(100*pi);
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
 for(const wheel of wheels){
 wheel.rotation.order='YXZ';
 wheel.rotation.x=-(distance/.395)%(2*pi);
 if(wheel.name.startsWith('Front'))wheel.rotation.y=-vx*.023;
 }
 const x=player.position.x*.46+vx*.021;
 backdrop.visible=launch<1;
 const f=launch*launch*(3-2*launch);
 const px=player.position.x;
 camera.position.set(x+shake*(rand()-.5),15.6+boost*1.55,9.35+boost);
 camera.position.lerp(new T.Vector3(px-4.28,4.25,5.67),1-f);
 camera.lookAt(T.MathUtils.lerp(px,x,f),.84*(1-f),T.MathUtils.lerp(0,-6.35-boost*2,f));
 $('speed').textContent=Math.round(speed*3.6*launch);$('meters').textContent=Math.floor(distance)+' m';
 $('fuel').style.width=100*charge+'%';
 renderer.render(scene,camera);
}
let last=0;
function frame(now){
 let dt=Math.min(.09,(now-last)/1000);last=now;
 if(!paused&&started){
 if(launch<1){launch=Math.min(1,launch+dt*1.7);dt=0}
 while(dt>.000001){const step=Math.min(dt,1/90);simulate(step);dt-=step}
 draw();
 }
 requestAnimationFrame(frame);
}
loadMagma(T,travel).then(model=>{
 player.add(model);wheels.push(...model.children.filter(part=>part.name!=='MAGMA'));
}).catch(error=>{
 console.warn('Modelo provisional',error);
 const fallback=car(0xffaf00,false,true);player.add(fallback);
 $('model').textContent='COSTA 01';
}).then(()=>{
 ready=true;notice.textContent='';$('go').disabled=false;draw();
});
$('view').onwebglcontextlost=e=>{e.preventDefault();if(started&&!paused)pause();notice.textContent='RECUPERANDO 3D…'};
$('view').onwebglcontextrestored=()=>{draw();notice.textContent=paused?'CONTINUAR':''};
addEventListener('resize',draw);
requestAnimationFrame(frame);
})();
