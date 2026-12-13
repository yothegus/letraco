# Letraço

Jogo de palavras em grade, em português do Brasil. Ligue letras vizinhas (inclusive na diagonal) e ache o máximo de palavras antes que o tempo acabe. Roda direto no navegador, no celular ou no computador, sem servidor e sem instalar nada.

O dicionário tem 400.686 palavras do português brasileiro, com conjugações, plurais, nomes próprios comuns e estrangeirismos de uso cotidiano (mouse, shopping, selfie e similares).

> Projeto independente, sem vínculo com a Netflix nem com fabricantes de jogos de tabuleiro.

## Como jogar

- Arraste o dedo (ou o mouse) pelas letras vizinhas e solte para enviar a palavra.
- Vale escrever com ou sem acento: o jogo mostra sempre a grafia correta (`coração`, `ação`).
- O `Q` vem sempre junto com o `U`, na mesma casa.
- Tabuleiros 4×4, 5×5 e 6×6. A palavra mínima tem 3 letras no 4×4 e 4 letras nos maiores.
- De 1 a 6 pessoas no mesmo aparelho, cada uma na sua vez. Opcionalmente, palavras achadas por mais de uma pessoa não pontuam.
- No fim de cada rodada aparece o gabarito com todas as palavras possíveis, das mais comuns para as mais raras. As que foram achadas ficam em verde.

| Letras | Pontos |
| --- | --- |
| 3 ou 4 | 1 |
| 5 | 2 |
| 6 | 3 |
| 7 | 5 |
| 8 ou mais | 11 |

Também há um ranking das melhores rodadas por tamanho de tabuleiro, guardado no próprio aparelho.

## Rodar no seu computador

Precisa só do [Node.js](https://nodejs.org) 18 ou mais novo. Não há dependências para instalar.

```bash
npm start      # serve o jogo em http://localhost:8080
npm test       # roda os testes do núcleo do jogo
npm run build  # gera a pasta dist/
```

O jogo carrega o dicionário com `fetch`, por isso não abre com duplo clique em `index.html`. Para jogar sem servidor, use o arquivo único gerado pelo build (veja abaixo).

## Publicar no GitHub Pages

1. Crie um repositório no GitHub e envie este projeto para a branch `main`.
2. No repositório, abra **Settings → Pages** e, em **Source**, escolha **GitHub Actions**.
3. A cada `push` na `main`, o workflow `.github/workflows/pages.yml` roda os testes, gera o `dist/` e publica.

O jogo fica em `https://<seu-usuario>.github.io/<nome-do-repositorio>/`.

## O que o build gera

- `dist/index.html`, `dist/css/`, `dist/js/` e `dist/data/`: o site que vai para o GitHub Pages. O dicionário é um arquivo separado (cerca de 13,5 MB), que o navegador baixa uma vez, comprimido pelo servidor, e depois guarda em cache.
- `dist/letraco-standalone.html`: uma única página com CSS, JavaScript e dicionário embutidos. Abre direto do disco, sem servidor, e serve para jogar offline.

## Estrutura

```
index.html            página principal
css/style.css         estilos
js/core.js            normalização, Trie, resolvedor e gerador de tabuleiros (sem DOM)
js/game.js            telas e jogo no mesmo aparelho
js/online.js          partidas online (veja a nota abaixo)
js/rank.js            ranking
js/main.js            carrega o dicionário e inicia o jogo
data/dicionario_ptbr.json dicionário
scripts/build.js      gera dist/
scripts/serve.js      servidor local
test/core.test.js     testes
THIRD_PARTY_NOTICES.md créditos e licenças do dicionário
```

## Dicionário

`data/dicionario_ptbr.json` tem o formato:

```json
{ "CORACAO": ["coração", 8.35], "GATO": ["gato", 10.19] }
```

- A chave é a palavra em maiúsculas, sem acentos e com `Ç` virando `C`. É com ela que o jogo valida o que foi traçado.
- `entrada[0]` é a grafia original, com acentos, e é a que aparece na tela.
- `entrada[1]` é o índice ICF de raridade: quanto menor o número, mais comum é a palavra. O gabarito do fim da rodada segue essa ordem.

Na inicialização, o jogo monta uma Trie a partir das chaves. Ela valida os prefixos durante o traçado e acha todas as palavras possíveis do tabuleiro, com tamanho máximo igual ao número de casas da grade (16, 25 ou 36). A origem dos dados está em [Créditos e licenças](#créditos-e-licenças). Para trocar o vocabulário, substitua esse arquivo mantendo o formato e rode `npm run build`, que confere a estrutura.

## Partidas online e ranking global

Na versão publicada no Claude, as partidas online e o ranking global usam recursos que só existem lá (`claude.use("room")` e `claude.use("db")`). No GitHub Pages esses recursos não existem, então o jogo esconde o botão de jogar online e o ranking global, e mantém o jogo no mesmo aparelho e o ranking local. Essa parte fica isolada em `js/online.js` e `js/rank.js`, o que facilita ligar outro serviço no lugar, como Firebase ou WebRTC.

## Créditos e licenças

O dicionário foi construído a partir da base [fserb/pt-br](https://github.com/fserb/pt-br), distribuída sob a licença MIT, que reúne vocabulário de dicionários livres, entre eles o projeto VERO / LibreOffice (licenças LGPL v3 e MPL). O arquivo `data/dicionario_ptbr.json` é uma reorganização técnica dessa base: filtrada por tamanho de palavra, com chaves de busca sem acento.

Os avisos completos estão em [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). O jogo também mostra uma nota de créditos na tela **Sobre e créditos**, aberta pela tela inicial.
