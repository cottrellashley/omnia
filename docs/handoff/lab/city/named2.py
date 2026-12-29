import json,glob,sys
from multiprocessing import Pool
def one(f): return {i:y for i,y,*_ in json.load(open(f))['buildings']}
if __name__=='__main__':
    Y={}
    with Pool(4) as p:
        for d in p.imap_unordered(one,glob.glob(sys.argv[1]+'/squares/*.json'),4): Y.update(d)
    r=[x+[Y.get(x[0])] for x in json.load(open('/tmp/named/all.json'))]
    json.dump(r,open('/tmp/named/with.json','w'))
    a=float(sys.argv[2]); h=float(sys.argv[3])
    big=sorted([x for x in r if x[6] is None and (x[4]>=a or x[5]>=h)],key=lambda x:-x[4]*max(x[5],8))
    print(len(r),len(big))
    print(" | ".join(f"{x[1][:30]} {x[5]}m {x[4]//100} {round(x[7]) if x[7] else 0}" for x in big[int(sys.argv[4]):int(sys.argv[5])]))
