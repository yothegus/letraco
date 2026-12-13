/* Inicialização: carrega dicionario_ptbr.json, monta a Trie e abre a tela inicial.
   Se a página tiver o dicionário embutido (<script id="dict">, versão de arquivo único), usa esse. */
const DICT_URL='data/dicionario_ptbr.json';
const showStatus=t=>{app.innerHTML=`<p class="sub" style="text-align:center;margin:30vh 0 0">${t}</p>`};
async function loadDict(){
 const el=$('#dict');
 if(el){const d=JSON.parse(el.textContent);el.remove();return d}
 const r=await fetch(DICT_URL);
 if(!r.ok)throw new Error('HTTP '+r.status);
 return r.json()}
async function boot(){
 try{
  showStatus('Carregando o dicionário…');
  D=await loadDict();
  showStatus('Montando a árvore de palavras…');
  await new Promise(r=>setTimeout(r,30)); // deixa a mensagem aparecer antes do trabalho pesado
  buildTrie(Object.keys(D));
 }catch(e){
  showStatus(location.protocol=='file:'
   ?'O navegador não deixa ler o dicionário abrindo o arquivo direto. Use a versão de arquivo único (letraco-standalone.html) ou rode <b>npm start</b> e abra http://localhost:8080.'
   :'Não consegui carregar o dicionário. Recarregue a página.');
  return}
 home();
 if(await initOnline()&&RE===home&&!OM)home(); // só redesenha se o online ficou disponível
}
boot();
