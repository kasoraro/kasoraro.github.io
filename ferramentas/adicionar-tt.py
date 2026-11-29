import json, os, shutil, subprocess, re
from PIL import Image
import os
AQUI=os.path.dirname(os.path.abspath(__file__)); D=os.path.join(AQUI,'..','design-room')
P=json.load(open('prontas.json'))
items=json.load(open(f'{D}/acervo.json'))
items=[i for i in items if not i['id'].startswith('tt-') and i['id']!='chapeu-xadrez']
def web(png,dst,w):
    im=Image.open(png).convert('RGBA'); im=im.resize((w,round(im.height*w/im.width)),Image.LANCZOS); im.save(dst,'WEBP',quality=86,method=6); return im.size
def render(svg,png,w): subprocess.run(['rsvg-convert','-w',str(w),svg,'-o',png],check=True)
new=[]
for o in P['tt']:
    m=o['m']; idn=m['id'].replace('pr-',''); src=f'out/{m["id"]}'; dst=f'{D}/acervo/{idn}'; os.makedirs(dst,exist_ok=True)
    for v in ['frente','costas','tecido']:
        render(f'{src}/{v}.svg',f'/tmp/{v}.png',1000 if v!='tecido' else 900)
    w,h=web('/tmp/frente.png',f'{dst}/frente.webp',1000); web('/tmp/frente.png',f'{dst}/thumb.webp',320); web('/tmp/costas.png',f'{dst}/costas.webp',1000)
    Image.open('/tmp/tecido.png').convert('RGB').save(f'{dst}/padrao.webp','WEBP',quality=88)
    txt=m['marcas'][0]['txt']
    new.append({'id':idn,'title':m['name'],'cat':'TT · obg','group':'Coleção TT obg','kind':'flat','colors':[c.upper() for c in o['cols']],'note':'',
      'img':f'acervo/{idn}/frente.webp','thumb':f'acervo/{idn}/thumb.webp','back':f'acervo/{idn}/costas.webp','w':w,'h':h,
      'tile':f'acervo/{idn}/padrao.webp','tw':900,'th':560,'mix':m['id'],
      'views':{'frente':{'img':f'acervo/{idn}/frente.webp','vista':'frente'},'costas':{'img':f'acervo/{idn}/costas.webp','vista':'costas'},'tecido':{'img':f'acervo/{idn}/padrao.webp','vista':'tecido'}}})
# chapéu
src='out/pr-chapeu'; dst=f'{D}/acervo/chapeu-xadrez'; os.makedirs(dst,exist_ok=True)
views={}
for v,n in [('chapeu-frente','frente'),('chapeu','lado'),('chapeu-costas','costas'),('tecido','tecido')]:
    render(f'{src}/{v}.svg',f'/tmp/h_{n}.png',900)
    if n=='tecido': Image.open(f'/tmp/h_{n}.png').convert('RGB').save(f'{dst}/padrao.webp','WEBP',quality=88); views[n]={'img':'acervo/chapeu-xadrez/padrao.webp','vista':'tecido'}
    else: web(f'/tmp/h_{n}.png',f'{dst}/{n}.webp',700); views[n]={'img':f'acervo/chapeu-xadrez/{n}.webp','vista':v}
web('/tmp/h_frente.png',f'{dst}/thumb.webp',260)
shutil.copy(os.path.join(AQUI,'saida','chapeu_flat.svg'),f'{dst}/ficha.svg'); render(f'{dst}/ficha.svg','/tmp/ficha.png',1600); web('/tmp/ficha.png',f'{dst}/ficha.webp',1600)
views['ficha técnica']={'img':'acervo/chapeu-xadrez/ficha.webp','svg':'acervo/chapeu-xadrez/ficha.svg'}
hw,hh=Image.open(f'{dst}/frente.webp').size
hatitem={'id':'chapeu-xadrez','title':'Chapéu xadrez com abas longas','cat':'Acessórios','group':'Acessórios','kind':'flat','colors':['#E8492A','#B8BEC6','#FFD23F'],'note':'',
  'img':views['frente']['img'],'thumb':f'acervo/chapeu-xadrez/thumb.webp','back':views['costas']['img'],'w':hw,'h':hh,'tile':'acervo/chapeu-xadrez/padrao.webp','tw':900,'th':560,'mix':'pr-chapeu','peca':'chapeu','views':views}
items=items+[hatitem]+new
json.dump(items,open(f'{D}/acervo.json','w'),ensure_ascii=False,indent=0)
open(f'{D}/acervo.js','w').write('window.ACERVO = '+json.dumps(items,ensure_ascii=False)+';\n')
t=open(f'{D}/linguagem-dados.js').read(); t=re.sub(r'window\.MISTURAS_PRONTAS=.*;\n','',t)
t+='window.MISTURAS_PRONTAS='+json.dumps([P['hat']]+[o['m'] for o in P['tt']],ensure_ascii=False,separators=(',',':'))+';\n'
open(f'{D}/linguagem-dados.js','w').write(t)
print(len(items), os.path.getsize(f'{D}/linguagem-dados.js')//1024,'KB')
