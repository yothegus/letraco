/* Uma sala online = um Durable Object. Cada pessoa conectada tem um "estado" (presença) com até três campos:
     n  nome
     g  partida em andamento: { id, size, secs, dd, c } (c = letras do tabuleiro)
     r  resultado: { id, f } (f = palavras achadas, como chaves em maiúsculas)
   A sala só guarda e repassa esses estados a todos; quem confere as palavras é o navegador de cada jogador.
   Usa WebSockets com hibernação: uma sala parada não consome processamento. */
import { DurableObject } from 'cloudflare:workers';
import { limpar } from './validar.js';

export const MAX_PESSOAS = 12;
const MAX_MENSAGEM = 8192;

export class Sala extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.pres = new Map(); // id da conexão -> presença
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => {
      const salvo = await ctx.storage.list({ prefix: 'p:' });
      const vivos = new Set(ctx.getWebSockets().map((w) => w.deserializeAttachment()?.id));
      for (const [chave, presenca] of salvo) {
        const id = chave.slice(2);
        if (vivos.has(id)) this.pres.set(id, presenca);
        else await ctx.storage.delete(chave); // conexão que não existe mais
      }
    });
  }

  async fetch(request) {
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('Use WebSocket.', { status: 426 });
    const { 0: cliente, 1: servidor } = new WebSocketPair();
    this.ctx.acceptWebSocket(servidor);

    if (this.pres.size >= MAX_PESSOAS) { // só contam quem entrou de fato; uma conexão recusada ainda pode demorar a fechar
      servidor.send(JSON.stringify({ t: 'cheia' })); // o aviso por mensagem chega na hora; o fechamento pode demorar
      servidor.close(4001, 'sala cheia');
      return new Response(null, { status: 101, webSocket: cliente });
    }

    const id = crypto.randomUUID().slice(0, 8);
    servidor.serializeAttachment({ id, k: 30, t: Date.now() });
    this.pres.set(id, {});
    await this.ctx.storage.put('p:' + id, {});
    servidor.send(JSON.stringify({ t: 'hello', id, now: Date.now() }));
    this.transmitir();
    return new Response(null, { status: 101, webSocket: cliente });
  }

  async webSocketMessage(ws, mensagem) {
    const att = ws.deserializeAttachment();
    if (!att) return;

    // limite de ritmo: 10 mensagens por segundo, com rajada de até 30
    const agora = Date.now();
    att.k = Math.min(30, (att.k ?? 30) + (agora - (att.t ?? agora)) / 100) - 1;
    att.t = agora;
    if (att.k < 0) {
      ws.close(4008, 'mensagens demais');
      return;
    }
    ws.serializeAttachment(att);

    if (typeof mensagem !== 'string' || mensagem.length > MAX_MENSAGEM) return;
    let m;
    try {
      m = JSON.parse(mensagem);
    } catch {
      return;
    }
    if (!m || m.t !== 'presence' || !m.patch || typeof m.patch !== 'object' || Array.isArray(m.patch)) return;

    const atual = this.pres.get(att.id) ?? {};
    const nova = m.replace ? {} : { ...atual };
    for (const campo of ['n', 'g', 'r']) {
      if (!(campo in m.patch)) continue;
      const v = m.patch[campo];
      if (v === null) {
        delete nova[campo];
        continue;
      }
      const limpo = limpar(campo, v);
      if (limpo !== undefined) nova[campo] = limpo;
    }
    this.pres.set(att.id, nova);
    await this.ctx.storage.put('p:' + att.id, nova);
    this.transmitir();
  }

  async webSocketClose(ws) {
    await this.sair(ws);
  }

  async webSocketError(ws) {
    await this.sair(ws);
  }

  async sair(ws) {
    const att = ws.deserializeAttachment();
    if (att?.id && this.pres.delete(att.id)) {
      await this.ctx.storage.delete('p:' + att.id);
    }
    if (this.pres.size === 0) await this.ctx.storage.deleteAll();
    else this.transmitir();
  }

  transmitir() {
    const msg = JSON.stringify({
      t: 'peers',
      now: Date.now(),
      peers: [...this.pres].map(([id, presence]) => ({ id, presence })),
    });
    for (const ws of this.ctx.getWebSockets()) {
      if (!ws.deserializeAttachment()?.id) continue; // conexão recusada
      try {
        ws.send(msg);
      } catch {
        // conexão já fechada; o evento de fechamento cuida da limpeza
      }
    }
  }
}
