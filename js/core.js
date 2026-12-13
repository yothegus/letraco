/* Núcleo do jogo, sem dependência de DOM: normalização, Trie, resolvedor e gerador de tabuleiros.
   No navegador, as funções ficam globais; no Node, saem por module.exports (usado nos testes). */
let N=4,MIN=3,NB=[],TC,TF,TN,TW;
const WGT={a:146,e:126,o:107,s:78,r:65,i:62,d:50,m:47,n:50,t:47,c:39,u:46,l:28,p:25,v:17,g:13,h:13,q:12,b:10,f:10,z:5,j:4,x:3};
const norm=s=>s.toUpperCase().replace(/Ç/g,'C').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const child=(n,c)=>{let ch=TF[n];while(ch&&TC[ch]!==c)ch=TN[ch];return ch};
function buildTrie(keys){
 let tot=1;for(const k of keys)tot+=k.length;
 TC=new Uint8Array(tot);TF=new Int32Array(tot);TN=new Int32Array(tot);TW=new Uint8Array(tot);let size=1;
 for(const k of keys){let n=0;for(let i=0;i<k.length;i++){const c=k.charCodeAt(i);let ch=child(n,c);if(!ch){ch=size++;TC[ch]=c;TN[ch]=TF[n];TF[n]=ch}n=ch}TW[n]=1}}
const mkNB=n=>{N=n;MIN=n==4?3:4;NB=[...Array(n*n).keys()].map(i=>{const o=[];for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const r=(i/n|0)+a,c=i%n+b;if((a||b)&&r>=0&&r<n&&c>=0&&c<n)o.push(r*n+c)}return o})};
function solve(g){
 const res=new Set(),used=Array(g.length).fill(false),lim=g.length;
 const go=(i,n,s)=>{
  for(const ch of g[i]){n=child(n,ch.toUpperCase().charCodeAt(0));if(!n)return}
  s+=g[i].toUpperCase();if(s.length>lim)return;
  if(TW[n]&&s.length>=MIN)res.add(s);
  used[i]=true;for(const j of NB[i])if(!used[j])go(j,n,s);used[i]=false};
 for(let i=0;i<g.length;i++)go(i,0,'');
 return res}
const TARGET={4:70,5:250,6:600};
function gen(n){
 mkNB(n);const c=n*n,pool=[];for(const k in WGT)for(let i=0;i<WGT[k];i++)pool.push(k);
 let best=null;
 for(let t=0;t<40;t++){
  const g=Array.from({length:c},()=>{const l=pool[Math.random()*pool.length|0];return l=='q'?'qu':l});
  const v=g.filter(x=>'aeiou'.includes(x[0])).length;if(v<c*.31||v>c*.5)continue;
  const w=solve(g);
  if(!best||w.size>best.w.size)best={g,w};
  if(w.size>=TARGET[n])break}
 return best}
/* Gabarito: chaves ordenadas pelo ICF (entrada[1]) crescente, as mais comuns primeiro; empate em ordem alfabética. */
const gabarito=(keys,D)=>[...keys].sort((a,b)=>D[a][1]-D[b][1]||(a<b?-1:1));
if(typeof module!=='undefined'&&module.exports)module.exports={norm,buildTrie,mkNB,solve,gen,gabarito,limits:()=>({N,MIN})};
