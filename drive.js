// Cópia automática no Google Drive. Os dados vão em um arquivo por dia; cada foto é enviada uma vez.
const Drive = (() => {
  const API = 'https://www.googleapis.com/drive/v3/files', UP = 'https://www.googleapis.com/upload/drive/v3/files';
  const ler = k => localStorage.getItem('drive.' + k), por = (k, v) => localStorage.setItem('drive.' + k, v);
  let token = '', expira = 0, cliente, espera, enviando = false, deNovo = false, aoConectar;
  const ligado = () => ler('ligado') === '1', valido = () => token && Date.now() < expira;
  const mostrar = t => { por('status', t); const e = document.querySelector('#driveStatus'); if (e) e.textContent = t; };
  function preparar() {
    if (!GOOGLE_CLIENT_ID || cliente || document.querySelector('#gis')) return;
    const s = document.createElement('script'); s.id = 'gis'; s.src = 'https://accounts.google.com/gsi/client';
    s.onload = () => cliente = google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID, scope: 'https://www.googleapis.com/auth/drive.file',
      callback: r => {
        if (!r.access_token) return mostrar('Não foi possível conectar.');
        token = r.access_token; expira = Date.now() + (r.expires_in - 60) * 1000; por('ligado', '1');
        const f = aoConectar || enviar; aoConectar = null; f();
      },
      error_callback: () => mostrar('Há alterações sem cópia. Toque em "Enviar agora".')
    });
    s.onerror = () => s.remove(); document.head.append(s);
  }
  // Precisa ser chamado direto de um toque, senão o celular bloqueia a janela do Google.
  function conectar(depois) {
    aoConectar = depois;
    if (valido()) { aoConectar = null; return (depois || enviar)(); }
    if (!cliente) { preparar(); return mostrar('Sem conexão com o Google. Tente de novo em instantes.'); }
    cliente.requestAccessToken({ prompt: '' });
  }
  async function chamar(url, op = {}) {
    const r = await fetch(url, { ...op, headers: { Authorization: 'Bearer ' + token, ...op.headers } });
    if (r.status === 401) token = '';
    if (!r.ok) throw new Error('Drive ' + r.status);
    return r;
  }
  const buscar = async nome => (await (await chamar(`${API}?q=${encodeURIComponent(`name='${nome}' and trashed=false`)}&fields=files(id)`)).json()).files[0]?.id;
  async function gravar(nome, texto) {
    let fid = await buscar(nome);
    if (!fid) fid = (await (await chamar(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: nome }) })).json()).id;
    await chamar(`${UP}/${fid}?uploadType=media`, { method: 'PATCH', body: texto });
  }
  async function enviar() {
    if (enviando) { deNovo = true; return; }
    // Um app vazio (celular novo) nunca grava por cima de uma cópia.
    if (!db.vendas.length && !db.produtos.length && !db.clientes.length) return mostrar('Conectado. Ainda não há dados para copiar.');
    if (!valido() || !navigator.onLine) return mostrar('Há alterações sem cópia. Toque em "Enviar agora".');
    enviando = true; mostrar('Enviando cópia…');
    try {
      const enviadas = new Set(JSON.parse(ler('fotos') || '[]'));
      for (const v of db.vendas) if (v.foto && !enviadas.has(v.foto)) {
        const dados = await Fotos.ler(v.foto);
        if (!dados) continue;
        await gravar(`notinha-${v.foto}.txt`, dados); enviadas.add(v.foto); por('fotos', JSON.stringify([...enviadas]));
      }
      await gravar(`minhas-vendas-${iso(new Date())}.json`, JSON.stringify(db));
      mostrar('Cópia no Drive em ' + new Date().toLocaleString('pt-BR'));
    } catch (e) { console.error(e); mostrar('A cópia falhou. Toque em "Enviar agora".'); }
    enviando = false;
    if (deNovo) { deNovo = false; enviar(); }
  }
  async function baixarUltima() {
    const q = encodeURIComponent("name contains 'minhas-vendas-' and trashed=false");
    const arq = (await (await chamar(`${API}?q=${q}&fields=files(id,name)&pageSize=1000`)).json()).files.sort((a, b) => b.name.localeCompare(a.name))[0];
    if (!arq) return null;
    const dados = await (await chamar(`${API}/${arq.id}?alt=media`)).json();
    dados.fotos = {};
    for (const v of dados.vendas) if (v.foto) {
      const fid = await buscar(`notinha-${v.foto}.txt`);
      if (fid) dados.fotos[v.foto] = await (await chamar(`${API}/${fid}?alt=media`)).text();
    }
    return { nome: arq.name, dados };
  }
  window.addEventListener('online', () => ligado() && enviar());
  return {
    preparar, conectar, ligado, enviar, baixarUltima, status: () => ler('status') || '',
    toque() { if (ligado() && !valido() && navigator.onLine && cliente) conectar(); },
    mudou() { if (!ligado()) return; clearTimeout(espera); espera = setTimeout(enviar, 1500); },
    desligar() { por('ligado', '0'); token = ''; mostrar(''); }
  };
})();
