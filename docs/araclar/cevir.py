# lilypond çıktısı -> parça (el, süre, parmak, ölçü). Birinci dolap atılır, tekrarlar bir kez okunur.
import sys,json,re,collections
from fractions import Fraction as F
STEP=[0,2,4,5,7,9,11];NAME='CDEFGAB'
def parse(path):
    scores=[];cur=None
    for ln in open(path,encoding='utf8',errors='replace'):
        ln=ln.rstrip('\n')
        if ln.startswith('S|'): cur=dict(n=[],r=[]);scores.append(cur)
        elif cur is None: continue
        elif ln.startswith('N|'):
            p=ln.split('|')
            if len(p)!=15 or p[2]!='0' or p[3]=='0': continue
            cur['n'].append(p)
        elif ln.startswith('R|'): cur['r'].append(ln.split('|',3))
    out=[]
    for s in scores:
        r=build(s)
        if r: out.append(r)
    return out
def build(s):
    N=[];staves=collections.OrderedDict()
    for p in s['n']:
        t=F(p[1])*4;d=F(p[3])*4;st=int(p[6]);o,k=divmod(st,7);alt=F(p[7])*2
        if alt.denominator!=1: return None
        m=60+12*o+STEP[k]+int(alt);f=re.findall(r'\d',p[8]);mp=F(p[11])*4 if re.match(r'^-?\d+(/\d+)?$',p[11]) else None
        ts=re.match(r'\((\d+) \. (\d+)\)',p[12]);tw=F(p[14]) if re.match(r'^\d+(/\d+)?$',p[14]) else None
        key=re.findall(r'\((\d) \. (-?)1/2\)',p[13]);fi=sum(-1 if x[1] else 1 for x in key)
        e=dict(t=t,d=d,step=NAME[k],alter=int(alt),oct=4+o,midi=m,f=int(f[0]) if len(f)==1 and 1<=int(f[0])<=5 else 0,st=p[5],tie=p[9]=='#t',bar=int(p[10]),mp=mp,ts=(int(ts[1]),int(ts[2])) if ts else (4,4),key=fi,tw=tw,id=p[4])
        N.append(e);staves.setdefault(p[5],[]).append(e)
    if len(N)<12: return None
    if len(staves)!=2: return dict(hata='porte %d'%len(staves),adet=len(N))
    a,b=staves.values();av=lambda x:sum(e['midi'] for e in x)/len(x)
    ids=[a[0]['id'].lower(),b[0]['id'].lower()];up=lambda i:bool(re.match(r'(up|rh|r$|right|one$|1$|treble|sup|haut|oben|discant|md|droite)',i));lo=lambda i:bool(re.match(r'(down|low|lh|l$|left|two$|2$|bass|inf|bas|unten|mg|gauche)',i))
    if up(ids[1]) or lo(ids[0]): R,L=b,a
    elif up(ids[0]) or lo(ids[1]): R,L=a,b
    else: R,L=(a,b) if av(a)>=av(b) else (b,a)
    if av(R)+3<av(L): return dict(hata='eller ters',adet=len(N))
    for e in R: e['h']='R'
    for e in L: e['h']='L'
    # bağlı notalar tek nota
    for G in(R,L):
        G.sort(key=lambda e:(e['t'],e['midi']));idx={}
        for e in G: idx.setdefault((e['t'],e['midi']),e)
        for e in reversed(G):
            if e['tie']:
                nx=idx.get((e['t']+e['d'],e['midi']))
                if nx and nx is not e: e['d']+=nx['d'];nx['sil']=1
    N=[e for e in N if not e.get('sil')]
    # aynı elde aynı anda aynı tuş: uzun olan kalır
    u={}
    for e in N:
        k=(e['h'],e['t'],e['midi'])
        if k not in u or e['d']>u[k]['d']: e['f']=e['f'] or (u[k]['f'] if k in u else 0);u[k]=e
    N=sorted(u.values(),key=lambda e:(e['t'],e['midi']))
    # ölçü başları
    B={}
    for p in N:
        if p['mp'] is None: continue
        ln=F(p['ts'][0]*4,p['ts'][1])
        if p['mp']<0: B.setdefault('pick',(p['t']-p['mp'],p['ts']))
        else: B.setdefault(p['t']-p['mp'],p['ts'])
    st=sorted(k for k in B if k!='pick');end=max(e['t']+e['d'] for e in N)
    if not st: return None
    if 'pick' in B and B['pick'][0]>0 and st[0]>=B['pick'][0]: ps=min(e['t'] for e in N if e['t']<B['pick'][0]);st.insert(0,F(0));B[F(0)]=B['pick'][1];pick=B['pick'][0]
    else: pick=0
    M=[];i=0
    while i<len(st):
        s0=st[i];ts=B[s0];ln=F(ts[0]*4,ts[1]);nx=st[i+1] if i+1<len(st) else None
        if nx is None: M.append((s0,ln,ts))
        else:
            q=s0
            while nx-q>ln: M.append((q,ln,ts));q+=ln
            M.append((q,nx-q,ts))
        i+=1
    while M[-1][0]+M[-1][1]<end: M.append((M[-1][0]+M[-1][1],M[-1][1],M[-1][2]))
    # birinci dolap
    cut=[];op=None
    for r in s['r']:
        t=F(r[1])*4
        for v in re.findall(r'\(volta (#f|"[^"]*")\)',r[3]):
            if v!='#f':
                num=re.findall(r'\d+',v)
                if num and num[0]=='1': op=t
                elif num and op is not None: cut.append((op,t));op=None
    for x,y in reversed(cut):
        if not any(m[0]==x for m in M) or not any(m[0]==y for m in M): continue
        w=y-x;M=[(m[0]-(w if m[0]>=y else 0),)+m[1:] for m in M if not x<=m[0]<y]
        N2=[]
        for e in N:
            if x<=e['t']<y: continue
            if e['t']<x and e['t']+e['d']>x: e['d']=x-e['t']
            if e['t']>=y: e['t']-=w
            N2.append(e)
        N=N2
    tw=[e['tw'] for e in N if e['tw']];keys=collections.Counter(e['key'] for e in N)
    g=lambda x:round(float(x),4)
    return dict(tempo=round(float(tw[0])*4) if tw else 0,key=N[0]['key'],keys=len(keys),M=[[g(a),g(b),c[0],c[1]] for a,b,c in M],
        N=[[g(e['t']),g(e['d']),e['h'],e['step'],e['alter'],e['oct'],e['midi'],e['f']] for e in N])
if __name__=='__main__':
    P=json.load(open('piyano.json'));out=[];err=collections.Counter()
    import os
    for x in P:
        f='work/out/%s.txt'%x['k'].replace('p0148','m0148')
        if not os.path.exists(f) or not os.path.exists(f[:-3]+'rc'): err['yok']+=1;continue
        try: r=parse(f)
        except Exception as e: err['hata '+repr(e)[:60]]+=1;continue
        if not r: err['boş']+=1
        for i,s in enumerate(r):
            if 'hata' in s: err[s['hata']]+=1;continue
            out.append(dict(k=x['k']+('.%d'%i if len(r)>1 else ''),c=x.get('mutopiacomposer'),t=x.get('mutopiatitle') or x.get('title'),o=x.get('mutopiaopus') or x.get('opus') or '',lic=x.get('license') or x.get('copyright'),path=x['path'],by=x.get('maintainer'),date=x.get('date'),**s))
    json.dump(out,open('parca.json','w'),ensure_ascii=False);print(len(out),err)
