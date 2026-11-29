---
description: Gera um .txt com as imagens de um board do Miro (com categoria) para arrastar no design room
argument-hint: <link do board do Miro>
---

Gere um arquivo de importação para o design room a partir do board do Miro: $ARGUMENTS

1. Com o conector do Miro, liste todas as imagens do board (`canvas_search` em modo `matches` com o padrão `re:<image[^>]*>`, paginando com `cursor` até o fim).
2. Para cada imagem, pegue o link de download (`image_get_url` com `?moveToWidget=<id>`). Os links vencem em ~45 minutos: gere todos de uma vez, no fim.
3. Dê uma categoria a cada imagem usando os tipos de `Motor.SUBS` (camiseta, camisa, regata, moletom, jaqueta, calça, short, saia, vestido, sapato, touca, boné, chapéu, óculos, anel, colar, brinco, bolsa, cinto, acessório, fit, arte). Se não der para ver a imagem, use `roupa`.
4. Escreva um `.txt` com uma linha por imagem no formato `categoria url` e entregue o arquivo.
5. Diga ao usuário até que horas os links valem e para arrastar o `.txt` no board do design room (Ctrl+Shift+R antes).
