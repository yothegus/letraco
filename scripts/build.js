#!/usr/bin/env node
/* Gera dist/ com duas versões do jogo, sem dependências:
   - dist/ (index.html + css/ + js/ + data/): o site para o GitHub Pages;
   - dist/letraco-standalone.html: um único arquivo com CSS, JS e dicionário embutidos, que abre direto do disco. */
const fs = require('fs');
const path = require('path');
const { norm } = require('../js/core.js');

const root = path.join(__dirname, '..');
const dist = path.join(root, 'dist');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

// 1. Valida o dicionário: { "CHAVE": ["grafia", icf] }
const dictText = read('data/dicionario_ptbr.json');
const D = JSON.parse(dictText);
const keys = Object.keys(D);
let diverge = 0;
for (const k of keys) {
  const e = D[k];
  if (!/^[A-Z]+$/.test(k) || !Array.isArray(e) || typeof e[0] !== 'string' || typeof e[1] !== 'number') {
    throw new Error(`Entrada inválida no dicionário: ${k}`);
  }
  if (norm(e[0]) !== k) diverge++;
}
console.log(`Dicionário: ${keys.length} palavras${diverge ? `, ${diverge} com grafia que não normaliza para a chave` : ''}.`);

// 2. Site: copia os arquivos para dist/
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });
for (const item of ['index.html', 'css', 'js', 'data']) {
  fs.cpSync(path.join(root, item), path.join(dist, item), { recursive: true });
}
fs.writeFileSync(path.join(dist, '.nojekyll'), '');

// 3. Arquivo único: embute CSS, scripts e dicionário no próprio HTML
const safe = (text, what) => {
  if (/<\/script|<!--/i.test(text)) throw new Error(`${what} contém uma sequência que quebraria o <script> embutido.`);
  return text;
};
let html = read('index.html');
html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, href) => `<style>\n${read(href)}</style>`);
html = html.replace(/<script src="([^"]+)"><\/script>/g, (_, src) => `<script>\n${safe(read(src), src)}</script>`);
html = html.replace('<!--DICT-->', () => `<script type="application/json" id="dict">${safe(dictText, 'data/dicionario_ptbr.json')}</script>`);
if (html.includes('<!--DICT-->') || /<script src=/.test(html)) throw new Error('O arquivo único ainda tem referências externas.');
fs.writeFileSync(path.join(dist, 'letraco-standalone.html'), html);

const mb = (p) => (fs.statSync(path.join(dist, p)).size / 1e6).toFixed(1) + ' MB';
console.log(`dist/index.html + data/dicionario_ptbr.json (${mb('data/dicionario_ptbr.json')})`);
console.log(`dist/letraco-standalone.html (${mb('letraco-standalone.html')})`);
