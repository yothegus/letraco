/* Porta de entrada do Cloudflare. Só /api/* chega aqui; o resto (página, CSS, JS e dicionário)
   é servido direto como arquivo estático, de graça e sem passar por este código.

   /api/ping           confirma que o servidor existe (o jogo usa isso para ligar o modo online)
   /api/sala/<codigo>  WebSocket da sala online
   /api/ranking        GET ?z=4|5|6 devolve as melhores pontuações; POST envia uma pontuação */
import { Sala } from './sala.js';
import { Ranking } from './ranking.js';

export { Sala, Ranking };

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });

const mesmaOrigem = (request, url) => {
  const origem = request.headers.get('Origin');
  if (!origem) return true; // clientes que não são navegador não mandam Origin
  try {
    return new URL(origem).host === url.host;
  } catch {
    return false;
  }
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;

    if (pathname === '/api/ping') return json({ app: 'letraco', ok: true });

    const sala = pathname.match(/^\/api\/sala\/([a-z0-9-]{1,48})$/);
    if (sala) {
      if (request.headers.get('Upgrade') !== 'websocket') return json({ erro: 'Use uma conexão WebSocket.' }, 426);
      if (!mesmaOrigem(request, url)) return json({ erro: 'Origem não permitida.' }, 403);
      return env.SALA.get(env.SALA.idFromName(sala[1])).fetch(request);
    }

    if (pathname === '/api/ranking') {
      const ranking = env.RANKING.get(env.RANKING.idFromName('global'));
      if (request.method === 'GET') {
        const z = Number(url.searchParams.get('z'));
        const res = await ranking.top(z);
        return json(res.erro ? { erro: res.erro } : res, res.erro ? 400 : 200);
      }
      if (request.method === 'POST') {
        if (!mesmaOrigem(request, url)) return json({ erro: 'Origem não permitida.' }, 403);
        let corpo;
        try {
          const texto = await request.text();
          if (texto.length > 1024) return json({ erro: 'Corpo grande demais.' }, 413);
          corpo = JSON.parse(texto);
        } catch {
          return json({ erro: 'JSON inválido.' }, 400);
        }
        const ip = request.headers.get('CF-Connecting-IP') || 'desconhecido';
        const res = await ranking.enviar(ip, corpo);
        return json(res, res.erro ? (res.status || 400) : 200);
      }
      return json({ erro: 'Método não permitido.' }, 405);
    }

    if (pathname.startsWith('/api/')) return json({ erro: 'Não encontrado.' }, 404);
    return env.ASSETS.fetch(request); // rede de segurança: normalmente os arquivos nem chegam aqui
  },
};
