import json
import re as _re
def _parse(d):
    t=_re.findall(r'[MLCZ]|-?\d+(?:\.\d+)?',d); segs=[]; i=0; cur=None; start=None
    while i<len(t):
        c=t[i]
        if c=='M': start=cur=(float(t[i+1]),float(t[i+2])); i+=3
        elif c=='L': p=(float(t[i+1]),float(t[i+2])); segs.append(('L',cur,p)); cur=p; i+=3
        elif c=='C': a=(float(t[i+1]),float(t[i+2])); b=(float(t[i+3]),float(t[i+4])); p=(float(t[i+5]),float(t[i+6])); segs.append(('C',cur,a,b,p)); cur=p; i+=7
        elif c=='Z': 
            if cur!=start: segs.append(('L',cur,start))
            cur=start; i+=1
        else: i+=1
    return segs
def _area(segs):
    pts=[s[1] for s in segs]; return sum(pts[k][0]*pts[(k+1)%len(pts)][1]-pts[(k+1)%len(pts)][0]*pts[k][1] for k in range(len(pts)))/2
def _rev(segs):
    out=[]; 
    for s in reversed(segs):
        if s[0]=='L': out.append(('L',s[2],s[1]))
        else: out.append(('C',s[4],s[3],s[2],s[1]))
    return out
def _fmt(segs):
    f=lambda p:f"{p[0]:g},{p[1]:g}"; d="M"+f(segs[0][1])
    for s in segs: d+= f" L{f(s[2])}" if s[0]=='L' else f" C{f(s[2])} {f(s[3])} {f(s[4])}"
    return d+" Z"
def unir(*ds):
    base=None; out=[]
    for d in ds:
        sg=_parse(d); a=_area(sg)
        if base is None: base=a
        if (a>0)!=(base>0): sg=_rev(sg)
        out.append(_fmt(sg))
    return ' '.join(out)

# polo genérica (sem marca), no mesmo sistema da camiseta: viewBox 0 30 600 470
FR_OUT="M248,56 L172,80 L84,194 L148,244 L180,206 L174,484 C240,490 360,490 426,484 L420,206 L452,244 L516,194 L428,80 L352,56 C344,74 324,88 300,90 C276,88 256,74 248,56 Z"
GOLA_TRAS="M248,56 C270,44 330,44 352,56 C330,62 270,62 248,56 Z"
GOLA_E="M248,56 C262,76 280,88 300,92 L290,124 C268,116 250,98 238,74 Z"
DECOTE="M248,56 C256,74 276,88 300,90 C324,88 344,74 352,56 C330,62 270,62 248,56 Z"
GOLA_D="M352,56 C338,76 320,88 300,92 L310,124 C332,116 350,98 362,74 Z"
COSTAS_OUT="M248,56 L172,80 L84,194 L148,244 L180,206 L174,494 C240,502 360,502 426,494 L420,206 L452,244 L516,194 L428,80 L352,56 C330,50 270,50 248,56 Z"
GOLA_COSTAS="M248,56 C270,40 330,40 352,56 L350,74 C328,64 272,64 250,74 Z"
S='stroke="#1b1b1b" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"'
F='stroke="#1b1b1b" stroke-width="1.1" stroke-dasharray="4 3" fill="none"'
def costuras_manga(lado):
    # punho canelado: faixa paralela à boca da manga
    if lado=='e': a,b,c,d=(84,194),(148,244),(95,180),(157,230)
    else: a,b,c,d=(516,194),(452,244),(505,180),(443,230)
    rib=''.join(f'<path d="M{a[0]+(b[0]-a[0])*t:.1f},{a[1]+(b[1]-a[1])*t:.1f} L{c[0]+(d[0]-c[0])*t:.1f},{c[1]+(d[1]-c[1])*t:.1f}" stroke="#1b1b1b" stroke-width=".7" opacity=".55"/>' for t in [i/12 for i in range(1,12)])
    return f'<path d="M{c[0]},{c[1]} L{d[0]},{d[1]}" fill="none" {S}/>'+rib
def rib_gola(path_pts):
    return ''
frente_over=f'''<path d="{FR_OUT}" fill="none" {S}/>
<path d="{GOLA_TRAS}" fill="none" {S}/>
<path d="M288,92 L312,92 L312,180 L288,180 Z" fill="none" {S}/>
<path d="M300,92 L300,180" {F}/>
<circle cx="300" cy="112" r="4.2" fill="#fff" {S}/><circle cx="300" cy="138" r="4.2" fill="#fff" {S}/><circle cx="300" cy="164" r="4.2" fill="#fff" {S}/>
<path d="{GOLA_E}" fill="none" {S}/><path d="{GOLA_D}" fill="none" {S}/>
<path d="M252,64 C266,82 282,92 298,96" {F}/><path d="M348,64 C334,82 318,92 302,96" {F}/>
{costuras_manga('e')}{costuras_manga('d')}
<path d="M176,470 C240,476 360,476 424,470" {F}/>
<path d="M175,484 L176,456" fill="none" {S}/><path d="M425,484 L424,456" fill="none" {S}/>
<path d="M172,80 C176,120 178,160 180,206" {F}/><path d="M428,80 C424,120 422,160 420,206" {F}/>'''
costas_over=f'''<path d="{COSTAS_OUT}" fill="none" {S}/>
<path d="{GOLA_COSTAS}" fill="none" {S}/>
<path d="M254,66 C274,56 326,56 346,66" {F}/>
<rect x="290" y="78" width="20" height="10" fill="#fff" stroke="#1b1b1b" stroke-width="1"/>
{costuras_manga('e')}{costuras_manga('d')}
<path d="M176,480 C240,488 360,488 424,480" {F}/>
<path d="M175,494 L176,456" fill="none" {S}/><path d="M425,494 L424,456" fill="none" {S}/>
<path d="M172,80 C176,120 178,160 180,206" {F}/><path d="M428,80 C424,120 422,160 420,206" {F}/>'''
POLO={'polo-frente':{'vb':[0,30,600,470],'clip':[unir(FR_OUT,GOLA_TRAS,DECOTE,GOLA_E,GOLA_D)],'overlay':frente_over},
      'polo-costas':{'vb':[0,30,600,480],'clip':[unir(COSTAS_OUT,GOLA_COSTAS)],'overlay':costas_over}}
import os; AQUI=os.path.dirname(os.path.abspath(__file__)); os.makedirs(os.path.join(AQUI,'saida'),exist_ok=True); json.dump(POLO,open(os.path.join(AQUI,'saida','polo.json'),'w'),ensure_ascii=False)
for k,v in POLO.items():
    vb=v['vb']; clip=''.join(f'<path d="{c}"/>' for c in v['clip'])
    svg=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="{' '.join(map(str,vb))}" width="900" height="{int(900*vb[3]/vb[2])}"><defs><clipPath id="c" clip-rule="nonzero">{clip}</clipPath>
<pattern id="p" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" fill="#E8492A"/><path d="M0,20 L20,0 L40,20 L20,40Z" fill="#F2C12E"/></pattern></defs>
<rect x="{vb[0]}" y="{vb[1]}" width="{vb[2]}" height="{vb[3]}" fill="#fff"/><g clip-path="url(#c)"><rect x="0" y="0" width="600" height="600" fill="url(#p)"/></g>{v['overlay']}</svg>'''
    open(os.path.join(AQUI,'saida',k+'.svg'),'w').write(svg)
