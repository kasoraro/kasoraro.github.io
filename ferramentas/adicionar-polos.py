# coloca no acervo as polos geradas por gerar-polos.js (imagens + misturas editáveis)
import json, os, re, subprocess
from PIL import Image
AQUI=os.path.dirname(os.path.abspath(__file__)); D=os.path.join(AQUI,'..','design-room'); S=os.path.join(AQUI,'saida','polos')
P=json.load(open(os.path.join(S,'polos.json')))
items=[i for i in json.load(open(f'{D}/acervo.json')) if not i['id'].startswith('polo-')]
def render(svg,png,w): subprocess.run(['rsvg-convert','-w',str(w),svg,'-o',png],check=True)
def web(png,dst,w): im=Image.open(png).convert('RGBA'); im=im.resize((w,round(im.height*w/im.width)),Image.LANCZOS); im.save(dst,'WEBP',quality=86,method=6); return im.size
novos=[]
for o in P:
    m=o['m']; idn=m['id'].replace('pr-',''); src=os.path.join(S,m['id']); dst=f'{D}/acervo/{idn}'; os.makedirs(dst,exist_ok=True)
    for v in ['frente','costas','tecido']: render(f'{src}/{v}.svg',f'/tmp/p_{v}.png',1000 if v!='tecido' else 900)
    w,h=web('/tmp/p_frente.png',f'{dst}/frente.webp',1000); web('/tmp/p_frente.png',f'{dst}/thumb.webp',320); web('/tmp/p_costas.png',f'{dst}/costas.webp',1000)
    Image.open('/tmp/p_tecido.png').convert('RGB').save(f'{dst}/padrao.webp','WEBP',quality=88)
    novos.append({'id':idn,'title':m['name'],'cat':'Polo','group':'Polos','kind':'flat','sub':'polo','tipo':'roupa','peca':'polo','colors':[c.upper() for c in o['cols']],'note':'',
      'img':f'acervo/{idn}/frente.webp','thumb':f'acervo/{idn}/thumb.webp','back':f'acervo/{idn}/costas.webp','w':w,'h':h,
      'tile':f'acervo/{idn}/padrao.webp','tw':900,'th':560,'mix':m['id'],
      'views':{'frente':{'img':f'acervo/{idn}/frente.webp','vista':'polo-frente'},'costas':{'img':f'acervo/{idn}/costas.webp','vista':'polo-costas'},'tecido':{'img':f'acervo/{idn}/padrao.webp','vista':'tecido'}}})
items+=novos
json.dump(items,open(f'{D}/acervo.json','w'),ensure_ascii=False,indent=0)
open(f'{D}/acervo.js','w').write('window.ACERVO = '+json.dumps(items,ensure_ascii=False)+';\n')
t=open(f'{D}/linguagem-dados.js').read()
mp=json.loads(re.search(r'window\.MISTURAS_PRONTAS=(.*);\n',t).group(1))
mp=[x for x in mp if not x['id'].startswith('pr-polo-')]+[o['m'] for o in P]
t=re.sub(r'window\.MISTURAS_PRONTAS=.*;\n',lambda _:'window.MISTURAS_PRONTAS='+json.dumps(mp,ensure_ascii=False,separators=(',',':'))+';\n',t)
open(f'{D}/linguagem-dados.js','w').write(t)
print(len(items),'peças ·',len(novos),'polos')
