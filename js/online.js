/* Recursos online e ranking global dependem do ambiente de páginas (artefatos) do Claude, que expõe `claude.use`.
   Fora dele, por exemplo no GitHub Pages, esse objeto não existe: RM e DB ficam nulos e a interface esconde o online. */
let RM=null,DB=null,UID=null,OR=null,UN=null,OP=[],OM='',GID=0,GRP=null,CODE='';
let API=false,UC=null;
async function initOnline(){
 if(typeof claude!=='undefined'&&claude&&typeof claude.use==='function'){
  try{const u=await claude.use('user');UID=u?await u.id():null;DB=await claude.use('db');RM=await claude.use('room')}catch(e){}
  return !!(RM||DB)}
 if(await NET.ping()){API=true;RM=NET;return true} // servidor do Cloudflare: salas e ranking global
 return false}
const srvNow=()=>OR&&OR.now?OR.now():Date.now();
function jogadorId(){
 let id=store('letraco-id');
 if(typeof id!=='string'||!/^[A-Za-z0-9-]{8,64}$/.test(id)){id=(crypto.randomUUID?crypto.randomUUID():Math.random().toString(36).slice(2)+Date.now().toString(36));store('letraco-id',id)}
 return id}
async function submit(z,s,n){
 if(s<=0)return;
 if(API){try{await fetch('api/ranking',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:jogadorId(),n,z,s})})}catch(e){}return}
 if(!DB||!UID)return;try{const d=DB.doc('rank/'+UID),o=(await d.get()).data()||{},k='b'+z;if(s>(o[k]||0)||o.n!=n)await d.set({...o,n,[k]:Math.max(s,o[k]||0)})}catch(e){}}

/* ---- online ---- */
function online(){
 RE=online;
 if(!RM){app.innerHTML=`<h2>Online indisponível</h2>${msg('Partidas online não estão disponíveis nesta versão. Jogue neste aparelho.')}<button class="btn" id="hm">Voltar</button>`;$('#hm').onclick=home;return}
 const c=Array.from({length:4},()=>'abcdefghjkmnpqrstuvwxyz23456789'[Math.random()*31|0]).join('');
 app.innerHTML=`<h2>Jogar online</h2><div class="card"><input type="text" id="nk" maxlength="12" placeholder="Seu nome" value="${esc(S.names[0]||'')}" aria-label="Seu nome"><input type="text" id="cd" maxlength="12" value="${c}" aria-label="Código da sala"><p class="sub">Combine este código com seus amigos: quem digitar o mesmo código entra na mesma sala.</p></div><button class="btn" id="go">Entrar na sala</button><button class="btn ghost" id="hm">Voltar</button><p class="sub" id="er"></p>`;
 $('#hm').onclick=home;
 $('#go').onclick=async()=>{
  const nk=$('#nk').value.trim()||'Jogador',cd=$('#cd').value.toLowerCase().replace(/[^a-z0-9]/g,'');if(!cd)return;
  S.names[0]=nk;save();CODE=cd;
  try{OR=await RM.join('lt-'+cd)}catch(e){$('#er').textContent=e&&e.message=='sala cheia'?'Esta sala está cheia (até 12 pessoas).':'Não consegui entrar na sala. Tente de novo.';return}
  GID=0;OR.presence({n:nk}).catch(()=>{});UC=OR.onConnection?OR.onConnection(()=>sync()):null;UN=OR.onPeers(ch=>{OP=ch.peers.filter(p=>p.kind=='viewer');sync()});lobbyView()}}
const okG=g=>g&&[4,5,6].includes(g.size)&&Array.isArray(g.c)&&g.c.length==g.size*g.size&&g.c.every(x=>/^(qu|[a-z])$/.test(x))&&g.secs>=30&&g.secs<=180;
function sync(){
 let G=null;OP.forEach(p=>{const g=p.presence.g;if(okG(g)&&(!G||g.id>G.id))G=g});
 if(G&&G.id>GID&&srvNow()-G.id<20000&&(OM=='lobby'||OM=='res'))begin(G);
 else if(OM=='lobby')lobbyView();else if(OM=='res')resView()}
function lobbyView(){
 OM='lobby';RE=lobbyView;
 app.innerHTML=`<h2>Sala ${esc(CODE)}</h2>${msg('Passe este código para seus amigos. Quando todos aparecerem aqui, qualquer um pode iniciar.')}${reconectando()}<div class="card">${OP.map(p=>`<div class="rank"><span>${esc(String(p.presence.n||'Jogador'))}${p.sameTab?' (você)':''}</span></div>`).join('')||msg('Conectando…')}</div><div class="card"><div class="row"><span>Tabuleiro</span>${seg('size',[4,5,6],sq)}</div><div class="row"><span>Tempo</span>${seg('secs',[60,90,120],v=>v+'s')}</div></div><button class="btn" id="go">Iniciar partida</button><button class="btn ghost" id="hm">Sair da sala</button>`;
 $('#go').onclick=startOnline;$('#hm').onclick=leave}
const reconectando=()=>OR&&OR.connected&&!OR.connected()?msg('Reconectando…'):'';
function leave(){UN&&UN();UC&&UC();UC=null;OR&&OR.leave();OM='';home()}
function startOnline(){
 const b=gen(S.size),G={id:srvNow(),size:S.size,secs:S.secs,dd:S.dedupe,c:b.g};
 begin(G,b);OR.presence({g:G}).catch(()=>{})}
function begin(G,b){
 GID=G.id;OM='play';S.size=G.size;S.secs=G.secs;mkNB(G.size);S.b=b||{g:G.c,w:solve(G.c)};OR.presence({r:null}).catch(()=>{});
 app.innerHTML='<h2 style="margin:auto;font-size:44px;text-align:center">Prepare-se…</h2>';
 setTimeout(()=>play(f=>fin(G,f)),1800)}
function fin(G,f){
 const keep=[];let n=0;for(const x of [...f].sort((a,b)=>b.length-a.length)){n+=x.length+4;if(n>2600)break;keep.push(x)}
 OR.presence({r:{id:G.id,f:keep}}).catch(()=>{});GRP=G;OM='res';
 const sc=f.reduce((a,w)=>a+PTS(w.length),0);addLocal(nm(0),sc,G.size);submit(G.size,sc,nm(0));resView()}
function resView(){
 RE=resView;
 const ok=OP.filter(p=>p.presence.r&&p.presence.r.id==GRP.id),wait=OP.length-ok.length;
 const P=ok.map(p=>({n:String(p.presence.n||'Jogador')+(p.sameTab?' (você)':''),f:(Array.isArray(p.presence.r.f)?p.presence.r.f:[]).filter(w=>typeof w=='string'&&S.b.w.has(w))}));
 app.innerHTML=view(P,GRP.dd,'Resultado da partida')+reconectando()+(wait?msg(`Esperando ${wait} jogador${wait>1?'es':''} terminar…`):'')+'<button class="btn" id="go">Nova partida</button><button class="btn ghost" id="hm">Sair da sala</button>';
 $('#go').onclick=startOnline;$('#hm').onclick=leave}
