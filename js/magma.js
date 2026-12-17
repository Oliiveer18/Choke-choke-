// Loader for the static, flat, tightly packed Blender export in art/magma.py.
async function loadMagma(T,travel){
 const response=await fetch('assets/magma.glb?v=m1');
 if(!response.ok)throw Error('MAGMA '+response.status);
 const buffer=await response.arrayBuffer(),head=new DataView(buffer);
 if(head.getUint32(0,true)!==0x46546c67)throw Error('GLB');
 const end=20+head.getUint32(12,true);
 const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,end-20)));
 function attribute(i){
  const a=doc.accessors[i],b=doc.bufferViews[a.bufferView];
  const Type={5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType];
  const n=a.type==='VEC3'?3:1;
  if(!Type||b.byteStride||a.sparse)throw Error('Formato de malla');
  return new T.BufferAttribute(new Type(buffer,end+8+(b.byteOffset||0)+(a.byteOffset||0),n*a.count),n);
 }
 const materials=doc.materials.map(({name,pbrMetallicRoughness:p})=>{
  const color=new T.Color().fromArray(p.baseColorFactor);
  if(name==='Lava'||name==='Ice')return new T.MeshBasicMaterial({color,side:T.DoubleSide});
  const m=new T.MeshPhongMaterial({color,side:T.DoubleSide,shininess:56,specular:name==='Rubber'?0x141414:0x595450});
  if(['Caldera','Obsidian','Titanium'].includes(name)){
   m.customProgramCacheKey=()=>name;
   m.onBeforeCompile=shader=>{
    shader.uniforms.uTravel=travel;
    shader.fragmentShader='uniform float uTravel;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 R=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
    float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
    float streak=smoothstep(.72,.99,cos(R.x*5.+R.z*3.+sin(.22*uTravel)*.48));
    float horizon=smoothstep(-.15,.22,R.y);
    vec3 env=mix(vec3(.055,.041,.045),mix(vec3(1.,.79,.57),vec3(.20,.42,.71),smoothstep(.0,.8,R.y)),horizon);
    env+=streak*vec3(.32,.33,.31)*horizon;
    ${name==='Obsidian'?'outgoingLight=vec3(.006,.014,.025)+env*(.13+.34*edge+.055*streak);':'outgoingLight*=.88;outgoingLight+=env*(.038+.28*edge+.09*streak);'}
    #include <opaque_fragment>`);
   };
  }
  return m;
 });
 const model=new T.Group();
 for(const node of doc.nodes){
  const part=new T.Group();part.name=node.name;
  if(node.translation)part.position.fromArray(node.translation);
  for(const p of doc.meshes[node.mesh].primitives){
   const geom=new T.BufferGeometry();
   geom.setAttribute('position',attribute(p.attributes.POSITION));
   geom.setAttribute('normal',attribute(p.attributes.NORMAL));
   geom.setIndex(attribute(p.indices));
   const mesh=new T.Mesh(geom,materials[p.material]);
   mesh.castShadow=node.name==='MAGMA';mesh.receiveShadow=true;part.add(mesh);
  }
  model.add(part);
 }
 return model;
}
