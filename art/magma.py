"""Run from repository root with blender -b --python art/magma.py"""
import bpy as b, bmesh, math, os
from math import sin,cos,pi,sqrt
from mathutils import Vector
b.ops.wm.read_factory_settings(use_empty=True)
def material(name,rgb,m=0,r=.4):
 a=b.data.materials.new(name); a.use_nodes=True
 p=a.node_tree.nodes.get('Principled BSDF')
 p.inputs['Base Color'].default_value=(*rgb,1);p.inputs['Metallic'].default_value=m;p.inputs['Roughness'].default_value=r
 a.diffuse_color=(*rgb,1)
 return a
gold=material('Caldera',(1,.455,.004),.34,.26)
black=material('Basalt',(.012,.017,.024),.34,.37)
glass=material('Obsidian',(.012,.031,.053),.52,.14)
rim=material('Titanium',(.42,.48,.54),.77,.25)
red=material('Lava',(1,.007,.012))
white=material('Ice',(.78,.89,1))
rubber=material('Rubber',(.011,.013,.017),0,.76)
# Design coordinates X across, Y up, Z towards rear.
def v(p):return Vector((p[0],-p[2],p[1]))
parts=[]
def add(name,mat,verts,faces,smooth=False,bev=0):
 me=b.data.meshes.new(name); me.from_pydata([v(q) for q in verts],[],faces);me.update()
 bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(me);bm.free()
 o=b.data.objects.new(name,me);b.context.collection.objects.link(o);me.materials.append(mat)
 for p in me.polygons:p.use_smooth=smooth
 if bev:
  mod=o.modifiers.new('Fillet','BEVEL');mod.segments=2;mod.width=bev;mod.harden_normals=True
 parts.append(o);return o
def loft(name,mat,rows,smooth=True,bev=0):
 n=len(rows[0]);f=[(i+j,i+(j+1)%n,i+(j+1)%n+n,i+j+n) for i in range(0,(len(rows)-1)*n,n) for j in range(n)]
 f.extend([tuple(range(n)),tuple(range(n*(len(rows)-1),n*len(rows)))])
 return add(name,mat,sum(rows,[]),f,smooth,bev)
def slab(name,mat,outline,axis,at,depth,bev=.008):
 def put(a,c,d):return [(d,a,c),(a,d,c),(a,c,d)][axis]
 return loft(name,mat,[[put(x,y,a) for x,y in outline] for a in (at-depth/2,at+depth/2)],False,bev)
def box(mat,x,y,z,w,h,d,be=.008):
 slab('Detail',mat,[(x-w/2,y-h/2),(x+w/2,y-h/2),(x+w/2,y+h/2),(x-w/2,y+h/2)],2,z,d,be)
def tube(mat,path,r=.013,n=7):
 rows=[]
 for i,p in enumerate(path):
  a=Vector(path[min(i+1,len(path)-1)])-Vector(path[max(0,i-1)])
  q=a.orthogonal().normalized();k=a.cross(q).normalized()
  rows.append([Vector(p)+r*(q*cos(j*2*pi/n)+k*sin(j*2*pi/n)) for j in range(n)])
 loft('Trim',mat,rows)
def cyl(mat,p,r,d,axis=0,n=28):
 slab('Rotary',mat,[(p[(axis+1)%3]+r*cos(j*2*pi/n),p[(axis+2)%3]+r*sin(j*2*pi/n)) for j in range(n)],axis,p[axis],d,0)
def combine(name,origin=(0,0,0)):
 b.ops.object.select_all(action='DESELECT')
 for o in parts:o.select_set(True)
 b.context.view_layer.objects.active=parts[0];b.ops.object.convert(target='MESH');b.ops.object.join()
 o=b.context.object;o.name=name;b.context.scene.cursor.location=v(origin);b.ops.object.origin_set(type='ORIGIN_CURSOR')
 parts.clear()
# Continually varying shoulder profile and swept wheel openings.
axles=(-1.405,1.39)
profiles=[(-2.31,.73,.676),(-2.25,.913,.736),(-2.03,1.012,.808),(-1.54,1.061,.885),(-.98,.989,.92),(-.52,.975,.932),(.28,.984,.956),(.89,1.054,1.006),(1.44,1.109,1.049),(1.88,1.086,1.035),(2.18,1.034,.962),(2.245,.96,.92)]
def sample(z):
 for (a,w,h),(c,u,j) in zip(profiles,profiles[1:]):
  if z<=c+.00001:
   t=(z-a)/(c-a);return w+(u-w)*t,h+(j-h)*t
rows=[]
for z in sorted(set([p[0] for p in profiles]+[a+.451*cos(i*pi/20) for a in axles for i in range(21)])):
 w,h=sample(z);delta=min(abs(z-a) for a in axles)
 arch=delta<=.4509
 low=.39+sqrt(max(0,.451**2-delta**2)) if arch else .172
 peak=h+.092*math.exp(-((z+1.4)/.57)**2)+.052*math.exp(-((z-1.42)/.51)**2)
 side=[(.71,.165),(.72,low),(.95*w,low),(.994*w,low+.016),(w,low+(peak-low)*.52),(w,peak-.098),(.98*w,peak-.038),(.913*w,peak),(.789*w,h+.009),(.60*w,h),(.49*w,h+.023),(.42*w,h+.049),(.3*w,h+.054)]
 rows.append([(-x,y,z) for x,y in side]+[(0,h+.062,z)]+[(x,y,z) for x,y in reversed(side)])
loft('Monocoque',gold,rows)
# Glass canopy with swept C-pillars and twin roof rails.
def canopy(mat,profiles):
 rows=[]
 for z,w,h,base in profiles:
  half=[(w,base),(w*.995,base+.027),(w*.884,h-.058),(w*.84,h-.016),(w*.735,h)]
  rows.append([(-x,y,z) for x,y in half]+[(0,h+.043,z)]+[(x,y,z) for x,y in reversed(half)])
 loft('Canopy',mat,rows)
canopy(glass,[(-1.06,.841,1.02,.918),(-.98,.86,1.06,.91),(-.30,.865,1.427,.927),(-.18,.87,1.458,.932),(.45,.89,1.46,.941),(.68,.895,1.431,.958),(1.47,.84,1.135,1),(1.57,.79,1.105,1)])
canopy(gold,[(-.303,.874,1.448,1.362),(-.166,.88,1.48,1.393),(.348,.883,1.484,1.397),(.566,.898,1.462,1.365)])
for s in (-1,1):
 tube(gold,[(s*.82,.984,-1.067),(s*.769,1.42,-.295),(s*.757,1.448,.54),(s*.81,1.113,1.51)],.034)
 tube(black,[(s*.889,.946,.344),(s*.784,1.422,.341)],.032)
 loft('Haunch',gold,[[(s*x,y,z) for x,y in ring] for z,ring in [
 (.46,[(.75,1.44),(.78,1.44),(.937,.97),(.873,.97)]),(.67,[(.71,1.439),(.786,1.416),(.976,.99),(.859,.989)]),(1.26,[(.665,1.22),(.845,1.204),(.999,1.064),(.78,1.06)]),(1.66,[(.656,1.075),(.844,1.085),(.97,1.037),(.7,1.039)])]])
 for a in axles:
  tube(black,[(s*(sample(a+.445*cos(i*pi/18))[0]*.987),.382+.445*sin(i*pi/18),a+.445*cos(i*pi/18)) for i in range(19)],.026)
 slab('Skirt',black,[(.114,-1),(.26,-.948),(.204,.53),(.366,.91),(.129,.987)],0,s*.967,.12)
 slab('Scoop',black,[(.33,.68),(.764,.389),(.803,.856),(.48,.837)],0,s*1.022,.027)
 tube(black,[(s*.925,.913,-.631),(s*1.065,1.066,-.645)],.027)
 box(gold,s*1.107,1.077,-.645,.245,.11,.157,.046)
 box(glass,s*1.109,1.069,-.562,.202,.069,.014)
 box(black,s*1.005,.806,.279,.026,.037,.199)
 for j in range(4):
  z=-1.754+.102*j
  box(black,s*.61,sample(z)[1]+.014,z,.246-.026*j,.033,.052)
 # Signature split boomerang rear LEDs and front running lights.
 slab('Lamp',black,[(s*x,y) for x,y in [(.09,.85),(.986,.896),(.949,.613),(.302,.667)]],2,2.24,.06)
 for j in range(2):
  tube(red,[(s*.225,.795-j*.067,2.277),(s*.846,.838-j*.07,2.277),(s*.96,.82-j*.073,2.277),(s*.912,.788-j*.071,2.277)],.019)
 tube(red,[(s*.944,.824,2.26),(s*1.047,.847,2.157),(s*1.078,.88,1.988)],.025)
 tube(white,[(s*.36,.68,-2.323),(s*.739,.69,-2.319),(s*.929,.731,-2.226)],.022)
 for x in (.619,.802):
  cyl(rim,(s*x,.318,2.267),.083,.174,2,18)
  cyl(black,(s*x,.318,2.359),.064,.014,2,18)
 box(black,s*.638,1.143,1.982,.065,.297,.112)
 slab('Wingtip',gold,[(1.19,1.78),(1.333,1.876),(1.338,2.208),(1.204,2.124)],0,s*1.021,.044)
box(black,0,1.278,1.99,2.045,.061,.274,.022)
box(gold,0,1.293,2.121,2.013,.028,.027)
box(red,0,1.273,2.135,.66,.022,.018)
box(black,0,.313,2.234,1.913,.318,.094,.035)
box(black,0,.447,-2.305,1.46,.309,.056)
box(black,0,.16,-2.23,1.968,.098,.308,.027)
for i in range(-3,4): box(black,i*.138,.19,2.268,.038,.236,.234)
box(black,0,.556,2.249,.476,.156,.036)
box(rim,0,.558,2.272,.392,.094,.017)
for i in range(4):
 box(black,0,1.423-i*.074,.779+i*.193,1.34-.028*i,.035,.086)
for s in (-1,1):
 # Flush painted ribbons over the crown, with a thin companion line.
 for stripe,width in [(.109,.127),(.221,.022)]:
  for points in [[(z,sample(z)[1]+.065) for z in [-2.235,-2.03,-1.54,-1.072]],[(-.294,1.496),(-.166,1.529),(.348,1.533),(.55,1.512)]]:
   loft('Livery',black,[[(s*(stripe+u),h-.042*(stripe+u)+dy,z) for u,dy in [(-width/2,0),(width/2,0),(width/2,.006),(-width/2,.006)]] for z,h in points])
 # Character line, door shut and diffuser fins.
 tube(black,[(s*(sample(z)[0]+dx),y,z) for y,z,dx in [(.855,-.709,-.006),(.76,-.757,.001),(.42,-.752,-.002),(.272,-.687,-.012),(.244,-.388,-.015),(.236,.161,-.016),(.294,.306,-.011),(.72,.497,0),(.886,.504,-.002)]],.006)
 tube(black,[(s*.875,.926,-.865),(s*.9,.942,.26),(s*.91,.963,.544)],.017)
 tube(black,[(s*.988,.306,-.863),(s*.993,.261,.142),(s*1.028,.393,.626)],.014)
 for j in range(3):box(black,s*.899,.944,1.84+j*.085,.126,.041,.046)
box(black,0,.758,2.25,.289,.118,.043)
tube(gold,[(-.095,.731,2.277),(-.061,.795,2.277),(0,.741,2.277),(.061,.795,2.277),(.095,.731,2.277)],.014)
combine('MAGMA')
for s in (-1,1):
 for a in axles:
  center=(s*.902,.395,a)
  loft('Tire',rubber,[[(s*x,.395+r*cos(j*pi/16),a+r*sin(j*pi/16)) for j in range(32)] for x,r in [(.751,.324),(.773,.381),(.797,.395),(1.013,.395),(1.05,.37),(1.061,.303)]])
  cyl(rim,(s*1.065,.395,a),.302,.018)
  cyl(black,(s*1.079,.395,a),.279,.014)
  cyl(rim,(s*1.103,.395,a),.067,.026)
  cyl(black,(s*1.119,.395,a),.048,.013)
  cyl(gold,(s*1.128,.395,a),.028,.01)
  cyl(rubber,(s*1.085,.395,a),.205,.008)
  for i in range(5):
   for j in (-1,1):
    ang=i*2*pi/5
    slab('Spoke',rim,[(.395+r*cos(ang+j*off),a+r*sin(ang+j*off)) for r,off in [(.05,.01),(.286,.124),(.286,.311),(.05,.426)]],0,s*1.096,.022,0)
  combine(('Front' if a<0 else 'Rear')+('L' if s<0 else 'R'),center)
b.ops.wm.save_as_mainfile(filepath=os.path.abspath('MAGMA-V8.blend'),compress=True)
b.ops.export_scene.gltf(filepath=os.path.abspath('assets/magma.glb'),export_format='GLB',export_yup=True,export_texcoords=False)
