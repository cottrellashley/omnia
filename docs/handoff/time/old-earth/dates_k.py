import numpy as np
M=np.load('/home/user/scratch/drift/M.npy'); m=len(M); k=float(__import__("sys").argv[1])
Ma=np.arange(m)*5
best=[0]+[10**6]*(m-1); frm=[0]*m
for j in range(1,m):
    for i in range(max(0,j-24),j):
        if M[i,j]<=k and best[i]+1<best[j]: best[j]=best[i]+1; frm[j]=i
path=[m-1]
while path[-1]: path.append(frm[path[-1]])
open('/home/user/scratch/drift/dates.txt','w').write(' '.join(str(int(Ma[p])) for p in path[::-1]))
print(len(path))
