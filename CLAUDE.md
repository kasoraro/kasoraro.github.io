# kaso site

Site pessoal do artista **Kaso** (kasoraro.github.io), publicado pelo GitHub Pages direto da branch `main` deste repositório. Não tem build: é HTML, CSS e JS puros. O que for para a `main` entra no ar em ~1 minuto.

O dono do site fala português. **Toda a interface, textos e mensagens de commit são em português do Brasil.**

## Estrutura

```
index.html, estilo.css, script.js   portfólio principal (quadros com moldura, abas de vidro)
obras.html, loja.html               obras e loja
atelie.html/.css/.js                ateliê interativo (cenário com quadros e personagem)
img/                                imagens do site (WebP; os .jpg originais ficam guardados)
img/molduras/                       molduras fatiadas usadas com border-image (--m, --t)
design-room/                        página "secreta" de criação (detalhes abaixo)
ferramentas/                        scripts de apoio (gerar peças TT; polos e manga longa — polo-flat.py, `node gerar-polos.js [polo|longa|polo-longa]`, `python3 adicionar-polos.py [mesmo]` —; chapéu; favorito). Saída em ferramentas/saida/ (ignorada)
```

## Design room (`design-room/`)

Página protegida por senha no navegador (só o hash SHA-256 fica no código, em `PASS_HASH`; o login é lembrado em `sessionStorage`/`localStorage` como `dr.ok`). **Nunca escreva a senha em texto puro** em arquivos do repositório — ele é público.

- `index.html` — só redireciona para `arquivo.html` (o board/moodboard foi tirado por ser pesado; os dados `dr.boards`/`dr.board.*` continuam e aparecem no arquivo em "do board" e no guarda-roupa).
- `arquivo.html` — **arquivo** (entrada do design room, com o login): ver tudo que foi produzido (inclusive **looks** salvos no guarda-roupa: ver grande, renomear, baixar, apagar, reabrir no guarda-roupa) + ferramentas escrever, fundir, misturar.
- `guarda-roupa.html` — **guarda-roupa**: personagem original (corpo inteiro, 8 cabeças, SVG no próprio arquivo, com unhas de cor escolhível) veste as peças; ao lado, quadro num cavalete (3/4 da altura do personagem; clicar no quadro seleciona o cavalete para mover/diminuir). Camadas: SVG de trás (fundo — cor ou arte — e cavalete), quadro em HTML (moldura fatiada), SVG da frente (personagem e peças, sempre na frente do cavalete). Sem limite por categoria; peças mudam de tamanho/posição/ordem no personagem e no card (alça, roda, `[` `]`, duplo clique volta). Tesoura: contorno à mão por peça (`dr.cortes`, pontos normalizados) vale nas duas vistas. Arraste da grade: personagem (veste no ponto), quadro (arte do cavalete), bolinha do fundo (arte de fundo), card, categoria ou autoral/de outros (corrige etiqueta, salva também no board). Imagens do computador (arrastadas ou coladas com Ctrl+V — arquivo, imagem copiada ou link) vão para um board "guarda-roupa" e já entram no personagem (ou no card, se a vista for card). Baixa PNG da cena ou do card. O marcador (salvar) guarda o look em `Motor.looks` (`dr.looks` no localStorage + imagem no IndexedDB, com o estado completo para reabrir).
- `motor.js` — motor compartilhado (`window.Motor`): símbolos, padrões, misturas (`mixSVG`, vistas frente/costas/tecido/chapéu), marcas de texto, categorias (`SUBS`, `subNome`), armazenamento de imagens no IndexedDB (`imgs`), favoritos, divisórias arrastáveis.
- `linguagem-dados.js` — dados da linguagem visual: `SIMBOLOS`, `PADROES`, `PALETAS` (Sanzo Wada), `CAMISETA`, `CHAPEU`, `POLO` (vistas extras geradas por `ferramentas/polo-flat.py`: `polo-frente`/`polo-costas`, `polo-longa-frente`/`polo-longa-costas`, `longa-frente`/`longa-costas` (camiseta manga longa); contorno de recorte num caminho só — o rsvg erra com vários — e linhas por cima), `MISTURAS_PRONTAS`. Caminhos SVG compactados (coordenadas relativas e inteiras nos padrões grandes).
- `acervo.json` + `acervo.js` — catálogo de peças. **Os dois precisam ficar iguais**: `acervo.js` é `window.ACERVO = <json>;` gerado a partir do `acervo.json`.
- `acervo/<id>/` — imagens de cada peça (`thumb.webp`, `frente.webp`, `costas.webp`, `padrao.*`).

### Campos de uma peça do acervo
`id, title, cat (estampa/coleção), group, kind (flat|foto|arte|mockup), sub (tipo de peça), tipo (roupa|fit|arte), colors, img, thumb, w, h` e opcionais `back, tile, tw, th, mix, views, peca` (`peca`: `chapeu`, `polo`, `polo-longa` ou `manga-longa`; `Motor.vistaDe(a,lado)` escolhe a vista certa).

Tipos de peça (`sub`), na ordem de `Motor.SUBS`: camiseta, polo, camisa, regata, moletom, jaqueta, calça, short, saia, vestido, sapato, touca, boné, chapéu, óculos, anel, colar, brinco, bolsa, cinto, acessório, fit, arte (+ `roupa` = genérico).

### Nuvem (Supabase)
- `nuvem-config.js` (url + chave anon/publishable do Supabase; vazio = desligado, volta a senha antiga), `nuvem.js` (login Google, sincronização, imagens, backup, envio do acervo), `sw.js` (service worker que serve `acervo/`, `acervo.js` e `acervo.json` da pasta privada, com cache). Banco e regras: `ferramentas/supabase.sql`.
- Sincroniza toda chave `dr.*` do localStorage, menos as do aparelho (`dr.ok`, `dr.nuvem.*`, `dr.div.*`, `dr.mini`, `dr.nav`, `dr.ver`, `dr.lang.ver`, `dr.mix.editar`, `dr.clip*`; lista `LOCAIS` em `nuvem.js`). Chave nova com `dr.` já sobe sozinha (tabela `dados`, valor = texto exato do localStorage; vale o último que salvou; fila local em `dr.nuvem.pend`). Imagens do IndexedDB vão para `design-room/img/<chave>` no bucket.
- Só quem está na tabela `donos` lê/grava (RLS). Nunca coloque a chave `service_role` no repositório.
- Teste local sem Supabase: um servidor falso de PostgREST/Storage + Playwright, trocando `nuvem-config.js` e o supabase-js do CDN por rotas.

### Onde ficam os dados do usuário
Sem a nuvem ligada, tudo é local ao navegador de quem usa (com ela, as chaves `dr.*` também ficam no Supabase):
- `localStorage`: `dr.boards`, `dr.board.<id>`, `dr.lang` (símbolos/frases/misturas criados, favoritos), `dr.guarda` (look do guarda-roupa, com ajustes de posição/tamanho em `aj`), `dr.autoral` (marcações autoral/de outros), `dr.tags` (categorias corrigidas no guarda-roupa), `dr.cortes` (recortes à mão), `dr.div.*` (tamanho das divisórias), `dr.mini`.
- IndexedDB `dr-imagens`: imagens grandes dos boards; no `localStorage` o item guarda só `idb:<chave>` (ver `Motor.imgs`).

Ou seja: imagens importadas pelo usuário **não estão no repositório** e você não consegue vê-las daqui.

### Trazer imagens de fora
- Arquivo `.txt` com uma imagem por linha, `categoria [autoral] url` (ex.: `calça https://...` ou `calça autoral https://...`). Arrastar no board importa tudo em grade, já com categoria. O import tenta direto e depois por proxies de imagem (wsrv.nl, images.weserv.nl, corsproxy.io).
- Favorito "→ design room" (código em `ferramentas/favorito-levar.js`, embutido no board no modal "trazer"): roda na página do Pinterest/Instagram, junta as imagens, chuta a categoria pela primeira peça citada no texto alternativo, marca `autoral` quando a página é do próprio Kaso (obrigadokaso/kasoraro) e baixa o `.txt`.
- Miro: veja o comando `/importar-miro`. Os links de imagem do Miro vencem em ~45 min.
- `.zip` / backup `.rtb` do Miro também são aceitos (imagens extraídas no navegador).

## Estilo e princípios de interface
- Branco, Helvetica pequena, títulos em Arial Black, pílulas arredondadas; molduras fatiadas do site principal.
- **Interface mínima**: o dono pediu pouca informação visual e poucos botões. Ações secundárias vão para menus `⋯`; nada de textos explicativos fixos, etiquetas sobre imagens ou contadores desnecessários.
- Desempenho: evitar `backdrop-filter` no design room, renderizar vetores como `<img>` de SVG, `content-visibility:auto` em grades grandes, imagens em WebP.
- Desenhos de personagem devem ser originais (nada de personagens conhecidos).

## Como testar
```bash
python3 -m http.server 8766          # na raiz do repositório
# abra http://localhost:8766/ e http://localhost:8766/design-room/
```
Testes automatizados foram feitos com Playwright + Chrome (login preenchendo `#pw`), conferindo screenshots e erros de console. Depois de editar scripts embutidos, valide a sintaxe:
```bash
node -e "const s=require('fs').readFileSync('design-room/index.html','utf8');[...s.matchAll(/<script>([\s\S]*?)<\/script>/g)].forEach(m=>new Function(m[1]))"
```

## Publicar
Commit e push direto na `main` (é o que o GitHub Pages serve). Mensagens de commit em português, curtas, dizendo o que mudou para quem usa o site.
