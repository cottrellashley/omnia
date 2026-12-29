import json,numpy as np
o=json.load(open('/home/user/lab/codec/world.json')); n=len(o); f=lambda v: f'{np.mean(v):6.2f} +- {np.std(v,ddof=1)/n**.5:.2f} (10% {np.quantile(v,.1):.2f}, 90% {np.quantile(v,.9):.2f})'
print(n,'groups; corners each',f([r['corners'] for r in o]),'height known',round(np.mean([r['known'] for r in o]),3))
for k in ('differences 0.1 m','eight bytes and brotli','facts'): print(f'{k:26s}',f([r[k] for r in o]))
for q in ('0.1','0.25','0.5','1.0','2.0'):
    a=[r[q] for r in o]; print(f"{q:5s} m  alone {f([x['alone'] for x in a])}  taught {f([x['taught'] for x in a]) if a[0]['taught'] is not None else '-'}  places {np.mean([x['places'] for x in a]):.2f}  box/right/free {np.round(np.mean([x['kinds'] for x in a],0),3)}  overlap {np.mean([x['iou'] for x in a]):.3f} >=.9 {np.mean([x['iou90'] for x in a]):.3f} >=.8 {np.mean([x['iou80'] for x in a]):.3f} edge off by {np.mean([x['shift'] for x in a]):.2f} m")
