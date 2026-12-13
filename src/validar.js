/* Regras de validação do servidor, sem dependência do Cloudflare (por isso testáveis em Node). */

export const MAX_NOME = 12;
const MAX_PALAVRAS = 400;
const MAX_BYTES_RESULTADO = 3200;

// Teto de pontos de uma rodada, por tamanho de tabuleiro: cerca de 1,5 vez o maior total
// medido em tabuleiros sorteados com o dicionário (1607, 5356 e 11432).
export const TETO = { 4: 2500, 5: 8000, 6: 17000 };

const finito = (x) => typeof x === 'number' && Number.isFinite(x);

export function limparNome(n) {
  const nome = typeof n === 'string' ? n.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, MAX_NOME) : '';
  return nome || 'Jogador';
}

/* Valida e reconstrói cada campo de presença da sala; devolve undefined se for inválido.
     n  nome
     g  partida: { id, size, secs, dd, c }  (c = letras do tabuleiro)
     r  resultado: { id, f }                (f = palavras achadas, chaves em maiúsculas) */
export function limpar(campo, v) {
  if (campo === 'n') return typeof v === 'string' ? limparNome(v) : undefined;
  if (campo === 'g') {
    if (!v || typeof v !== 'object' || !finito(v.id) || ![4, 5, 6].includes(v.size)) return undefined;
    if (!Number.isInteger(v.secs) || v.secs < 30 || v.secs > 180) return undefined;
    if (!Array.isArray(v.c) || v.c.length !== v.size * v.size) return undefined;
    if (!v.c.every((x) => typeof x === 'string' && /^(qu|[a-z])$/.test(x))) return undefined;
    return { id: v.id, size: v.size, secs: v.secs, dd: !!v.dd, c: v.c.slice() };
  }
  if (campo === 'r') {
    if (!v || typeof v !== 'object' || !finito(v.id) || !Array.isArray(v.f)) return undefined;
    if (v.f.length > MAX_PALAVRAS) return undefined;
    if (!v.f.every((x) => typeof x === 'string' && /^[A-Z]{1,40}$/.test(x))) return undefined;
    if (JSON.stringify(v.f).length > MAX_BYTES_RESULTADO) return undefined;
    return { id: v.id, f: v.f.slice() };
  }
  return undefined;
}
