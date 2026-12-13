# Letraço

Jogo de palavras em grade, em português do Brasil. Ligue letras vizinhas (inclusive na diagonal) e ache o máximo de palavras antes que o tempo acabe. Roda direto no navegador, no celular ou no computador. O jogo no mesmo aparelho não precisa de servidor; as partidas online e o ranking global funcionam quando o projeto é publicado no Cloudflare (veja mais abaixo).

O dicionário tem 400.686 palavras do português brasileiro, com conjugações, plurais, nomes próprios comuns e estrangeirismos de uso cotidiano (mouse, shopping, selfie e similares).

> Projeto independente, sem vínculo com a Netflix nem com fabricantes de jogos de tabuleiro.

## Como jogar

- Arraste o dedo (ou o mouse) pelas letras vizinhas e solte para enviar a palavra.
- Vale escrever com ou sem acento: o jogo mostra sempre a grafia correta (`coração`, `ação`).
- O `Q` vem sempre junto com o `U`, na mesma casa.
- Tabuleiros 4×4, 5×5 e 6×6. A palavra mínima tem 3 letras no 4×4 e 4 letras nos maiores.
- De 1 a 6 pessoas no mesmo aparelho, cada uma na sua vez. Opcionalmente, palavras achadas por mais de uma pessoa não pontuam.
- Online (só na versão com servidor): até 12 pessoas na mesma sala, cada uma no seu aparelho, jogando o mesmo tabuleiro ao mesmo tempo.
- No fim de cada rodada aparece o gabarito com todas as palavras possíveis, das mais comuns para as mais raras. As que foram achadas ficam em verde.

| Letras | Pontos |
| --- | --- |
| 3 ou 4 | 1 |
| 5 | 2 |
| 6 | 3 |
| 7 | 5 |
| 8 ou mais | 11 |

Também há um ranking das melhores rodadas por tamanho de tabuleiro, guardado no próprio aparelho. Na versão com servidor, há ainda um ranking global.

## Rodar no seu computador

Precisa do [Node.js](https://nodejs.org) 18 ou mais novo (o teste do servidor usa o `WebSocket` do Node 22).

```bash
npm start        # só o jogo, em http://localhost:8080 (sem online nem ranking global)
npm install      # uma vez, para o jogo com online (instala o wrangler)
npm run dev      # jogo com online e ranking global, em http://localhost:8787
npm test         # testes do núcleo do jogo e do servidor
npm run build    # gera a pasta dist/
```

O jogo carrega o dicionário com `fetch`, por isso não abre com duplo clique em `index.html`. Para jogar sem servidor, use o arquivo único gerado pelo build (veja abaixo).

O teste do servidor sobe uma cópia local do Cloudflare (`wrangler dev`). Se o `npm install` não tiver sido feito, esse teste é pulado.

## Publicar no GitHub Pages

1. Crie um repositório no GitHub e envie este projeto para a branch `main`.
2. No repositório, abra **Settings → Pages** e, em **Source**, escolha **GitHub Actions**.
3. A cada `push` na `main`, o workflow `.github/workflows/pages.yml` roda os testes, gera o `dist/` e publica.

Sem o workflow, há uma alternativa mais simples: em **Settings → Pages**, escolha **Deploy from a branch**, branch `main` e pasta `/ (root)`. Funciona porque o `index.html` está na raiz e o dicionário em `data/`.

O jogo fica em `https://<seu-usuario>.github.io/<nome-do-repositorio>/`. No GitHub Pages não há servidor, então o botão de jogar online e o ranking global ficam escondidos; o jogo no mesmo aparelho e o ranking local funcionam normalmente.

## Publicar no Cloudflare (online e ranking global)

O Cloudflare hospeda a página e o servidor juntos, então este caminho substitui o GitHub Pages. O repositório continua no GitHub, e o Cloudflare publica de novo a cada `push`.

1. No painel do Cloudflare, abra **Workers & Pages → Create application** e escolha importar um repositório do **GitHub**.
2. Autorize o Cloudflare a ler o repositório e selecione-o.
3. Confira que o **nome do projeto** é `letraco`, igual ao campo `name` de `wrangler.jsonc`. Se for outro, o build falha.
4. Deixe o **Build command** vazio (o `wrangler.jsonc` já manda rodar `node scripts/build.js`) e o **Deploy command** como `npx wrangler deploy`.
5. Desative as compilações de branches que não sejam a `main`, se o painel oferecer essa opção.
6. Conclua. Depois do primeiro build, o jogo abre em `https://letraco.<sua-conta>.workers.dev`, já com o botão **Jogar online**.

Para publicar do seu computador, sem passar pelo GitHub, rode `npx wrangler login` e depois `npm run deploy`.

Os nomes dos botões no painel podem mudar com o tempo. Os limites do plano gratuito (requisições, tempo de uso dos Durable Objects e mensagens de WebSocket) estão na documentação do Cloudflare, e vale conferir antes de divulgar o jogo para muita gente.

## O que o build gera

- `dist/index.html`, `dist/css/`, `dist/js/` e `dist/data/`: o site que vai para o GitHub Pages. O dicionário é um arquivo separado (cerca de 13,5 MB), que o navegador baixa uma vez, comprimido pelo servidor, e depois guarda em cache.
- `dist/letraco-standalone.html`: uma única página com CSS, JavaScript e dicionário embutidos. Abre direto do disco, sem servidor, e serve para jogar offline.

## Estrutura

```
index.html            página principal
css/style.css         estilos
js/core.js            normalização, Trie, resolvedor e gerador de tabuleiros (sem DOM)
js/game.js            telas e jogo no mesmo aparelho
js/net.js             conexão com as salas do Cloudflare (WebSocket)
js/online.js          partidas online
js/rank.js            ranking local e global
js/main.js            carrega o dicionário e inicia o jogo
data/dicionario_ptbr.json dicionário
src/worker.js         servidor do Cloudflare: rotas /api/sala e /api/ranking
src/sala.js           uma sala online (Durable Object com WebSocket)
src/ranking.js        ranking global (Durable Object)
src/validar.js        confere nomes, tabuleiros e resultados recebidos
wrangler.jsonc        configuração do Cloudflare
scripts/build.js      gera dist/
scripts/serve.js      servidor local só para o jogo
test/                 testes do núcleo, da validação e do servidor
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

**Como funciona.** Cada código de sala é um Durable Object do Cloudflare. A sala guarda, para cada pessoa conectada, o nome, a partida em andamento e o resultado, e repassa isso a todos por WebSocket. Quem inicia a partida sorteia o tabuleiro, e todos os outros recebem as mesmas letras. Quem sai ou perde a conexão some da sala, e o navegador tenta voltar sozinho. O ranking global é outro Durable Object, que guarda as 100 melhores rodadas de cada tamanho de tabuleiro, uma por jogador.

**Limites.** Até 12 pessoas por sala. Cada pessoa pode mandar cerca de 10 mensagens por segundo, e quem passa disso é desconectado. As mensagens recebidas são conferidas pelo servidor (formato, tamanho, letras do tabuleiro, tempo de partida, nome com até 12 caracteres).

**Onde o jogo roda em cada lugar:**

| Onde | Jogo no mesmo aparelho | Online | Ranking global |
| --- | --- | --- | --- |
| Cloudflare (`npm run deploy`) | sim | sim | sim |
| `npm run dev` | sim | sim | sim |
| GitHub Pages ou `npm start` | sim | escondido | escondido |
| `letraco-standalone.html` | sim | escondido | escondido |
| Página publicada no Claude | sim | só para quem está logado | só para quem está logado |

O jogo decide sozinho: ao abrir, pergunta a `api/ping`. Se o servidor responde, liga o online; se não, esconde os botões.

**Atenção: as pontuações são confiáveis só entre amigos.** O dicionário tem 13,5 MB e fica no navegador, não no servidor. Por isso quem confere as palavras e soma os pontos é o navegador de cada jogador, e o servidor só confere se a pontuação é possível para aquele tamanho de tabuleiro (tetos de 2.500, 8.000 e 17.000 pontos no 4×4, 5×5 e 6×6) e limita a frequência dos envios. Alguém que mexa no código da página ainda consegue mandar uma pontuação alta que seja plausível. O ranking global também não filtra nomes impróprios, e o ranking mostra a pontuação da rodada antes de descontar as palavras repetidas.

## Créditos e licenças

O dicionário foi construído a partir da base [fserb/pt-br](https://github.com/fserb/pt-br), distribuída sob a licença MIT, que reúne vocabulário de dicionários livres, entre eles o projeto VERO / LibreOffice (licenças LGPL v3 e MPL). O arquivo `data/dicionario_ptbr.json` é uma reorganização técnica dessa base: filtrada por tamanho de palavra, com chaves de busca sem acento.

Os avisos completos estão em [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). O jogo também mostra uma nota de créditos na tela **Sobre e créditos**, aberta pela tela inicial.
