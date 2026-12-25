# A small brass oil lamp (deepam), modelled here from nothing, rendered twice: lit by its own flame, and by the sky before sunrise.
#   python3 lamp.py -- 512 128        # size of the picture, samples. Needs Blender as a Python module (bpy), numpy and Pillow. Writes lamp.webp here
import bpy, math, sys
from mathutils import Vector
S=int(sys.argv[sys.argv.index('--')+1]) if '--' in sys.argv else 384; N=int(sys.argv[sys.argv.index('--')+2]) if '--' in sys.argv else 128
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
def mat(name,**k):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    for a,v in k.items(): b.inputs[a.replace('_',' ')].default_value=v
    return m,b
brass,bb=mat('brass',Base_Color=(.80,.46,.13,1),Metallic=1.0,Roughness=.24)
nt=brass.node_tree; tn=nt.nodes.new('ShaderNodeTexNoise'); tn.inputs['Scale'].default_value=9; tn.inputs['Detail'].default_value=8; mr=nt.nodes.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value=.16; mr.inputs['To Max'].default_value=.42; nt.links.new(tn.outputs[0],mr.inputs['Value']); nt.links.new(mr.outputs[0],bb.inputs['Roughness'])
t2=nt.nodes.new('ShaderNodeTexNoise'); t2.inputs['Scale'].default_value=3.2; t2.inputs['Detail'].default_value=6; mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.inputs['A'].default_value=(.86,.50,.14,1); mx.inputs['B'].default_value=(.44,.21,.055,1); r=nt.nodes.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value=.48; r.inputs['From Max'].default_value=.70; nt.links.new(t2.outputs[0],r.inputs['Value']); nt.links.new(r.outputs[0],mx.inputs['Factor']); nt.links.new(mx.outputs['Result'],bb.inputs['Base Color'])
bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.10; bp.inputs['Distance'].default_value=.02; t3=nt.nodes.new('ShaderNodeTexNoise'); t3.inputs['Scale'].default_value=26; nt.links.new(t3.outputs[0],bp.inputs['Height']); nt.links.new(bp.outputs[0],bb.inputs['Normal'])
oil,_=mat("oil",Base_Color=(.20,.080,.010,1),Roughness=.02,Coat_Weight=1.0,Coat_Roughness=.01,IOR=1.47); wick,_=mat('wick',Base_Color=(.86,.80,.68,1),Roughness=.9); char,_=mat('char',Base_Color=(.015,.012,.010,1),Roughness=.95)
# the body: rings from the foot up over the rim and down inside. The spout pulls every ring out to one side, the rim most of all
outer=[(.0,.0),(.34,.0),(.37,.015),(.36,.05),(.27,.085),(.235,.13),(.26,.17),(.40,.215),(.60,.29),(.76,.385),(.86,.49),(.895,.565),(.93,.585),(.945,.605),(.935,.627),(.905,.635),(.865,.622),(.835,.58),(.74,.46),(.56,.36),(.30,.31),(.0,.30)]
A=192; verts=[]; faces=[]
def pull(th,rr,z):
    d=math.atan2(math.sin(th),math.cos(th)); k=max(0,(rr-.30)/.62); lobe=math.exp(-(d/.34)**2)*.62+math.exp(-(d/.75)**2)*.10; return rr*(1+lobe*k**1.5), z+.075*math.exp(-(d/.30)**2)*k**2-.03*math.exp(-((abs(d)-.55)/.25)**2)*k**2
for (rr,z) in outer:
    for a in range(A):
        th=2*math.pi*a/A; R,Z=pull(th,rr,z); pinch=1-.30*math.exp(-(math.atan2(math.sin(th),math.cos(th))/.5)**2)*max(0,(rr-.5)/.45); verts.append((R*math.cos(th),R*math.sin(th)*pinch,Z))
for i in range(len(outer)-1):
    for a in range(A): faces.append((i*A+a,i*A+(a+1)%A,(i+1)*A+(a+1)%A,(i+1)*A+a))
me=bpy.data.meshes.new('lamp'); me.from_pydata(verts,[],faces); me.validate(); ob=bpy.data.objects.new('lamp',me); sc.collection.objects.link(ob); me.materials.append(brass)
for p in me.polygons: p.use_smooth=True
sub=ob.modifiers.new('s','SUBSURF'); sub.levels=1; sub.render_levels=1
# beading round the rim
for a in range(46):
    th=2*math.pi*a/46; d=math.atan2(math.sin(th),math.cos(th))
    if abs(d)<.42: continue
    R,Z=pull(th,.905,.60); bpy.ops.mesh.primitive_uv_sphere_add(radius=.026,segments=12,ring_count=8,location=(R*math.cos(th)*1.045,R*math.sin(th)*1.045,Z)); o=bpy.context.object; o.data.materials.append(brass); bpy.ops.object.shade_smooth()
# oil
ov=[(0,0,.505)]; 
for a in range(A):
    th=2*math.pi*a/A; R,_z=pull(th,.775,.505); pinch=1-.30*math.exp(-(math.atan2(math.sin(th),math.cos(th))/.5)**2)*.55; ov.append((R*math.cos(th),R*math.sin(th)*pinch,.505))
mo=bpy.data.meshes.new('oil'); mo.from_pydata(ov,[],[(0,1+a,1+(a+1)%A) for a in range(A)]); oo=bpy.data.objects.new('oil',mo); sc.collection.objects.link(oo); mo.materials.append(oil)
# wick, from the oil up to the lip of the spout
def tube(pts,rad,m,name):
    c=bpy.data.curves.new(name,'CURVE'); c.dimensions='3D'; c.bevel_depth=rad; c.bevel_resolution=4; sp=c.splines.new('BEZIER'); sp.bezier_points.add(len(pts)-1)
    for bpnt,q in zip(sp.bezier_points,pts): bpnt.co=q; bpnt.handle_left_type=bpnt.handle_right_type='AUTO'
    o=bpy.data.objects.new(name,c); sc.collection.objects.link(o); c.materials.append(m); return o
import random; random.seed(3)
for s in range(3): # three strands of cotton, twisted
    pts=[]
    for i in range(26):
        u=i/25; x=-.34+u*1.60; z=.470+.055*min(1,u*5)+max(0,x-.55)**1.5*.24; a=u*16+s*2.094; pts.append((x,.09*(1-u)**2+math.cos(a)*.019,z+math.sin(a)*.016))
    tube(pts,.019,wick,'wick%d'%s)
tube([(1.24,.0,.665),(1.31,.0,.715),(1.37,.0,.79)],.030,char,'burnt')
FL=Vector((1.40,0,1.02))
# the flame as a light only: the page draws the living one
bpy.ops.mesh.primitive_uv_sphere_add(radius=.12,location=FL); fl=bpy.context.object; fl.scale=(1,1,2.1); fm=bpy.data.materials.new('flame'); fm.use_nodes=True; fm.node_tree.nodes.clear(); e=fm.node_tree.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value=(1,.50,.16,1); e.inputs[1].default_value=95; ou=fm.node_tree.nodes.new('ShaderNodeOutputMaterial'); fm.node_tree.links.new(e.outputs[0],ou.inputs[0]); fl.data.materials.append(fm); fl.visible_camera=False
# ground, seen only by the light it throws back
bpy.ops.mesh.primitive_plane_add(size=30); g=bpy.context.object; gm,_=mat('ground',Base_Color=(.055,.036,.025,1),Roughness=.55); g.data.materials.append(gm); g.visible_camera=False
rig=bpy.data.objects.new('turn',None); sc.collection.objects.link(rig)
for o in list(sc.objects):
    if o is not rig and o is not g: o.parent=rig
rig.rotation_euler=(0,0,math.radians(-58))           # the spout points down and to the right, towards the drawing
cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=3.5; co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); d=Vector((.20,-.42,1)).normalized(); tgt=Vector((.22,-.36,.30)); co.location=tgt+d*12; co.rotation_euler=(d).to_track_quat('Z','Y').to_euler(); sc.camera=co
sc.render.engine='CYCLES'; cy=sc.cycles; cy.samples=N; cy.use_denoising=True; cy.max_bounces=8; cy.sample_clamp_indirect=6; sc.render.film_transparent=True; sc.render.resolution_x=sc.render.resolution_y=S; sc.view_settings.view_transform='Raw'; sc.render.image_settings.file_format='OPEN_EXR'; sc.render.image_settings.color_depth='16'; sc.render.image_settings.color_mode='RGBA'
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; bg=w.node_tree.nodes['Background']
import os; HERE=os.path.dirname(os.path.abspath(__file__))
bg.inputs[1].default_value=0; sc.render.filepath=HERE+'/flame.exr'; bpy.ops.render.render(write_still=True)
fl.hide_render=True; tc=w.node_tree.nodes.new('ShaderNodeTexCoord'); se=w.node_tree.nodes.new('ShaderNodeSeparateXYZ'); ra=w.node_tree.nodes.new('ShaderNodeValToRGB'); w.node_tree.links.new(tc.outputs['Generated'],se.inputs[0]); w.node_tree.links.new(se.outputs['X'],ra.inputs[0]); ra.color_ramp.elements[0].color=(.10,.13,.24,1); ra.color_ramp.elements[1].color=(1.9,1.0,.55,1); w.node_tree.links.new(ra.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=1
sc.render.filepath=HERE+'/sky.exr'; bpy.ops.render.render(write_still=True)
from bpy_extras.object_utils import world_to_camera_view as wv; bpy.context.view_layer.update(); print('FLAME at', [round(v,3) for v in wv(sc,co,rig.matrix_world@FL)], 'wick', [round(v,3) for v in wv(sc,co,rig.matrix_world@Vector((1.36,0,.80)))], 'foot', [round(v,3) for v in wv(sc,co,Vector((0,0,0)))])
# Side by side in one small picture, as square roots, so that the dark parts keep their detail: flame / 7 on the left, sky / 1.4 on the right.
import numpy as np; from PIL import Image
def half(name,most):
    i=bpy.data.images.load(HERE+'/'+name); a=np.array(i.pixels[:]).reshape(i.size[1],i.size[0],4)[::-1]; return np.dstack([np.sqrt(np.clip(a[...,:3]/most,0,1)),np.clip(a[...,3],0,1)])
Image.fromarray((np.hstack([half('flame.exr',7.),half('sky.exr',1.4)])*255+.5).astype('uint8'),'RGBA').save(HERE+'/lamp.webp',quality=84,method=6)
