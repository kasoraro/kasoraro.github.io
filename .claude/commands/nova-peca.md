---
description: Adiciona uma peça nova (imagem) ao acervo do design room com categoria e miniatura
argument-hint: <caminho da imagem> <tipo de peça> [título]
---

Adicione ao acervo do design room a peça: $ARGUMENTS

1. Converta a imagem para WebP (máx. 1400 px) em `design-room/acervo/<id>/frente.webp` e gere `thumb.webp` (máx. 480 px). Use um `id` curto em minúsculas, com hífens.
2. Acrescente a entrada em `design-room/acervo.json` com `id, title, cat, group, kind:"foto", sub, tipo, colors (3 cores dominantes), note:"", img, w, h, thumb`.
   - `sub` é o tipo de peça (ver `Motor.SUBS` no CLAUDE.md); `tipo` é `roupa`, `fit` ou `arte`.
3. Regere `design-room/acervo.js` como `window.ACERVO = <json>;` a partir do `acervo.json`.
4. Teste localmente (`python3 -m http.server 8766`) que a peça aparece no acervo e no guarda-roupa, depois faça commit e push na `main`.
