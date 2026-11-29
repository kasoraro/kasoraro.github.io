"""Versões vetoriais simétricas dos padrões desenhados à mão.
Cada padrão é um módulo (tile) que repete na horizontal (faixa) e, empilhado, vira estampa.
Coordenadas em unidades do módulo; o site aplica cor e espessura do traço."""
import math, json

def f(x): return ('%.2f' % x).rstrip('0').rstrip('.')
def P(*pts): return 'M' + ' L'.join(f'{f(x)},{f(y)}' for x, y in pts)

pats = []
def add(id, name, w, h, d, dots=(), note='', kind='faixa', fills=()):
    pats.append({'id': id, 'name': name, 'w': w, 'h': h, 'd': d if isinstance(d, list) else [d],
                 'dots': [list(x) for x in dots], 'fills': list(fills), 'note': note, 'kind': kind})

# 1 bolhas: linha reta com uma gota em U para baixo
w, h, y = 100, 50, 14
add('bolhas', 'bolhas', w, h,
    f'M0,{y} L32,{y} C32,{y+30} 68,{y+30} 68,{y} L100,{y}',
    note='linha com gotas em U (bordas de cima das folhas)')

# 2 SUSU: meandro ondulado
add('susu', 'susu', 60, 50,
    'M0,10 C0,40 30,40 30,25 C30,10 60,10 60,40'.replace('M0,10 C0,40 30,40 30,25 C30,10 60,10 60,40',
    'M0,12 L6,12 C6,40 24,40 24,26 L24,22 C24,12 36,12 36,22 L36,26 C36,40 54,40 54,12 L60,12'),
    note='meandro de Us encostados')

# 3 T-U: linha com U e um T entre eles
add('tu', 'T e U', 100, 70,
    ['M0,14 L30,14 C30,44 62,44 62,14 L100,14', 'M81,14 L81,54'],
    note='Us alternados com hastes em T')

# 4 triângulo-U
add('triu', 'triângulo e U', 120, 70,
    ['M0,16 L18,16 C18,52 54,52 54,16 L66,16 L84,46 L102,16 L120,16', 'M84,0 L84,16'],
    note='U e triângulo invertido pendurado')

# 5 cogumelos com hachura
d = ['M0,30 L10,30 C10,8 32,8 32,30 L46,30 C46,14 60,14 60,30 L80,30']
for i, x in enumerate(range(4, 80, 8)):
    d.append(P((x, 34), (x + (3 if i % 2 else -3), 46)))
add('cogumelo', 'cogumelos', 80, 54, d, note='bolhas para cima com risquinhos embaixo')

# 6 olho com cílios
d = ['M6,30 C20,12 60,12 74,30 Z'.replace(' Z', ''), 'M6,30 L74,30', 'M30,17 L30,30', 'M48,16 L48,30']
for k in range(7):
    t = (k + 1) / 8; x = 6 + 68 * t; yb = 30 - 72 * t * (1 - t) * 0.5 * 1.2
    a = math.atan2(-1, (t - .5) * 2.4)
    d.append(P((x, yb - 2), (x + 7 * math.cos(a), yb - 2 + 7 * math.sin(a))))
add('cilios', 'olho com cílios', 80, 44, d, dots=[(39, 24, 2.2)], note='olho fechado com cílios')

# 7 olho simples (meia lua com íris)
add('olho', 'olho', 90, 44, ['M8,32 C22,6 62,6 82,32 Z', 'M44,10 L44,32', 'M60,12 L60,32'],
    dots=[(52, 24, 2.4)], note='olho-cúpula com divisões')

# 8 raio / zigue-zague torto
add('raio', 'raio', 60, 60, 'M0,14 L20,8 L30,46 L36,20 L60,14', note='zigue-zague em raio')

# 9 mm: dois morrinhos e um plano
add('mm', 'mm', 90, 40,
    'M0,30 L4,30 C4,8 22,8 22,30 C22,8 40,8 40,30 L52,30 C52,22 60,22 60,30 L90,30',
    note='mm + morrinho pequeno')

# 10 quebra-cabeça (faixa dupla com encaixes alternados)
add('quebra', 'quebra-cabeça', 100, 84,
    ['M0,12 L20,12 C26,18 18,22 18,30 C18,40 38,40 38,30 C38,22 30,18 36,12 L100,12',
     'M0,72 L64,72 C70,66 62,62 62,54 C62,44 82,44 82,54 C82,62 74,66 80,72 L100,72'],
    note='duas bordas com encaixes de quebra-cabeça')

# 11 mola (laços sobrepostos)
pts = []
for i in range(0, 241):
    t = i / 240 * 2 * math.pi
    pts.append((40 * i / 240 + 14 * math.sin(t), 28 - 20 * math.cos(t)))
add('mola', 'mola', 40, 56, P(*pts), note='laços contínuos (folha das molas)')

# 12 laços / rabisco de laços (textura)
d = []
for row in range(4):
    y0 = 6 + row * 16; ph = 0.5 if row % 2 else 0
    pts = []
    for i in range(0, 241):
        t = i / 240 * 2 * math.pi * 2 + ph * math.pi
        pts.append((60 * i / 240 + 20 * math.sin(t), y0 + 7 - 7 * math.cos(t)))
    d.append(P(*pts))
add('lacos', 'laços', 60, 68, d, kind='textura', note='rabisco de laços compridos em fileiras')

# 13 corrente de símbolos (a faixa com pontos, cruzes e x)
d = ['M0,12 L20,12 C24,12 24,24 30,24 C36,24 36,12 40,12 L80,12',
     'M0,58 L20,58 C24,58 24,46 30,46 C36,46 36,58 40,58 L80,58',
     'M48,32 C52,26 58,26 60,32 M54,26 C56,32 56,38 52,42 M58,40 C60,36 64,36 66,40',
     'M14,30 L14,40 M9,35 L19,35']
add('corrente', 'corrente', 80, 70, d, dots=[(30, 35, 2.6), (44, 12, 3.6), (44, 58, 3.6), (72, 30, 2)],
    note='faixa dupla com pontos, cruz e o x')

# 14 x·  (o sinal repetido)
add('xponto', 'x ponto', 50, 40,
    ['M8,8 C16,14 18,22 14,32', 'M30,8 C22,16 20,24 24,32 C30,36 38,32 40,28'], dots=[(44, 20, 2.4)],
    note='o x com ponto que se repete na folha')

# 15 bolinhas para baixo (borda de gotas menores)
add('gotas', 'gotas', 60, 40, 'M0,12 L22,12 C22,30 38,30 38,12 L60,12', note='bordinha de gotas pequenas')

# 16 seta-flecha (dos símbolos com setas)
add('setas', 'setas', 70, 40, ['M4,20 C14,8 24,32 34,20 L58,20', 'M50,13 L60,20 L50,27 Z'], note='onda que vira seta')

json.dump(pats, open('/home/claude/simb/patterns.json', 'w'), ensure_ascii=False)
print(len(pats))
