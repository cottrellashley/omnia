import sys
src=open(sys.argv[2]).read();src=src[:src.index("for t in (0,50,100")].replace("for m,(r,pg,tmax) in M.items():","for m,(r,pg,tmax) in {}.items():");exec(src)
def where(rot_,pg,lon,lat,t):
    S,_=load([rot_]);pl,_=polys(pg);p=v3(np.array([lat]),np.array([lon]))
    for pid,beg,V in pl:
        if beg>=t and len(V)>2 and len(inside(p,V)):
            q=fin(S,pid,t)
            if q is None: continue
            x=rot(q,p)[0];return pid,round(float(np.degrees(np.arctan2(x[1],x[0]))),4),round(float(np.degrees(np.arcsin(x[2]))),4)
for m,r,g in (('MULLER2019','MULLER2019/Muller2019-Young2019-Cao2020.rot','MULLER2019/Global_EarthByte_GPlates_PresentDay_StaticPlatePolygons.gpmlz'),('MULLER2022','MULLER2022/1000_0_rotfile_Merdith_et_al_optimised.rot','MULLER2022/shapes_static_polygons_Merdith_et_al.gpmlz'),('MULLER2016','MULLER2016/Global_EarthByte_230-0Ma_GK07_AREPS.rot','MULLER2016/Global_EarthByte_GPlates_PresentDay_StaticPlatePolygons_2015_v1.gpmlz')):
    print('CHECK 140 Ma',m,where(r,g,95,54,140),where(r,g,142,-33,140))
