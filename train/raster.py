"""Turn Quick, Draw! strokes into 32x16 character drawings."""
import json,os,numpy as np
DATA=os.path.join(os.path.dirname(os.path.abspath(__file__)),'data')
from multiprocessing import Pool
C="cat fish house tree star sun butterfly umbrella flower snowman bicycle smiley_face".split()
W,H=32,16
def raster(strokes,rng=None):
    pts=[np.array(s,float).T for s in strokes]
    a=np.concatenate(pts); lo,hi=a.min(0),a.max(0); size=max((hi-lo).max(),1)
    box=np.array([29.,29.]); s=1.0; stretch=np.ones(2); off=np.zeros(2); th=0
    if rng is not None:
        s=rng.uniform(.88,1.03); stretch=np.exp(rng.normal(0,.08,2)); th=rng.normal(0,.09)
        room=np.array([1.2,1.2]); off=rng.uniform(-room,room)
        if rng.random()<.5: stretch[0]*=-1
    k=29./size*s; c=(lo+hi)/2
    R=np.array([[np.cos(th),-np.sin(th)],[np.sin(th),np.cos(th)]])
    g=np.zeros((H,W),np.uint8)
    for p in pts:
        q=((p-c)*k*stretch)@R.T+16+off
        if len(q)==1:q=np.repeat(q,2,0)
        seg=np.diff(q,axis=0); n=np.maximum(np.ceil(np.hypot(*seg.T)*4).astype(int),1)
        i=np.repeat(np.arange(len(n)),n); t=np.concatenate([np.arange(m)/m for m in n])
        z=np.vstack([q[i]+seg[i]*t[:,None],q[-1:]])
        y=np.clip(np.floor(z[:,1]/2).astype(int),0,H-1)
        for d in(-.5,.5):
            g[y,np.clip(np.floor(z[:,0]+d).astype(int),0,W-1)]=1
    return np.packbits(g)
def work(ci):
    rng=np.random.default_rng(ci); out={'tr':[],'va':[],'te':[]}; keep=[]
    for i,l in enumerate(open(f'{DATA}/{C[ci]}.ndjson')):
        try:d=json.loads(l)
        except ValueError:break
        if not d['recognized']:continue
        keep.append(d['drawing'])
        if len(keep)==24000:break
    te,va,tr=keep[:1000],keep[1000:2000],keep[2000:]
    out['te']=[raster(x) for x in te]; out['va']=[raster(x) for x in va]
    out['vaug']=[raster(x,rng) for x in va]
    out['tr']=[raster(x,rng) for x in tr for _ in range(3)]+[raster(x) for x in tr]
    return {k:np.array(v) for k,v in out.items()},len(keep)
if __name__=='__main__':
    with Pool(4) as p:r=p.map(work,range(len(C)),1)
    print([n for _,n in r])
    d={}
    for k in('tr','va','te','vaug'):
        d[k]=np.concatenate([x[k] for x,_ in r]); d[k+'y']=np.concatenate([np.full(len(x[k]),i,np.uint8) for i,(x,_) in enumerate(r)])
    np.savez(DATA+'/set.npz',**d)
    for i in range(12):
        for row in np.unpackbits(d['va'][i*1000+3]).reshape(H,W):print(''.join('.#'[v] for v in row))
        print(C[i])
