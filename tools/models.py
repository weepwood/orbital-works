# Offline asset generator. Blender 5 / Cycles. Coordinates in factory cells.
import bpy as b, math, random, sys, os
from mathutils import Vector
from math import sin,cos,pi,radians
dest=os.path.abspath('art')
scene=b.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=14
scene.cycles.use_denoising=True
scene.render.resolution_percentage=100
scene.render.film_transparent=True
scene.render.image_settings.file_format='PNG'
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.world.use_nodes=True
w=scene.world.node_tree.nodes.get('Background')
w.inputs[0].default_value=(.36,.48,.68,1)
w.inputs[1].default_value=.65
b.ops.object.select_all(action='SELECT')
b.ops.object.delete(use_global=False)
def point(obj,p):
    obj.rotation_euler=(Vector(p)-obj.location).to_track_quat('-Z','Y').to_euler()
def light(loc,size,power,color):
    b.ops.object.light_add(type='AREA',location=loc)
    o=b.context.object
    o.data.energy=power
    o.data.color=color
    o.data.shape='DISK'
    o.data.size=size
    point(o,(0,0,0))
light((-3,-4,5),3,530,(1,.87,.73))
light((1.3,3,3),2,360,(.56,.78,1))
light((4,-1,2),4,105,(.82,.84,1))
b.ops.object.camera_add(location=(8,-8,8.26))
cam=b.context.object
cam.data.type='ORTHO'
scene.camera=cam
point(cam,(0,0,.26))
def mat(c,metal=.36,rough=.35,emit=0):
    m=b.data.materials.new(c)
    m.use_nodes=True
    bs=m.node_tree.nodes.get('Principled BSDF')
    rgb=[(v/255)**2.2 for v in bytes.fromhex(c)]+[1]
    for k,v in [('Base Color',rgb),('Metallic',metal),('Roughness',rough),('Emission Color',rgb),('Emission Strength',emit)]:bs.inputs[k].default_value=v
    return m
black=mat('101721')
iron=mat('263346',.66)
steel=mat('465672',.68)
grey=mat('8297ad',.78)
shiny=mat('c5daef',.83,.2)
white=mat('ecf2f1')
gold=mat('ffaf09',.28,.29,.1)
darkgold=mat('d1640b')
teal=mat('05afa2')
blue=mat('367fee')
purple=mat('9351eb')
bronze=mat('df6425',.6,.25)
red=mat('f12b09',.2,.3,.6)
orange=mat('ff4700',.1,.3,4)
fire=mat('ff9b17',.1,.35,6)
glow=mat('8bffff',0,.25,4)
mint=mat('03ffb4',.15,.3,3)
violet=mat('b43cff',.15,.24,3)
def fin(m,bev=0):
    o=b.context.object
    o.data.materials.append(m)
    if bev:
        md=o.modifiers.new('Chamfer','BEVEL')
        md.width=bev
        md.segments=2
        md.harden_normals=True
    return o
def box(x,y,z,a,d,h,m,bev=.01,t=0):
    b.ops.mesh.primitive_cube_add(size=1,location=(x,y,z))
    o=b.context.object
    for v in o.data.vertices:
        v.co.x*=a; v.co.y*=d; v.co.z*=h
    o.rotation_euler.z=t
    return fin(m,bev)
def cyl(x,y,z,r,h,m,n=24,bev=.006):
    b.ops.mesh.primitive_cylinder_add(vertices=n,radius=r,depth=h,location=(x,y,z))
    return fin(m,bev)
def rim(x,y,z,r,s,m):
    b.ops.mesh.primitive_torus_add(major_segments=32,minor_segments=8,major_radius=r,minor_radius=s,location=(x,y,z))
    return fin(m)
def link(a,d,r,m,n=12):
    delta=Vector(d)-Vector(a)
    o=cyl(*((Vector(a)+Vector(d))*.5),r,delta.length,m,n)
    o.rotation_euler=delta.to_track_quat('Z','Y').to_euler()
    return o
def beam(a,d,r,h,m):
    delta=Vector(d)-Vector(a)
    o=box(*((Vector(a)+Vector(d))*.5),r,h,delta.length,m,.016)
    o.rotation_euler=delta.to_track_quat('Z','Y').to_euler()
def render(name,s=2.35,res=384,center=.26):
    cam.location.z=8+center
    cam.data.ortho_scale=s
    scene.render.resolution_x=res
    scene.render.resolution_y=res
    scene.render.filepath=os.path.join(dest,name+'.png')
    b.ops.render.render(write_still=True)
    for o in list(b.data.objects):
        if o.type=='MESH': b.data.objects.remove(o,do_unlink=True)
def foot(accent):
    box(0,0,.085,.94,.94,.16,iron,.055)
    box(0,0,.178,.9,.9,.08,black,.025)
    for i in [-1,1]:
        for j in [-1,1]:
            x,y=i*.385,j*.385
            box(x,y,.104,.216,.216,.19,steel,.036)
            box(x,y,.185,.21,.21,.08,accent,.024)
            cyl(x,y,.228,.042,.02,black,8)
            cyl(x,y,.24,.023,.016,grey,6)
        box(i*.47,0,.093,.024,.451,.067,black)
        box(0,i*.47,.093,.451,.024,.067,black)
        for j in [-.16,0,.16]:
            box(i*.487,j,.105,.019,.095,.027,grey)
            box(j,i*.487,.105,.095,.019,.027,grey)
def vent(x,y,z):
    box(x,y,z,.21,.17,.026,iron,.01)
    for i in range(5):box(x,y-.06+i*.03,z+.015,.17,.012,.013,black,.001)
def pole(x,y,h,m):
    cyl(x,y,.21+h/2,.014,h,grey)
    cyl(x,y,h+.2,.03,.08,m)
    cyl(x,y,h+.25,.032,.012,iron)
def miner():
    foot(gold)
    cyl(0,0,.22,.42,.11,black,16)
    cyl(0,0,.285,.375,.09,darkgold,16)
    cyl(0,0,.33,.34,.07,steel)
    box(-.155,.155,.52,.54,.54,.36,gold,.055)
    box(-.155,.155,.48,.555,.555,.18,black,.035)
    box(-.145,.14,.493,.57,.565,.134,steel,.036)
    box(-.15,.14,.496,.58,.577,.045,glow,.016)
    box(-.19,.21,.704,.44,.37,.07,gold,.028)
    vent(-.19,.24,.743)
    for i in [-.32,-.12]:cyl(i,.345,.79,.047,.19,iron,10)
    for i in [-.3,.315]:
        box(i,-.09,.376,.165,.38,.22,gold,.03)
        box(i,-.28,.372,.15,.035,.11,black)
        box(i,-.302,.375,.1,.02,.052,glow)
    a=(-.12,.02,.56);d=(.18,.075,1.03);e=(.31,-.27,.84)
    beam(a,d,.172,.18,gold)
    link((-.015,-.06,.52),(.255,-.022,1),.042,iron)
    link((.09,-.073,.63),(.25,-.05,.98),.024,shiny)
    beam(d,e,.19,.175,gold)
    for x,y,z in [d,e]:
        link((x-.119,y,z),(x+.119,y,z),.109,iron)
        link((x+.119,y,z),(x+.141,y,z),.072,grey,8)
        link((x+.141,y,z),(x+.151,y,z),.042,gold,8)
    x,y=.31,-.27
    for z,r,h,m in [(.707,.13,.175,darkgold),(.68,.14,.065,gold),(.61,.116,.08,black),(.57,.115,.03,glow),(.4,.067,.34,shiny)]:cyl(x,y,z,r,h,m,12)
    for i in range(5):
        o=cyl(x,y,.51-i*.057,.113-.01*i,.042,steel,10)
        o.rotation_euler.x=.26
    pole(-.42,-.12,.64,mint)
def furnace():
    foot(darkgold)
    for x,y in [(-.36,.16),(-.2,.36),(.29,.31)]:
        for z,r,h,m in [(.45,.115,.53,steel),(.75,.085,.24,grey),(.81,.09,.075,darkgold),(.904,.11,.12,iron),(.944,.114,.045,bronze),(.968,.07,.01,black)]:cyl(x,y,z,r,h,m,12)
    x,y=.045,-.045
    for z,r,h,m in [(.253,.433,.15,iron),(.327,.42,.064,orange),(.46,.395,.22,black),(.51,.385,.22,orange),(.63,.42,.084,steel),(.689,.39,.038,bronze),(.713,.33,.03,black),(.736,.282,.025,orange),(.75,.216,.02,fire)]:cyl(x,y,z,r,h,m,24)
    for i in range(12):
        a=i*pi/6
        box(x+.397*cos(a),y+.397*sin(a),.46,.082,.137,.23,steel,.017,a)
        box(x+.442*cos(a),y+.442*sin(a),.445,.037,.086,.13,darkgold,.01,a)
        box(x+.315*cos(a),y+.315*sin(a),.753,.136,.14,.086,iron,.012,a)
        box(x+.338*cos(a),y+.338*sin(a),.8,.05,.084,.012,grey,.003,a)
    rim(x,y,.777,.22,.027,orange)
    rim(x,y,.76,.151,.016,orange)
    for i in range(3):
        a=i*2.094
        cyl(x+.091*cos(a),y+.091*sin(a),.77,.044,.03,orange,6)
def plant(q):
    ac=purple if q else teal
    hot=violet if q else mint
    foot(ac)
    box(0,0,.355,.84,.84,.31,iron,.045)
    box(0,0,.424,.87,.87,.11,ac,.035)
    box(0,0,.51,.785,.785,.098,steel,.02)
    cyl(0,0,.557,.38,.07,black)
    rim(0,0,.608,.269,.02,hot)
    for i in [-1,1]:
        box(i*.445,0,.36,.051,.365,.174,black)
        box(0,i*.445,.36,.365,.051,.174,black)
        for j in [-.11,-.035,.04,.115]:
            box(i*.474,j,.37,.012,.032,.082,hot)
            box(j,i*.474,.37,.032,.012,.082,hot)
        for j in [-1,1]:
            x,y=i*.35,j*.35
            box(x,y,.46,.17,.17,.44,ac,.03)
            box(x,y,.646,.177,.177,.15,white,.027)
            box(x,y,.722,.087,.087,.011,iron)
            box(x,y,.734,.047,.047,.015,hot)
    if q:
        cyl(0,0,.623,.176,.05,steel,8)
        for n in range(3):
            a=n*2*pi/3+.35
            x,y=.329*cos(a),.329*sin(a)
            beam((x,y,.61),(x*.93,y*.93,.98),.082,.068,grey)
            box(x*.93,y*.93,.966,.12,.15,.146,purple,.02,a)
        rim(0,0,.933,.304,.032,violet)
        rim(0,0,.985,.3,.023,shiny)
        b.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=.17,location=(0,0,.906))
        fin(violet).scale.z=1.47
    else:
        box(0,0,.624,.306,.306,.045,teal)
        box(0,0,.656,.197,.196,.036,iron)
        for i in [-1,1]:
            x,y=i*.265,i*.16
            cyl(x,y,.67,.088,.176,steel)
            link((x,y,.705),(i*.34,0,1),.066,gold)
            beam((i*.34,0,1),(i*.128,-i*.053,.92),.112,.095,gold)
            link((i*.34,-.082,1),(i*.34,.077,1),.073,iron)
            link((i*.34,-.093,1),(i*.34,-.082,1),.037,grey)
            link((i*.128,-i*.053,.924),(i*.09,0,.756),.043,grey)
            cyl(i*.09,0,.757,.026,.03,mint)
def hub():
    foot(white)
    box(0,0,.433,.84,.84,.5,darkgold,.04)
    box(0,0,.55,.86,.86,.22,gold,.02)
    box(0,0,.701,.902,.902,.12,white,.03)
    box(0,0,.77,.73,.73,.09,iron,.028)
    box(0,0,.82,.66,.66,.068,gold,.03)
    for i in [-1,1]:
        box(i*.413,-.413,.48,.109,.109,.52,steel)
        box(i*.413,.413,.48,.109,.109,.52,steel)
        box(i*.439,0,.38,.041,.52,.391,steel,.012)
        box(0,i*.439,.38,.52,.041,.391,steel,.012)
        for k in range(5):
            box(i*.463,0,.26+k*.063,.017,.451,.043,iron)
            box(0,i*.463,.26+k*.063,.451,.017,.043,iron)
        box(i*.47,0,.597,.023,.3,.034,mint)
        box(0,i*.47,.597,.3,.023,.034,mint)
    for i in [-1,1]:box(i*.186,0,.857,.076,.61,.02,black)
    box(0,0,.865,.089,.253,.02,white)
    for i in [-1,1]:box(i*.061,.086,.866,.08,.204,.022,white,.004,i*pi/4)
    pole(-.4,.35,.891,glow)
def solar():
    foot(blue)
    cyl(0,0,.35,.183,.42,grey)
    for side in [-1,1]:
        box(.245*side,0,.545,.48,.998,.076,white,.009)
        for i in range(3):
            for j in range(6):
                x=.245*side-.141+.141*i; y=-.405+.162*j
                box(x,y,.594,.133,.152,.033,mat('124294') if i==0 and j==0 else panel,.004)
                box(x,y,.613,.131,.004,.005,blue,0)
    pole(-.449,.45,.598,glow)
panel=mat('183e99',.55,.23)
def split():
    foot(gold)
    box(0,0,.25,.753,.75,.2,steel,.041)
    cyl(0,0,.374,.37,.083,black,8)
    cyl(0,0,.423,.321,.054,gold,8)
    box(0,-.065,.461,.072,.305,.024,iron)
    for i in [-1,1]:
        box(i*.093,.091,.464,.071,.29,.02,iron,.003,-i*pi/4)
        box(i*.179,.184,.464,.106,.089,.02,black)
def belt():
    for j in [-.23,0,.23]:box(j,0,.058,.135,.749,.1,black)
    box(0,0,.106,.958,.675,.105,steel)
    for i in [-1,1]:
        box(0,.322*i,.175,.961,.09,.079,grey)
        for j in [-.33,.33]:box(j,.322*i,.205,.181,.1,.075,gold)
        box(.06,-i*.078,.198,.074,.228,.032,gold,.008,-i*pi/4)
    for j in range(8):box(-.416+j*.121,0,.165,.109,.541,.036,iron,.007)
def items():
    for a,m,s in [('ore',ice,shiny),('copper',bronze,gold),('crystal',purple,violet)]:
        for j in range(6):
            x=cos(j*2.09)*(.25 if j<3 else .15)
            y=sin(j*2.09)*(.25 if j<3 else .15)
            b.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=.27,location=(x,y,.12 if j<3 else .3))
            o=fin(m if j!=4 else s)
            o.scale.z=1.45 if a=='crystal' else .85
            o.rotation_euler.x=j*.17
        render(a,1.35,128,.22)
    for a,m,s in [('plate',shiny,steel),('foil',bronze,darkgold)]:
        for j in range(3):
            box(0,0,j*.148,.86,.577,.117,m,.035)
            box(0,0,j*.148-.048,.86,.57,.052,s,.016)
        box(0,0,.365,.14,.54,.027,s)
        render(a,1.3,128,.16)
    box(0,0,.15,.783,.683,.156,teal,.027)
    box(0,0,.266,.396,.38,.136,black)
    for i in range(5):box(-.285+i*.14,0,.242,.068,.661,.055,gold)
    box(0,0,.344,.243,.252,.026,mint)
    render('board',1.27,128,.16)
    for i in range(2):
        box(0,0,.165+i*.241,.646,.646,.14,iron,.025)
        box(0,0,.24+i*.241,.568,.568,.062,purple,.021)
    box(0,0,.32,.606,.606,.094,violet)
    box(0,0,.54,.353,.353,.08,violet)
    render('chip',1.4,128,.24)
    cyl(0,0,.14,.31,.22,grey,12)
    for i in range(8):
        a=i*pi/4
        box(.324*cos(a),.324*sin(a),.14,.176,.149,.225,shiny,.01,a)
    cyl(0,0,.253,.188,.032,gold)
    cyl(0,0,.274,.102,.034,black)
    render('gear',1.05,128,.142)
ice=mat('3088ba',.62,.26)
def rocks():
    random.seed(19)
    for k,(m,s) in enumerate([(ice,shiny),(bronze,gold),(purple,violet),(iron,steel)]):
        for j in range(29):
            r=random.uniform(.09,.24);a=2.4*j;d=.79*(j/29)**.45
            b.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=r,location=(cos(a)*d,sin(a)*d,r*.28))
            o=fin(m)
            o.rotation_euler.z=a
            o.rotation_euler.x=.3*cos(a)
            o.scale.z=random.uniform(.5,1.7) if k!=3 else .52
            o.data.materials.append(s)
            for f in o.data.polygons:
                if random.random()<.125 and f.normal.z>.21:f.material_index=1
        render('rock'+str(k),2.2,320,.1)
for n,f in [('mine',miner),('kiln',furnace),('fab',lambda:plant(False)),('lab',lambda:plant(True)),('hub',hub),('sun',solar),('fork',split),('belt',belt)]:
    f()
    render(n)
items()
rocks()
