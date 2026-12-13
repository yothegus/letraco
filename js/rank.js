async function rank(){
 RE=rank;const z=S.rz||4;
 const li=a=>a.length?a.map((x,i)=>`<div class="rank"><span>${i+1}. ${esc(String(x.n))}</span><span>${x.s}</span></div>`).join(''):msg('Ainda sem pontuações.');
 const loc=(store('letraco-rank')||[]).filter(x=>x.z==z).slice(0,10);
 const show=g=>{app.innerHTML=`<h2>Ranking</h2>${seg('rz',[4,5,6],sq)}${DB||API?`<div class="card"><b>Melhor rodada, ranking global</b>${g}${msg(API?'Conta partidas solo e online de todos os jogadores.':'Conta partidas solo e online de quem está logado no Claude.')}</div>`:''}<div class="card"><b>Melhor rodada, neste aparelho</b>${li(loc)}</div><button class="btn" id="hm">Voltar</button>`;$('#hm').onclick=home};
 show(msg('Carregando…'));
 if(!(DB||API))return;
 let gl;
 if(API)try{const j=await(await fetch('api/ranking?z='+z,{cache:'no-store'})).json();gl=li((j.top||[]).map(x=>({n:x.n,s:x.s})))}catch(e){gl=msg('Não consegui carregar o ranking global agora.')}
 else try{const s=await DB.collection('rank').orderBy('b'+z,'desc').limit(10).get();gl=li(s.docs.map(d=>d.data()).filter(d=>d['b'+z]).map(d=>({n:d.n||'?',s:d['b'+z]})))}catch(e){gl=msg('Não consegui carregar o ranking global agora.')}
 if(RE===rank)show(gl)}
