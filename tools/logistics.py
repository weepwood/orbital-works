# Blender 5.2. Use the same camera, scale and PBR material library as the base game.
import pathlib
lib=pathlib.Path('tools/models.py').read_text()
exec(lib[:lib.index('for n,f in [')])
coral=mat('f43529',.37,.32)
aqua=mat('00d8eb',.33)
navy=mat('2546be',.28)
def stock():
    foot(aqua)
    box(0,0,.37,.854,.854,.39,iron,.04)
    for i in [-1,1]:
        for j in [-1,1]:
            x=i*.206;y=j*.206
            box(x,y,.65,.381,.381,.255,blue if i==j else navy,.025)
            for dx in [-.125,.125]:
                box(x+dx,y,.77,.039,.371,.042,grey)
                box(x+dx,y,.681,.04,.39,.179,grey)
            box(x,y,.781,.112,.164,.01,white)
        box(i*.43,0,.432,.092,.82,.415,navy,.03)
        box(0,i*.43,.432,.82,.092,.415,navy,.03)
        for j in range(6):
            a=j*.125-.31
            box(i*.48,a,.411,.014,.087,.215,steel)
            box(a,i*.48,.411,.087,.014,.215,steel)
        box(i*.487,0,.568,.01,.656,.027,glow)
        box(0,i*.487,.568,.656,.01,.027,glow)
        for j in [-1,1]:
            box(.416*i,.416*j,.501,.098,.098,.619,white,.016)
            box(.416*i,.416*j,.787,.11,.11,.104,gold)
    pole(-.427,.429,.81,mint)
stock();render('store')
def base():
    foot(coral)
    for z,r,h,m in [(.247,.384,.134,iron),(.32,.325,.078,coral),(.378,.234,.101,grey),(.426,.229,.064,black),(.463,.183,.052,gold)]:
        cyl(0,0,z,r,h,m,16)
    rim(0,0,.341,.287,.014,glow)
base();render('pivot')
base()
a=(0,0,.474);d=(-.186,.081,.896);e=(.282,-.235,.889)
beam(a,d,.14,.175,coral)
beam(d,e,.156,.156,coral)
link((-.01,-.08,.462),(-.153,-.023,.984),.034,shiny)
for x,y,z in [a,d,e]:
    link((x,y-.112,z),(x,y+.11,z),.095,black)
    link((x,y-.123,z),(x,y-.11,z),.064,grey)
    link((x,y-.138,z),(x,y-.123,z),.045,gold)
cyl(.282,-.235,.774,.054,.22,grey)
for i in [-1,1]:box(.282+i*.093,-.235,.641,.045,.113,.165,gold)
render('arm')
def crossing():
    for a in [-1,1]:
        for b0 in [-1,1]:
            box(a*.325,b0*.326,.235,.112,.112,.462,steel)
            box(a*.325,b0*.326,.313,.117,.122,.067,gold)
        box(a*.291,0,.138,.084,1,.1,navy)
        box(0,a*.291,.493,1,.084,.1,white)
        box(0,a*.338,.49,.89,.015,.039,glow)
    box(0,0,.081,.56,1,.1,iron)
    box(0,0,.416,1,.57,.089,black)
    for i in range(10):
        box(-.45+i*.1,0,.464,.081,.516,.045,steel,.008)
        box(0,-.45+i*.1,.133,.516,.081,.036,steel,.008)
crossing();render('bridge')
def merge():
    foot(teal)
    cyl(0,0,.288,.428,.168,steel,8)
    cyl(0,0,.39,.388,.069,teal,8)
    cyl(0,0,.428,.336,.043,iron,8)
    rim(0,0,.449,.29,.018,mint)
    for i in [-1,1]:
        box(i*.093,.101,.478,.063,.223,.025,white,.006,-i*pi/4)
    box(0,-.101,.478,.071,.25,.03,white)
merge();render('merge')
# Alternate product tooling.
for name,col,lit in [('coilPress',bronze,orange),('clean',blue,glow),('cellWorks',teal,mint),('robot',coral,fire)]:
    foot(col)
    box(0,0,.35,.82,.82,.4,steel,.049)
    box(0,0,.409,.835,.835,.165,col,.035)
    box(0,0,.525,.785,.785,.064,white,.016)
    cyl(0,0,.565,.355,.049,iron,12)
    rim(0,0,.603,.295,.019,lit)
    for i in [-1,1]:
        for j in [-1,1]:
            x=.369*i;y=.37*j
            box(x,y,.505,.134,.134,.551,col,.018)
            box(x,y,.717,.146,.146,.092,black)
            box(x,y,.772,.095,.095,.035,lit)
        for k in [-.17,0,.17]:
            box(i*.424,k,.382,.02,.122,.092,black)
            box(k,i*.424,.382,.122,.02,.092,black)
            box(i*.436,k,.389,.01,.061,.023,lit)
            box(k,i*.436,.389,.061,.01,.023,lit)
    if name=='coilPress':
        cyl(0,0,.78,.169,.37,iron)
        for k in range(5):rim(0,0,.644+.061*k,.178,.04,bronze)
        cyl(0,0,.969,.219,.049,grey)
        cyl(0,0,1,.122,.044,gold)
    if name=='clean':
        for k in range(4):
            cyl(0,0,.628+k*.067,.245,.048,navy,24)
            rim(0,0,.644+k*.067,.241,.013,aqua)
        for i in [-1,1]:
            beam((i*.239,-.186,.671),(i*.239,-.186,1.06),.08,.08,grey)
        box(0,-.186,1.08,.568,.104,.099,white)
        box(0,-.186,1.026,.38,.075,.027,glow)
    if name=='cellWorks':
        for k in range(3):
            a=k*2*pi/3;x=.151*sin(a);y=.151*cos(a)
            cyl(x,y,.804,.121,.45,teal)
            for z in [.69,.93]:cyl(x,y,z,.128,.032,mint)
            cyl(x,y,1.034,.129,.068,black)
            cyl(x,y,1.074,.069,.04,shiny)
    if name=='robot':
        cyl(0,0,.684,.201,.21,black)
        cyl(0,0,.842,.169,.156,red)
        cyl(0,0,.969,.085,.14,shiny)
        for i in [-1,1]:
            link((i*.315,0,.64),(i*.282,0,1.048),.071,coral)
            beam((i*.282,0,1.048),(i*.139,0,.979),.095,.089,white)
    render(name)
for k in range(5):rim(0,0,.025+.088*k,.28,.056,bronze)
cyl(0,0,.22,.172,.54,steel,10);render('coil',1.15,128,.23)
for k in range(3):
    cyl(0,0,k*.121,.395,.104,navy,16)
    rim(0,0,k*.121+.042,.39,.013,glow)
for i in [-.17,0,.17]:
    box(i,0,.311,.013,.632,.019,aqua)
    box(0,i,.311,.632,.013,.019,aqua)
render('silicon',1.15,128,.17)
for i in [-1,1]:
    cyl(.148*i,0,.247,.172,.586,teal,12)
    cyl(.148*i,0,.55,.155,.065,black)
    cyl(.148*i,0,.61,.077,.081,white)
    for z in [.063,.435]:cyl(.148*i,0,z,.177,.045,mint,12)
render('battery',1.14,128,.264)
box(0,0,.1,.683,.572,.182,iron)
cyl(0,0,.26,.29,.225,coral,10)
beam((0,0,.31),(-.202,.036,.602),.185,.192,coral)
beam((-.202,.036,.602),(.261,.019,.601),.176,.161,gold)
cyl(.261,.019,.511,.094,.231,steel)
render('servo',1.29,128,.333)
