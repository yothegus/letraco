const $=s=>document.querySelector(s),app=$('#app');
let D,RE=()=>home();
const PTS=n=>n<3?0:n<5?1:n==5?2:n==6?3:n==7?5:11;
const esc=s=>s.replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
const store=(k,v)=>{try{return v===undefined?JSON.parse(localStorage.getItem(k)):localStorage.setItem(k,JSON.stringify(v))}catch(e){return null}};
const S=Object.assign({n:2,names:[],rounds:3,secs:90,dedupe:true,size:4,rz:4},store('letraco')||{});
const save=()=>store('letraco',{n:S.n,names:S.names,rounds:S.rounds,secs:S.secs,dedupe:S.dedupe,size:S.size});
const nm=i=>(S.names[i]||'').trim()||'Jogador '+(i+1);

const seg=(k,o,f=v=>v)=>`<div class="seg">${o.map(v=>`<button data-k="${k}" data-v="${v}" aria-pressed="${S[k]==v}">${f(v)}</button>`).join('')}</div>`;
const sq=v=>v+'×'+v,msg=t=>`<p class="sub">${t}</p>`,LJ='<div class="list" style="justify-content:flex-start">';
const addLocal=(n,s,z)=>{if(s<=0)return;const a=store('letraco-rank')||[];a.push({n,s,z});a.sort((x,y)=>y.s-x.s);store('letraco-rank',a.slice(0,60))};

function home(){
 RE=home;OM='';
 app.innerHTML=`<div class="logo">${[...'LETRAÇO'].map((c,i)=>`<span class="mini" style="transform:rotate(${[-5,3,-2,5,-4,2,-3][i]}deg)">${c}</span>`).join('')}</div>
 <p class="sub" style="text-align:center">Ligue letras vizinhas e ache palavras em português. Jogue no mesmo aparelho${RM?' ou online com amigos':''}.</p>
 <div class="card">
  <div class="row"><span>Jogadores</span>${seg('n',[1,2,3,4,5,6])}</div>
  <div class="names">${Array.from({length:S.n},(_,i)=>`<input type="text" maxlength="12" data-i="${i}" placeholder="Jogador ${i+1}" value="${esc(S.names[i]||'')}" aria-label="Nome do jogador ${i+1}">`).join('')}</div>
  <div class="row"><span>Tabuleiro</span>${seg('size',[4,5,6],sq)}</div>
  <div class="row"><span>Rodadas</span>${seg('rounds',[1,3,5])}</div>
  <div class="row"><span>Tempo por vez</span>${seg('secs',[60,90,120],v=>v+'s')}</div>
  ${S.n>1?`<label class="row"><span>Palavras repetidas não pontuam</span><input type="checkbox" id="dd" ${S.dedupe?'checked':''}></label>`:''}
 </div>
 <button class="btn" id="go">Jogar neste aparelho</button>${RM?'<button class="btn" id="on">Jogar online</button>':''}<button class="btn ghost" id="rk">Ranking</button><button class="btn ghost" id="ab">Sobre e créditos</button>
 <p class="sub">Vale palavra de ${S.size==4?3:4} letras ou mais, com ou sem acento; o jogo mostra a grafia correta. Até 4 letras dão 1 ponto, 5 dão 2, 6 dão 3, 7 dão 5 e 8 ou mais dão 11. O Q vem sempre com U.</p>`;
 $('#go').onclick=start;if(RM)$('#on').onclick=online;$('#rk').onclick=rank;$('#ab').onclick=about}
function about(){
 RE=about;
 const a=(h,t)=>`<a href="${h}" target="_blank" rel="noopener noreferrer">${t}</a>`;
 app.innerHTML=`<h2>Sobre e créditos</h2>
 <div class="card"><b>Letraço</b>${msg('Jogo de palavras em grade, em português do Brasil. Ligue letras vizinhas e ache o máximo de palavras antes do tempo acabar.')}</div>
 <div class="card"><b>Dicionário</b>${msg(`O vocabulário e o índice de raridade (ICF) vêm da base ${a('https://github.com/fserb/pt-br','fserb/pt-br')} (licença MIT), que reúne palavras de dicionários livres, entre eles o projeto VERO / LibreOffice (licenças LGPL v3 e MPL).`)}${msg('O arquivo usado no jogo é uma reorganização técnica dessa base: filtrada por tamanho de palavra e com chaves de busca sem acento.')}</div>
 <button class="btn" id="hm">Voltar</button>`;
 $('#hm').onclick=home}
app.addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(b){S[b.dataset.k]=+b.dataset.v;save();RE()}});
app.addEventListener('input',e=>{const t=e.target;if(t.dataset.i!=null){S.names[t.dataset.i]=t.value;save()}if(t.id=='dd'){S.dedupe=t.checked;save()}});

function start(){S.round=0;S.tot=Array(S.n).fill(0);nextRound()}
function nextRound(){
 S.round++;app.innerHTML='<p class="sub" style="text-align:center;margin-top:30vh">Sorteando as letras…</p>';
 setTimeout(()=>{S.b=gen(S.size);S.found=[];S.turn=0;ready()},30)}
function ready(){
 app.innerHTML=`<div style="margin:auto;text-align:center;display:flex;flex-direction:column;gap:14px"><p class="sub">Rodada ${S.round} de ${S.rounds}</p><h2 style="font-size:36px">Vez de ${esc(nm(S.turn))}</h2><p class="sub">${S.n>1?'Passe o aparelho para esta pessoa. ':''}São ${S.secs} segundos. Arraste o dedo pelas letras.</p><button class="btn" id="go">Começar</button></div>`;
 $('#go').onclick=()=>play(f=>{S.found[S.turn]=f;S.turn++;S.turn<S.n?ready():results()})}

function play(onEnd){
 const g=S.b.g,found=[];let path=[],down=0,pts=0,tm;const end=Date.now()+S.secs*1000;
 app.innerHTML=`<div class="top"><b>${esc(nm(OM=='play'?0:S.turn))}</b><div class="bar"><i id="fill"></i></div><b id="t"></b><b id="pt">0</b></div><div class="cur" id="cur"></div><div class="grid" id="grid" style="--n:${N}">${g.map(l=>`<div class="tile">${l}</div>`).join('')}</div><div class="list" id="list"></div><button class="btn ghost" id="fin">Terminar minha vez</button>`;
 const tiles=[...app.querySelectorAll('.tile')],grid=$('#grid'),cur=$('#cur');
 const done=()=>{clearInterval(tm);onEnd(found)};
 const tick=()=>{const left=Math.max(0,end-Date.now()),f=$('#fill');f.style.width=left/S.secs/10+'%';if(left<10000)f.style.background='var(--bad)';$('#t').textContent=Math.ceil(left/1000)+'s';if(!left)done()};
 tm=setInterval(tick,200);tick();
 $('#fin').onclick=done;
 const show=(t,c)=>{cur.textContent=t;cur.className='cur '+(c||'')};
 const word=()=>path.map(i=>g[i]).join('');
 const paint=()=>{tiles.forEach((t,i)=>t.classList.toggle('on',path.includes(i)));show(word())};
 const cell=e=>{const r=grid.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*N,y=(e.clientY-r.top)/r.height*N,c=x|0,w=y|0;
  if(x<0||y<0||c>=N||w>=N)return -1;return Math.hypot(x-c-.5,y-w-.5)<.4?w*N+c:-1};
 const submitW=w=>{
  const k=norm(w);
  if(k.length<MIN||k.length>N*N)return show('');
  if(found.includes(k))return show('Já achou','bad');
  const e=D[k];if(!e)return show('Não vale','bad');
  found.push(k);pts+=PTS(k.length);show(e[0]+' +'+PTS(k.length),'ok');$('#pt').textContent=pts;
  $('#list').innerHTML=found.slice().reverse().map(x=>`<span class="chip">${esc(D[x][0])}<b>${PTS(x.length)}</b></span>`).join('');
  if(navigator.vibrate)navigator.vibrate(15)};
 grid.onpointerdown=e=>{grid.setPointerCapture(e.pointerId);down=1;const i=cell(e);path=i<0?[]:[i];paint()};
 grid.onpointermove=e=>{
  if(!down)return;const i=cell(e);if(i<0)return;
  if(!path.length){path=[i];return paint()}
  const l=path[path.length-1];if(i==l)return;
  if(path[path.length-2]===i){path.pop();paint()}else if(!path.includes(i)&&NB[l].includes(i)){path.push(i);paint()}};
 grid.onpointerup=grid.onpointercancel=()=>{if(!down)return;down=0;submitW(word());path=[];tiles.forEach(t=>t.classList.remove('on'))};
 grid.oncontextmenu=e=>e.preventDefault()}

function view(P,dd,title){
 const cnt={};P.forEach(p=>p.f.forEach(w=>cnt[w]=(cnt[w]||0)+1));
 const dup=w=>dd&&P.length>1&&cnt[w]>1,sp=k=>esc(D[k][0]);
 P.forEach(p=>p.s=p.f.reduce((a,w)=>a+(dup(w)?0:PTS(w.length)),0));P.sort((a,b)=>b.s-a.s);
 const all=new Set(P.flatMap(p=>p.f)),gab=gabarito(S.b.w,D);
 const ch=w=>`<span class="chip${dup(w)?' x':''}">${sp(w)}${dup(w)?'':`<b>${PTS(w.length)}</b>`}</span>`;
 return `<h2>${title}</h2>`+P.map(p=>`<div class="card"><div class="rank"><span>${esc(p.n)}</span><span>+${p.s}</span></div>${LJ}${p.f.length?p.f.map(ch).join(''):'<span class="sub">Nenhuma palavra.</span>'}</div></div>`).join('')+
 (P.length>1&&dd?msg('Palavras riscadas foram achadas por mais de uma pessoa e não pontuam.'):'')+
 `<div class="card"><span>Gabarito: ${gab.length} palavras possíveis, das mais comuns para as mais raras. As que foram achadas aparecem em verde.</span><div class="list gab">${gab.map(k=>`<span class="chip${all.has(k)?' got':' miss'}">${sp(k)}</span>`).join('')}</div></div>`}

function results(){
 const P=S.found.map((f,i)=>({n:nm(i),f,i})),last=S.round>=S.rounds,h=view(P,S.dedupe,'Fim da rodada '+S.round);
 P.forEach(p=>{S.tot[p.i]+=p.s;addLocal(p.n,p.s,S.size)});if(S.n==1)submit(S.size,P[0].s,P[0].n);
 app.innerHTML=h+`<button class="btn" id="go">${last?'Ver placar final':'Próxima rodada'}</button>`;
 $('#go').onclick=last?final:nextRound}
function final(){
 const r=S.tot.map((t,i)=>[t,i]).sort((a,b)=>b[0]-a[0]);
 app.innerHTML=`<h2>${S.n>1?'Placar final':'Sua pontuação'}</h2><div class="card">${r.map(([t,i],k)=>`<div class="rank"><span>${S.n>1?(['🥇','🥈','🥉'][k]||(k+1)+'º'):''} ${esc(nm(i))}</span><span>${t}</span></div>`).join('')}</div><button class="btn" id="go">Jogar de novo</button><button class="btn ghost" id="hm">Mudar os ajustes</button>`;
 $('#go').onclick=start;$('#hm').onclick=home}
