const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const core = require('../js/core.js');

const grid = (s) => s.split(' ');

test('norm: maiúsculas, sem acentos e Ç vira C', () => {
  assert.strictEqual(core.norm('Coração'), 'CORACAO');
  assert.strictEqual(core.norm('AÇÃO'), 'ACAO');
  assert.strictEqual(core.norm('pingüim'), 'PINGUIM');
  assert.strictEqual(core.norm('maçã'), 'MACA');
});

test('solve: acha palavras por caminhos de casas vizinhas, sem repetir casa', () => {
  core.buildTrie(['GATO', 'GATOS', 'TOGA', 'SOGA', 'CASA', 'GAGA']);
  core.mkNB(4);
  // G A T O
  // x x x S   (x = letras que não formam nada)
  const g = grid('g a t o x x x s x x x x x x x x');
  const w = core.solve(g);
  assert.ok(w.has('GATO'));
  assert.ok(w.has('GATOS'), 'S fica embaixo do O');
  assert.ok(!w.has('CASA'));
  assert.ok(!w.has('GAGA'), 'não pode reutilizar a mesma casa');
});

test('solve: tamanho mínimo é 3 no 4x4 e 4 nos tabuleiros maiores', () => {
  core.buildTrie(['SOL', 'SOLA']);
  core.mkNB(4);
  assert.ok(core.solve(grid('s o l a x x x x x x x x x x x x')).has('SOL'));
  core.mkNB(5);
  const g5 = grid('s o l a x x x x x x x x x x x x x x x x x x x x x');
  const w5 = core.solve(g5);
  assert.ok(!w5.has('SOL'), 'SOL tem 3 letras e é curta demais no 5x5');
  assert.ok(w5.has('SOLA'));
});

test('solve: o tamanho máximo da palavra é o número de casas da grade', () => {
  const dezesseis = 'QU'.repeat(8), dezoito = 'QU'.repeat(9);
  core.buildTrie([dezesseis, dezoito]);
  core.mkNB(4);
  const w = core.solve(Array(16).fill('qu')); // cada casa vale 2 letras
  assert.ok(w.has(dezesseis), '16 letras cabem em 16 casas');
  assert.ok(!w.has(dezoito), '18 letras passam do limite de 16');
});

test('solve: casa "qu" conta como duas letras', () => {
  core.buildTrie(['QUASE']);
  core.mkNB(4);
  const w = core.solve(grid('qu a s e x x x x x x x x x x x x'));
  assert.ok(w.has('QUASE'));
});

test('gabarito: ordena por ICF crescente (mais comuns primeiro) e desempata em ordem alfabética', () => {
  const D = { CASA: ['casa', 7.1], ACAO: ['ação', 8.4], ALMA: ['alma', 8.4], RARO: ['raro', 12.9] };
  assert.deepStrictEqual(core.gabarito(['RARO', 'ALMA', 'CASA', 'ACAO'], D), ['CASA', 'ACAO', 'ALMA', 'RARO']);
});

const dictFile = path.join(__dirname, '..', 'data', 'dicionario_ptbr.json');
test('com o dicionário real: tabuleiros 4x4, 5x5 e 6x6 só têm palavras do dicionário', { skip: !fs.existsSync(dictFile) }, () => {
  const D = JSON.parse(fs.readFileSync(dictFile, 'utf8'));
  core.buildTrie(Object.keys(D));
  for (const n of [4, 5, 6]) {
    const b = core.gen(n);
    assert.strictEqual(b.g.length, n * n);
    assert.ok(b.w.size > 0, `o tabuleiro ${n}x${n} tem palavras`);
    const { N, MIN } = core.limits();
    assert.strictEqual(N, n);
    for (const k of b.w) {
      assert.ok(D[k], `${k} existe no dicionário`);
      assert.ok(k.length >= MIN && k.length <= n * n);
    }
    const ordem = core.gabarito(b.w, D).map((k) => D[k][1]);
    assert.deepStrictEqual(ordem, [...ordem].sort((a, b) => a - b));
  }
  assert.strictEqual(D.CORACAO[0], 'coração');
});
