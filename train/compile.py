"""Turn trained weights into one regular expression."""
import numpy as np
W,H=32,16; L=W*H+H-1
NAMES="cat fish house tree star sun butterfly umbrella flower snowman bicycle smiley".split()
def rep(n):return '.'*n if n<4 else '.{%d}'%n
def build(T,th,V,c):
    """T: 512 x neurons (-1,0,1). th: neurons x levels. V: (neurons*levels) x classes. c: classes."""
    n,Q=th.shape; V=V.reshape(n,Q,-1); parts=[]; num={}; g=0
    c=c.astype(int).copy(); base=0
    P=int(max(abs(T).sum(0)))
    eyes=[]; seen={}
    for on in(1,-1):
        for px in np.flatnonzero((T==on).any(1)):
            g+=1; seen[int(px),on]=g; y,x=divmod(int(px),W)
            eyes.append(r'(?=(?:%s%s.*)?(.*))'%(rep(y*(W+1)+x),'#' if on>0 else r'\.'))
    E=g
    for i in range(n):
        # neuron value = (#on among +) + (#off among -) - (#minus) ; fires at level q when count >= th+minus
        neg=int((T[:,i]<0).sum()); s='(?='
        for px in np.flatnonzero(T[:,i]):
            s+=r'(?:\%d.)?'%seen[int(px),int(T[px,i])]
        tail=[]
        for q in range(Q):
            need=int(th[i,q])+neg
            v=V[i,q].astype(int)
            if need<=0: c+=v; continue
            if need>P or v.max()==v.min(): continue
            g+=1; num[g]=v-v.min(); 
            tail.append('(?:(?!%s).*)?(.*)'%('.{%d}'%(L-need+1)))
        if not tail: continue
        parts.append(s+''.join('(?=%s)'%t for t in tail)+')')
    c-=c.min(); ng=g; votes=[]
    for k in range(len(c)):
        s='(?='+rep(P+1+int(c[k]))
        for j in range(E+1,ng+1):
            if num[j][k]: s+=r'(?:\%d%s)?'%(j,rep(int(num[j][k])))
        votes.append(s+'(.*))')
    ends=[]
    for k in range(len(c)):
        a=ng+1+k
        ends.append('(?<%s>'%NAMES[k]+''.join(r'(?=.*?(?=\%d$).*\%d$)'%(ng+1+d,a) for d in range(len(c)) if d!=k)+'.*)')
    def wrap(xs,n):return ''.join('(?:(?!)|'+''.join(xs[i:i+n])+')' for i in range(0,len(xs),n))
    return dict(eyes=eyes,neurons=parts,votes=votes,ends=ends,source='^'+wrap(eyes,32)+wrap(parts,4)+wrap(votes,1)+'(?:'+'|'.join(ends)+')$')
if __name__=='__main__':
    import os,sys
    z=np.load(sys.argv[1]); regex=build(*(z[k].astype(int) for k in('T','th','V','c')))['source']
    open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','regex.txt'),'w').write(regex)
    print('regex.txt',len(regex),'characters')
