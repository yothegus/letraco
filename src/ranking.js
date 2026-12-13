/* Ranking global: um único Durable Object guarda, para cada tamanho de tabuleiro, as 100 melhores rodadas
   (uma por jogador). Não há contas: cada navegador tem um código anônimo, guardado só neste aparelho.
   As pontuações são enviadas pelo navegador e o servidor não tem como conferi-las, então só barra valores impossíveis. */
import { DurableObject } from 'cloudflare:workers';
import { TETO, limparNome } from './validar.js';

const GUARDA = 100;
const MOSTRA = 10;
const INTERVALO_JOGADOR_MS = 3000;
const POR_MINUTO_IP = 30;

export class Ranking extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.ultimo = new Map(); // codigo do jogador -> instante do último envio
    this.ips = new Map(); // ip -> { inicio, n }
  }

  async top(z) {
    if (!TETO[z]) return { erro: 'Tamanho de tabuleiro inválido.' };
    const lista = (await this.ctx.storage.get('top' + z)) ?? [];
    return { z, top: lista.slice(0, MOSTRA).map(({ n, s }) => ({ n, s })) };
  }

  async enviar(ip, corpo) {
    if (!corpo || typeof corpo !== 'object') return { erro: 'Pedido inválido.' };
    const { id, n, z, s } = corpo;
    if (typeof id !== 'string' || !/^[A-Za-z0-9-]{8,64}$/.test(id)) return { erro: 'Código de jogador inválido.' };
    if (!TETO[z]) return { erro: 'Tamanho de tabuleiro inválido.' };
    if (!Number.isInteger(s) || s < 1 || s > TETO[z]) return { erro: 'Pontuação inválida.' };

    const agora = Date.now();
    const janela = this.ips.get(ip);
    if (!janela || agora - janela.inicio > 60000) this.ips.set(ip, { inicio: agora, n: 1 });
    else if (++janela.n > POR_MINUTO_IP) return { erro: 'Envios demais. Tente mais tarde.', status: 429 };
    if (agora - (this.ultimo.get(id) ?? 0) < INTERVALO_JOGADOR_MS) return { erro: 'Aguarde um pouco.', status: 429 };
    this.ultimo.set(id, agora);
    if (this.ultimo.size > 5000) this.ultimo.clear();
    if (this.ips.size > 5000) this.ips.clear();

    const chave = 'top' + z;
    const lista = (await this.ctx.storage.get(chave)) ?? [];
    const nome = limparNome(n);
    const i = lista.findIndex((x) => x.id === id);
    if (i >= 0) {
      lista[i].n = nome; // o nome pode mudar, a melhor pontuação não diminui
      if (s > lista[i].s) {
        lista[i].s = s;
        lista[i].t = agora;
      }
    } else {
      lista.push({ id, n: nome, s, t: agora });
    }
    lista.sort((a, b) => b.s - a.s || a.t - b.t);
    await this.ctx.storage.put(chave, lista.slice(0, GUARDA));
    return { ok: true };
  }
}
