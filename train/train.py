"""Train a network a regex can run: ternary sparse inputs, on/off neurons, small whole-number votes."""
import os,sys,time,numpy as np,jax,jax.numpy as jnp
DATA=os.path.join(os.path.dirname(os.path.abspath(__file__)),'data')
Hn,K,seed,steps=int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]); tag=f'{Hn}_{K}_{seed}_{sys.argv[6]}'
LR=float(sys.argv[5]); Q=int(sys.argv[6]); L1=float(sys.argv[7]); VM=3; N=12; B=512
d=np.load(DATA+'/set.npz'); D={k:d[k] for k in d.files}
rng=np.random.default_rng(seed)
def st(hard,soft):return soft+jax.lax.stop_gradient(hard-soft)
def tern(W,k):
    a=jnp.abs(W); th=-jnp.sort(-a,axis=0)[k-1]
    return st(jnp.where(a>=th,jnp.sign(W),0.),W)
def net(p,x,k,drop=None):
    T=tern(p['W'],k); s=((x@T)[:,:,None]-p['b']*4)/4.
    h=st((s>=0).astype(jnp.float32),jax.nn.sigmoid(s*1.5))
    if drop is not None:h=h*drop[:,:,None]
    h=h.reshape(len(x),-1)
    V=jnp.clip(p['V'],-VM,VM); V=st(jnp.round(V),V)
    c=st(jnp.round(p['c']),p['c'])
    return h@V+c
def loss(p,x,y,k,drop):
    o=net(p,x,k,drop)*jnp.exp(p['t']); l=jax.nn.log_softmax(o)
    return -(jnp.take_along_axis(l,y[:,None],1).mean()*.95+.05*l.mean())+L1*(jnp.clip(p['V'],-VM,VM)-jnp.clip(p['V'],-VM,VM).min(1,keepdims=True)).sum(0).mean()
from functools import partial
@partial(jax.jit,static_argnums=5)
def step(p,m,v,xb,y,k,i,lr,drop):
    x=jnp.unpackbits(xb,axis=1).astype(jnp.float32); g=jax.grad(loss)(p,x,y,k,drop); i=i+1
    m=jax.tree.map(lambda a,b:.9*a+.1*b,m,g); v=jax.tree.map(lambda a,b:.999*a+.001*b*b,v,g)
    p=jax.tree.map(lambda a,b,c:a-lr*(b/(1-.9**i))/(jnp.sqrt(c/(1-.999**i))+1e-8),p,m,v)
    p['W']=p['W']*(1-lr*.05); p['V']=jnp.clip(p['V'],-VM-.4,VM+.4); return p,m,v
p=dict(W=jnp.array(rng.normal(0,.1,(512,Hn)),jnp.float32),b=jnp.tile(jnp.linspace(-1.2,1.2,Q+2)[1:-1],(Hn,1)),V=jnp.array(rng.normal(0,.8,(Hn*Q,N)),jnp.float32),c=jnp.zeros(N),t=jnp.array(-1.5))
m=jax.tree.map(jnp.zeros_like,p);v=m
ev=jax.jit(lambda p,xb:net(p,jnp.unpackbits(xb,axis=1).astype(jnp.float32),K).argmax(1))
acc=lambda s:float((np.array(ev(p,D[s]))==D[s+'y']).mean())
Ks=[int(z) for z in np.geomspace(256,K,8)]
t0=time.time(); best=(0,None)
for i in range(steps):
    j=rng.integers(0,len(D['try']),B); f=i/steps
    k=Ks[min(int(f/.4*8),7)]; lr=LR*(1 if f<.6 else .5*(1+np.cos(np.pi*(f-.6)/.4))+.003)
    drop=jnp.array((rng.random((B,Hn))>.04)/.96,jnp.float32)
    p,m,v=step(p,m,v,D['tr'][j],D['try'][j].astype(np.int32),k,i,lr,drop)
    if i%1000==999 or i==steps-1:
        a,b=acc('va'),acc('vaug')
        if i%4000==3999 or i==steps-1:print(tag,i+1,f'va {a:.4f} moved {b:.4f} {time.time()-t0:.0f}s',flush=True)
        if k==K and a+b>best[0]:best=(a+b,jax.tree.map(np.array,p),a,b)
p=best[1]; T=np.array(tern(p['W'],K)).astype(int)
np.savez(DATA+'/net.npz',T=T,th=np.ceil(p['b']*4).astype(int),V=np.round(np.clip(p['V'],-VM,VM)).astype(int),c=np.round(p['c']).astype(int))
V=np.round(np.clip(p['V'],-VM,VM)); print('BEST',(V-V.min(1,keepdims=True)).sum(0).max(),'maxsum',tag,best[2],best[3])
