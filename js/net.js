/* Sala online por WebSocket, usada quando existe o servidor do Cloudflare (/api/ping responde).
   Tem a mesma interface mínima da sala do Claude: join(nome) -> sala com presence(), onPeers(), leave(),
   mais now(), a hora do servidor, que não depende do relógio de cada aparelho. */
const NET = {
  async ping() {
    try {
      const r = await fetch('api/ping', { cache: 'no-store' });
      if (!r.ok) return false;
      const j = await r.json();
      return !!(j && j.app === 'letraco');
    } catch (e) {
      return false;
    }
  },

  join(nome) {
    return new Promise((resolve, reject) => {
      const url = new URL('api/sala/' + encodeURIComponent(nome), location.href);
      url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
      const mine = {}; // minha presença: a fonte da verdade sobre mim
      const ouvintes = new Set(), conexao = new Set();
      let ws = null, eu = null, peers = [], offset = 0, pronto = false, fechada = false, tentativas = 0, ping = 0, timer = 0;

      const lista = () => {
        const l = peers.map((p) => p.id === eu
          ? { id: p.id, kind: 'viewer', sameTab: true, presence: { ...mine } }
          : { id: p.id, kind: 'viewer', sameTab: false, presence: p.presence });
        return l.some((p) => p.sameTab) ? l : [...l, { id: 'eu', kind: 'viewer', sameTab: true, presence: { ...mine } }];
      };
      const emitir = () => { const l = lista(); ouvintes.forEach((f) => { try { f({ peers: l }); } catch (e) { /* ouvinte com erro não derruba os outros */ } }); };
      const avisar = (ok) => conexao.forEach((f) => { try { f(ok); } catch (e) { /* idem */ } });
      const enviar = (o) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); };

      const sala = {
        presence(patch) {
          for (const k in patch) { if (patch[k] === null) delete mine[k]; else mine[k] = patch[k]; }
          emitir();
          enviar({ t: 'presence', patch });
          return Promise.resolve();
        },
        onPeers(f) { ouvintes.add(f); f({ peers: lista() }); return () => ouvintes.delete(f); },
        onConnection(f) { conexao.add(f); return () => conexao.delete(f); },
        connected: () => pronto && !!ws && ws.readyState === 1,
        now: () => Date.now() + offset,
        leave() {
          fechada = true;
          clearInterval(ping); clearTimeout(timer);
          document.removeEventListener('visibilitychange', voltou);
          try { ws && ws.close(1000); } catch (e) { /* já fechada */ }
          return Promise.resolve();
        },
      };

      const abrir = () => {
        ws = new WebSocket(url);
        ws.onmessage = (ev) => {
          let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
          if (m.t === 'hello') {
            eu = m.id; offset = m.now - Date.now(); tentativas = 0;
            enviar({ t: 'presence', replace: true, patch: { ...mine } }); // reenvia meu estado, inclusive depois de uma queda
            if (!pronto) { pronto = true; resolve(sala); }
            avisar(true);
          } else if (m.t === 'peers') {
            offset = m.now - Date.now(); peers = m.peers; emitir();
          } else if (m.t === 'cheia' && !pronto && !fechada) { // o servidor avisa antes de fechar, que pode demorar a chegar
            fechada = true; clearInterval(ping);
            try { ws.close(); } catch (e) { /* ok */ }
            reject(new Error('sala cheia'));
          }
        };
        ws.onclose = (ev) => {
          const eraPronto = pronto;
          if (eraPronto) avisar(false);
          if (fechada) return;
          if (ev.code === 4001 || !eraPronto) { // sala cheia, ou nunca chegou a entrar
            fechada = true; clearInterval(ping);
            reject(new Error(ev.code === 4001 ? 'sala cheia' : 'sem conexão'));
            return;
          }
          timer = setTimeout(abrir, Math.min(5000, 500 * 2 ** tentativas++)); // tenta voltar sozinha
        };
        ws.onerror = () => { /* o onclose cuida do resto */ };
      };
      const voltou = () => { if (document.visibilityState === 'visible' && pronto && !fechada && (!ws || ws.readyState > 1)) { clearTimeout(timer); abrir(); } };

      document.addEventListener('visibilitychange', voltou);
      ping = setInterval(() => { if (ws && ws.readyState === 1) ws.send('ping'); }, 25000); // mantém a conexão viva
      setTimeout(() => { if (!pronto && !fechada) { fechada = true; clearInterval(ping); try { ws.close(); } catch (e) { /* ok */ } reject(new Error('tempo esgotado')); } }, 8000);
      abrir();
    });
  },
};
