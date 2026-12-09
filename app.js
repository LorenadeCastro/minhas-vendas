const CHAVE = 'minhasVendas';
const vazio = () => ({ vendas: [], produtos: [], clientes: [] });
let db = vazio();
try { db = { ...db, ...JSON.parse(localStorage.getItem(CHAVE) || '{}') }; } catch (e) { alert('Não consegui ler os dados salvos. Não cadastre nada e peça ajuda.'); throw e; }
// Versões antigas guardavam uma foto só (v.foto); agora cada venda tem uma lista (v.fotos).
const migrar = d => { d.vendas.forEach(v => { if (v.foto) { v.fotos = [...(v.fotos || []), v.foto]; delete v.foto; } }); return d; };
migrar(db);

const $ = s => document.querySelector(s), tela = $('#tela');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const hoje = () => iso(new Date());
const valorCampo = c => (c / 100).toFixed(2).replace('.', ',');
const soma = itens => itens.reduce((s, i) => s + i.qtd * i.unit, 0);
const total = v => comDesconto(soma(v.itens), v.desconto);
const pctTexto = n => String(n).replace('.', ',') + '%';
const aberto = v => v.parcelas.filter(p => !p.pago).reduce((s, p) => s + p.valor, 0);
function salvar() {
  try { localStorage.setItem(CHAVE, JSON.stringify(db)); }
  catch (e) { alert('ATENÇÃO: não foi possível salvar. Faça um backup e libere espaço no celular.'); throw e; }
  Drive.mudou();
}
function aviso(t) { const a = $('#aviso'); a.textContent = t; a.style.display = 'block'; clearTimeout(a.t); a.t = setTimeout(() => a.style.display = 'none', 2500); }
function montar(titulo, html, aba) {
  $('#titulo').textContent = titulo; tela.innerHTML = html; window.scrollTo(0, 0);
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.t === aba));
}
const clique = (sel, fn) => tela.querySelectorAll(sel).forEach(e => e.onclick = () => fn(e));
const zap = (nome, texto) => {
  let n = (db.clientes.find(c => c.nome === nome)?.fone || '').replace(/\D/g, '');
  if (n.length === 10 || n.length === 11) n = '55' + n;
  window.open(`https://wa.me/${n}?text=${encodeURIComponent(texto)}`, '_blank');
};
const botoesNova = `<button class="btn" id="nova">+ Nova venda</button><p class="m" style="margin:14px 0 0">Preencher a partir da foto da notinha:</p>
<div class="col"><label class="btn sec">📷 Tirar foto<input id="fotoCam" type="file" accept="image/*" capture="environment" hidden></label><label class="btn sec">🖼 Galeria<input id="foto" type="file" accept="image/*" hidden></label></div>`;
function ligarNova() {
  $('#nova').onclick = () => formVenda();
  for (const s of ['#foto', '#fotoCam']) $(s).onchange = e => e.target.files[0] && ocr(e.target.files[0]);
}
const cartaoVenda = v => {
  const falta = aberto(v), atras = v.parcelas.some(p => !p.pago && p.venc < hoje());
  return `<div class="card venda" data-id="${v.id}"><div class="linha"><b>${esc(v.cliente)}</b><b>${reais(total(v))}</b></div>
  <small>${br(v.data)} · Ciclo ${esc(v.ciclo || '-')} · ${v.parcelas.length}x${v.fotos?.length ? ` · 📎 ${v.fotos.length}` : ''}</small><br>
  <span class="${!falta ? 'ok' : atras ? 'atraso' : 'm'}">${!falta ? 'Pago' : (atras ? 'Atrasado · ' : '') + 'falta ' + reais(falta)}</span></div>`;
};
const ligarCartoes = () => clique('.venda', e => verVenda(e.dataset.id));

const telas = {
  inicio() {
    const ps = db.vendas.flatMap(v => v.parcelas.filter(p => !p.pago).map(p => ({ ...p, v }))).sort((a, b) => a.venc.localeCompare(b.venc));
    const soma = l => reais(l.reduce((s, p) => s + p.valor, 0));
    montar('Minhas Vendas', `${botoesNova}
    <div class="col"><div class="card">A receber<span class="num">${soma(ps)}</span></div><div class="card">Atrasado<span class="num atraso">${soma(ps.filter(p => p.venc < hoje()))}</span></div></div>
    <h2>Próximos pagamentos</h2>${ps.slice(0, 30).map(p => `<div class="card venda" data-id="${p.v.id}"><div class="linha"><b>${esc(p.v.cliente)}</b><b>${reais(p.valor)}</b></div>
    <span class="${p.venc < hoje() ? 'atraso' : 'm'}">${p.venc < hoje() ? 'Venceu' : p.venc === hoje() ? 'Vence HOJE' : 'Vence'} ${br(p.venc)}</span></div>`).join('') || '<p class="m">Nenhum pagamento pendente.</p>'}`, 'inicio');
    ligarNova(); ligarCartoes();
  },
  vendas(ciclo = '') {
    const ciclos = [...new Set(db.vendas.map(v => v.ciclo).filter(Boolean))].sort().reverse();
    const l = db.vendas.filter(v => !ciclo || v.ciclo === ciclo).sort((a, b) => b.data.localeCompare(a.data));
    montar('Vendas', `${botoesNova}<label>Ciclo<select id="fc"><option value="">Todos</option>${ciclos.map(c => `<option ${c === ciclo ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
    <p><b>${l.length} venda(s) · ${reais(l.reduce((s, v) => s + total(v), 0))}</b></p>${l.map(cartaoVenda).join('')}`, 'vendas');
    $('#fc').onchange = e => telas.vendas(e.target.value); ligarNova(); ligarCartoes();
  },
  clientes() {
    const l = [...db.clientes].sort((a, b) => a.nome.localeCompare(b.nome));
    montar('Clientes', `<button class="btn" id="novo">+ Nova cliente</button>${l.map(c => `<div class="card cli" data-id="${c.id}"><div class="linha"><b>${esc(c.nome)}</b>
    <span>${reais(db.vendas.filter(v => v.cliente === c.nome).reduce((s, v) => s + aberto(v), 0))}</span></div><small>${esc(c.fone || 'sem telefone')}</small></div>`).join('')}`, 'clientes');
    $('#novo').onclick = () => formCliente(); clique('.cli', e => formCliente(db.clientes.find(c => c.id === e.dataset.id)));
  },
  estoque() {
    const l = [...db.produtos].sort((a, b) => a.nome.localeCompare(b.nome));
    montar('Estoque', `<button class="btn" id="novo">+ Cadastrar produto</button><input id="busca" placeholder="Buscar produto ou código">
    <p class="m">${l.reduce((s, p) => s + Math.max(0, p.qtd), 0)} unidade(s) · valor de venda ${reais(l.reduce((s, p) => s + Math.max(0, p.qtd) * p.preco, 0))}</p>
    ${l.map(p => `<div class="card prod" data-id="${p.id}"><div class="linha"><b>${esc(p.nome)}</b><span class="${p.qtd <= 1 ? 'atraso' : ''}">${p.qtd} un.</span></div>
    <small>${esc(p.marca)} ${esc(p.codigo)} · ${reais(p.preco)}</small></div>`).join('')}`, 'estoque');
    $('#novo').onclick = () => formProduto(); clique('.prod', e => formProduto(db.produtos.find(p => p.id === e.dataset.id)));
    $('#busca').oninput = e => tela.querySelectorAll('.prod').forEach(c => c.hidden = !c.textContent.toLowerCase().includes(e.target.value.toLowerCase()));
  },
  mais() {
    const u = db.ultimoBackup;
    montar('Mais', `<h2>Google Drive</h2>${!GOOGLE_CLIENT_ID ? '<p class="m">Cópia automática ainda não configurada.</p>' : Drive.ligado()
      ? '<p>Cópia automática ligada: uma planilha .xlsx por dia no seu Drive. As fotos das notinhas ficam só neste celular.</p><button class="btn" id="gEnviar">Enviar agora</button><button class="btn sec" id="gVoltar">Restaurar do Drive</button><button class="btn sec" id="gSair">Desligar cópia automática</button>'
      : '<button class="btn" id="gLigar">Ligar cópia automática</button><button class="btn sec" id="gVoltar">Restaurar do Drive</button>'}<p class="m" id="driveStatus">${esc(Drive.status())}</p><h2>Cópia em arquivo</h2><p>Salve também um arquivo de vez em quando.</p>
    <p class="m">Última cópia: ${u ? br(u) : 'nunca'}</p><button class="btn" id="bk">Salvar cópia (backup)</button>
    <label class="btn sec">Restaurar uma cópia<input type="file" id="rs" accept=".json,application/json" hidden></label>
    <button class="btn sec" id="csv">Exportar vendas para planilha</button>`, 'mais');
    $('#bk').onclick = () => { db.ultimoBackup = hoje(); salvar(); telas.mais(); exportar(); };
    const liga = (s, f) => { const e = $(s); if (e) e.onclick = f; };
    liga('#gLigar', () => Drive.conectar(() => { Drive.enviar(); telas.mais(); }));
    liga('#gEnviar', () => Drive.conectar());
    liga('#gSair', () => { Drive.desligar(); telas.mais(); });
    liga('#gVoltar', () => Drive.conectar(async () => {
      try {
        const r = await Drive.baixarUltima();
        if (!r) return alert('Não achei cópia no Drive.');
        const locais = new Map(db.vendas.map(v => [v.id, v.fotos])); // as fotos não vão para o Drive: mantém as deste celular
        r.dados.vendas.forEach(v => { if (locais.get(v.id)?.length) v.fotos = locais.get(v.id); });
        await restaurar(r.dados, r.nome);
      } catch (e) { console.error(e); alert('Não consegui restaurar do Drive.'); }
    }));
    $('#csv').onclick = () => {
      const q = s => { s = String(s ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
      const l = [['Data', 'Ciclo', 'Cliente', 'Produtos', 'Valor', 'Em aberto', 'Parcelas']].concat(db.vendas.map(v => [br(v.data), v.ciclo, v.cliente, v.itens.map(i => `${i.qtd}x ${i.nome}`).join(', '), valorCampo(total(v)), valorCampo(aberto(v)), v.parcelas.length]));
      baixar('vendas.csv', '﻿' + l.map(r => r.map(q).join(';')).join('\n'), 'text/csv');
    };
    $('#rs').onchange = async e => {
      try {
        await restaurar(JSON.parse(await e.target.files[0].text()));
      } catch { alert('Este arquivo não é uma cópia válida.'); }
    };
  }
};
async function exportar() {
  const fotos = {};
  for (const v of db.vendas) for (const f of v.fotos || []) fotos[f] = await Fotos.ler(f);
  baixar(`backup-vendas-${hoje()}.json`, JSON.stringify({ ...db, fotos }), 'application/json');
}
async function restaurar(dados, nome = 'este arquivo') {
  const { fotos = {}, ...n } = dados;
  if (!['vendas', 'produtos', 'clientes'].every(k => Array.isArray(n[k]))) throw new Error('inválido');
  migrar(n);
  if (!confirm(`Substituir os dados atuais por ${nome}, com ${n.vendas.length} venda(s)?`)) return;
  for (const [k, d] of Object.entries(fotos)) if (/^data:image\//.test(d)) await Fotos.gravar(k, d);
  db = n; salvar(); telas.inicio(); aviso('Cópia restaurada');
}
// Campo com lista de sugestões e seta (no lugar do datalist, que falha em vários celulares).
document.addEventListener('pointerdown', e => document.querySelectorAll('.lista').forEach(l => { if (!l.parentElement.contains(e.target)) l.hidden = true; }));
function combo(input, opcoes, vazio) {
  const w = document.createElement('div'); w.className = 'combo'; input.replaceWith(w);
  const b = document.createElement('button'), l = document.createElement('div'); let pulo = false;
  b.type = 'button'; b.className = 'seta'; b.textContent = '▾'; b.setAttribute('aria-label', 'Mostrar lista'); l.className = 'lista'; l.hidden = true; w.append(input, b, l);
  const abrir = filtro => {
    const t = (filtro || '').toLowerCase(), r = [...new Set(opcoes())].filter(o => o.toLowerCase().includes(t)).sort((x, y) => x.localeCompare(y)).slice(0, 60);
    l.innerHTML = r.map(o => `<div class="op" data-v="${esc(o)}">${esc(o)}</div>`).join(''); l.hidden = !r.length;
    if (!r.length && !t && vazio) { l.innerHTML = `<div class="op m">${esc(vazio)}</div>`; l.hidden = false; }
    l.querySelectorAll('.op').forEach(o => o.onclick = ev => {
      ev.preventDefault(); pulo = true; input.value = o.dataset.v; l.hidden = true;
      input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true })); pulo = false; input.blur();
    });
  };
  b.onclick = () => l.hidden ? abrir('') : l.hidden = true;
  input.addEventListener('input', () => { if (!pulo) abrir(input.value.trim()); });
}
function ampliar(src) {
  const z = document.createElement('div'); z.id = 'zoom'; z.innerHTML = `<img alt="Notinha ampliada" src="${src}">`; z.onclick = () => z.remove(); document.body.append(z);
}
function baixar(nome, texto, tipo) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texto], { type: tipo })); a.download = nome; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

function formVenda(venda, rascunho) {
  const v = structuredClone(venda || { id: id(), data: hoje(), ciclo: db.vendas.at(-1)?.ciclo || '', cliente: '', itens: [], parcelas: [] });
  if (rascunho) { v.cliente = rascunho.cliente; v.ciclo = rascunho.ciclo || v.ciclo; v.itens = rascunho.itens; }
  if (!v.itens.length) v.itens = [{ nome: '', qtd: 1, unit: 0 }];
  const primeira = v.parcelas[0]?.venc || rascunho?.venc || maisMeses(hoje(), 1);
  montar(venda ? 'Editar venda' : 'Nova venda', `${rascunho?.foto ? `<div class="fixa"><img class="previa" alt="Foto da notinha" src="${rascunho.foto}"></div>` : ''}${rascunho?.itens.length ? '<p class="card atraso">Confira tudo antes de salvar: a leitura do texto pode errar.</p>' : ''}
  <label>Cliente<input id="cli" autocomplete="off" value="${esc(v.cliente)}"></label>
  <div class="col"><label>Ciclo<input id="ciclo" inputmode="numeric" value="${esc(v.ciclo)}"></label><label>Data da venda<input type="date" id="data" value="${v.data}"></label></div>
  <h2>Produtos</h2><div id="itens"></div>
  <button class="btn sec" id="mais">+ Outro produto</button>
  <label>Desconto (%)<input id="desc" inputmode="decimal" placeholder="0" value="${v.desconto ? String(v.desconto).replace('.', ',') : ''}"></label>
  <p class="m" id="detalhe"></p><p class="num" id="tot"></p>
  <div class="col"><label>Parcelas<input type="number" id="np" min="1" max="24" value="${v.parcelas.length || rascunho?.parcelas || 1}"></label><label>1º pagamento<input type="date" id="venc" value="${primeira}"></label></div>
  <p class="m" id="prev"></p>
  <h2>Notinhas (fotos)</h2><div class="fotos" id="fotos"></div>
  <div class="col"><label class="btn sec">📷 Tirar foto<input type="file" id="cam" accept="image/*" capture="environment" hidden></label><label class="btn sec">🖼 Galeria<input type="file" id="gal" accept="image/*" multiple hidden></label></div>
  <button class="btn" id="ok">Salvar venda</button><button class="btn sec" id="x">Cancelar</button>`, 'vendas');
  const ler = () => [...tela.querySelectorAll('.item')].map(e => {
    const nome = e.querySelector('.n').value.trim();
    return { nome, qtd: Math.max(1, parseInt(e.querySelector('.q').value) || 1), unit: centavos(e.querySelector('.u').value), pid: db.produtos.find(p => p.nome === nome)?.id };
  });
  const parcelas = t => {
    const np = Math.min(24, Math.max(1, parseInt($('#np').value) || 1)), d = $('#venc').value || primeira;
    const igual = venda && t === total(venda) && np === venda.parcelas.length && d === primeira;
    return igual ? v.parcelas : parcelar(t, np, d, v.parcelas);
  };
  const atualizar = () => {
    const sub = soma(ler()), pct = porcentagem($('#desc').value), t = comDesconto(sub, pct);
    $('#detalhe').textContent = pct ? `Subtotal ${reais(sub)} · desconto ${pctTexto(pct)} (- ${reais(sub - t)})` : '';
    $('#tot').textContent = 'Total ' + reais(t);
    $('#prev').textContent = parcelas(t).map((p, i) => `${i + 1}ª ${reais(p.valor)} em ${br(p.venc)}${p.pago ? ' (paga)' : ''}`).join(' · ');
  };
  const addItem = i => {
    const d = document.createElement('div'); d.className = 'card item';
    d.innerHTML = `<label>Produto<input class="n" autocomplete="off" value="${esc(i.nome)}"></label><div class="col"><label>Qtd<input class="q" type="number" min="1" value="${i.qtd}"></label>
    <label>Valor de 1 unidade<input class="u" inputmode="decimal" value="${i.unit ? valorCampo(i.unit) : ''}"></label></div><button class="btn sec peq">Remover</button>`;
    d.querySelector('button').onclick = () => { d.remove(); atualizar(); };
    combo(d.querySelector('.n'), () => [...db.produtos.map(p => p.nome), ...db.vendas.flatMap(x => x.itens.map(i => i.nome))], 'Nenhum produto ainda. Digite o nome.');
    d.querySelector('.n').onchange = e => { const p = db.produtos.find(p => p.nome === e.target.value.trim()); if (p) d.querySelector('.u').value = valorCampo(p.preco); atualizar(); };
    $('#itens').append(d);
  };
  v.itens.forEach(addItem); atualizar();
  combo($('#cli'), () => db.clientes.map(c => c.nome), 'Nenhuma cliente cadastrada ainda. Digite o nome.');
  // Fotos: {id} já guardadas neste celular, {url} escolhidas agora (só são guardadas ao salvar).
  const fotos = (v.fotos || []).map(f => ({ id: f }));
  if (rascunho?.foto) fotos.push({ url: rascunho.foto });
  const mostrarFotos = async () => {
    for (const f of fotos) if (f.id && f.src === undefined) f.src = await Fotos.ler(f.id);
    const box = $('#fotos'); if (!box) return;
    box.innerHTML = fotos.map((f, i) => `<div class="mini"><img alt="Notinha ${i + 1}" src="${f.src || f.url || ''}"><button type="button" data-i="${i}" aria-label="Remover foto">×</button></div>`).join('') || '<p class="m">Nenhuma foto anexada.</p>';
    box.querySelectorAll('button').forEach(b => b.onclick = () => { fotos.splice(+b.dataset.i, 1); mostrarFotos(); });
  };
  for (const s of ['#cam', '#gal']) $(s).onchange = e => { const l = [...e.target.files]; e.target.value = ''; l.forEach(f => fotos.push({ url: URL.createObjectURL(f) })); mostrarFotos(); };
  mostrarFotos();
  tela.oninput = atualizar;
  $('#mais').onclick = () => addItem({ nome: '', qtd: 1, unit: 0 });
  $('#x').onclick = () => venda ? verVenda(venda.id) : telas.vendas();
  $('#ok').onclick = async () => {
    const cliente = $('#cli').value.trim(), itens = ler().filter(i => i.nome), desconto = porcentagem($('#desc').value), t = comDesconto(soma(itens), desconto);
    if (!cliente || !itens.length || !t) return alert('Preencha a cliente, o produto e o valor.');
    if (t < v.parcelas.filter(p => p.pago).reduce((s, p) => s + p.valor, 0)) return alert('O total ficou menor do que a cliente já pagou. Confira os valores.');
    const novo = { id: v.id, cliente, ciclo: $('#ciclo').value.trim(), data: $('#data').value || hoje(), itens, desconto, parcelas: parcelas(t) };
    Drive.toque();
    $('#ok').disabled = true;
    novo.fotos = []; let falhou = false;
    for (const f of fotos) {
      if (f.id) { novo.fotos.push(f.id); continue; }
      try { const fid = id(); await Fotos.gravar(fid, await Fotos.comprimir(f.url)); novo.fotos.push(fid); } catch (e) { console.error(e); falhou = true; }
    }
    if (falhou) alert('A venda será salva, mas alguma foto não foi guardada.');
    if (venda) estoque(venda, 1);
    estoque(novo, -1);
    const i = db.vendas.findIndex(x => x.id === v.id); i < 0 ? db.vendas.push(novo) : db.vendas[i] = novo;
    if (!db.clientes.some(c => c.nome === cliente)) db.clientes.push({ id: id(), nome: cliente, fone: '' });
    salvar();
    for (const f of v.fotos || []) if (!novo.fotos.includes(f)) Fotos.apagar(f).catch(() => {});
    verVenda(novo.id); aviso('Venda salva');
  };
}
function estoque(v, sinal) { v.itens.forEach(i => { const p = db.produtos.find(p => p.id === i.pid); if (p) p.qtd += sinal * i.qtd; }); }

function verVenda(vid) {
  tela.oninput = null;
  const v = db.vendas.find(x => x.id === vid);
  const nota = () => `*Notinha* - ${br(v.data)}${v.ciclo ? ' - Ciclo ' + v.ciclo : ''}\nCliente: ${v.cliente}\n\n${v.itens.map(i => `${i.qtd}x ${i.nome} - ${reais(i.qtd * i.unit)}`).join('\n')}\n${v.desconto ? `\nSubtotal: ${reais(soma(v.itens))}\nDesconto ${pctTexto(v.desconto)}: - ${reais(soma(v.itens) - total(v))}` : ''}\n*Total: ${reais(total(v))}*\n${v.parcelas.map((p, n) => `${n + 1}ª ${reais(p.valor)} - ${br(p.venc)}${p.pago ? ' (paga)' : ''}`).join('\n')}`;
  montar(v.cliente, `<div class="card"><small>${br(v.data)} · Ciclo ${esc(v.ciclo || '-')}</small>${v.itens.map(i => `<div class="linha"><span>${i.qtd}x ${esc(i.nome)}</span><span>${reais(i.qtd * i.unit)}</span></div>`).join('')}<hr>${v.desconto ? `<div class="linha"><span>Subtotal</span><span>${reais(soma(v.itens))}</span></div><div class="linha ok"><span>Desconto ${pctTexto(v.desconto)}</span><span>- ${reais(soma(v.itens) - total(v))}</span></div>` : ''}<div class="linha"><b>Total</b><b>${reais(total(v))}</b></div></div>
  <h2>Parcelas</h2>${v.parcelas.map((p, n) => `<label class="card linha"><span>${n + 1}ª · ${reais(p.valor)}<br><small>${br(p.venc)}</small></span><span>Pago <input type="checkbox" data-n="${n}" ${p.pago ? 'checked' : ''}></span></label>`).join('')}
  <div id="notinha"></div><button class="btn" id="env">Enviar notinha no WhatsApp</button><button class="btn sec" id="ed">Editar</button><button class="btn sec" id="del">Excluir venda</button>`, 'vendas');
  tela.querySelectorAll('[data-n]').forEach(c => c.onchange = () => { Drive.toque(); v.parcelas[c.dataset.n].pago = c.checked; salvar(); aviso(c.checked ? 'Pagamento marcado' : 'Pagamento desmarcado'); });
  if (v.fotos?.length) Promise.all(v.fotos.map(f => Fotos.ler(f))).then(ds => {
    const e = $('#notinha'); if (!e) return;
    e.innerHTML = `<h2>${ds.length > 1 ? 'Notinhas' : 'Notinha'} (toque para ampliar)</h2>` + ds.map(d => d ? `<img class="previa" alt="Foto da notinha" src="${d}">` : '<p class="m">Esta foto não está neste celular.</p>').join('');
    e.querySelectorAll('img').forEach(i => i.onclick = () => ampliar(i.src));
  });
  $('#env').onclick = () => zap(v.cliente, nota());
  $('#ed').onclick = () => formVenda(v);
  $('#del').onclick = () => { if (!confirm('Excluir esta venda? Os produtos voltam para o estoque.')) return; (v.fotos || []).forEach(f => Fotos.apagar(f)); estoque(v, 1); db.vendas = db.vendas.filter(x => x !== v); salvar(); telas.vendas(); };
}
function formCliente(c) {
  montar(c ? c.nome : 'Nova cliente', `<label>Nome<input id="n" value="${esc(c?.nome)}"></label><label>WhatsApp com DDD<input id="f" type="tel" value="${esc(c?.fone)}"></label>
  <button class="btn" id="ok">Salvar</button><div id="hist"></div>`, 'clientes');
  $('#ok').onclick = () => {
    Drive.toque();
    const nome = $('#n').value.trim(), fone = $('#f').value.trim();
    if (!nome) return alert('Digite o nome.');
    if (db.clientes.some(x => x !== c && x.nome === nome)) return alert('Já existe uma cliente com esse nome.');
    if (c) { db.vendas.forEach(v => { if (v.cliente === c.nome) v.cliente = nome; }); Object.assign(c, { nome, fone }); } else db.clientes.push({ id: id(), nome, fone });
    salvar(); telas.clientes(); aviso('Cliente salva');
  };
  if (!c) return;
  const vs = db.vendas.filter(v => v.cliente === c.nome), falta = vs.reduce((s, v) => s + aberto(v), 0);
  $('#hist').innerHTML = `${falta ? '<button class="btn sec" id="cob">Lembrar pagamento no WhatsApp</button>' : ''}<h2>Compras</h2>${vs.map(cartaoVenda).join('')}`;
  if (falta) $('#cob').onclick = () => zap(c.nome, `Oi, ${c.nome}! Tudo bem? Passando para lembrar que há ${reais(falta)} em aberto das suas compras. Obrigada!`);
  ligarCartoes();
}
function formProduto(p) {
  montar(p ? 'Editar produto' : 'Novo produto', `<label>Nome do produto<input id="n" value="${esc(p?.nome)}"></label>
  <label>Marca<select id="m">${['Natura', 'Avon', 'Outra'].map(m => `<option ${p?.marca === m ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
  <label>Código<input id="c" inputmode="numeric" value="${esc(p?.codigo)}"></label>
  <div class="col"><label>Preço de custo<input id="cu" inputmode="decimal" value="${p ? valorCampo(p.custo) : ''}"></label><label>Preço de venda<input id="pr" inputmode="decimal" value="${p ? valorCampo(p.preco) : ''}"></label></div>
  <label>Quantidade em estoque<input id="q" type="number" value="${p?.qtd ?? 1}"></label><button class="btn" id="ok">Salvar</button>${p ? '<button class="btn sec" id="del">Excluir produto</button>' : ''}`, 'estoque');
  $('#ok').onclick = () => {
    Drive.toque();
    const nome = $('#n').value.trim();
    if (!nome) return alert('Digite o nome do produto.');
    if (db.produtos.some(x => x !== p && x.nome === nome)) return alert('Já existe um produto com esse nome.');
    const d = { nome, marca: $('#m').value, codigo: $('#c').value.trim(), custo: centavos($('#cu').value), preco: centavos($('#pr').value), qtd: parseInt($('#q').value) || 0 };
    p ? Object.assign(p, d) : db.produtos.push({ id: id(), ...d });
    salvar(); telas.estoque(); aviso('Produto salvo');
  };
  if (p) $('#del').onclick = () => { if (confirm('Excluir este produto?')) { db.produtos = db.produtos.filter(x => x !== p); salvar(); telas.estoque(); } };
}

let motor;
function carregarMotor() {
  return motor ||= new Promise((ok, erro) => {
    const s = document.createElement('script'); s.src = 'ocr/tesseract.min.js'; s.onload = ok;
    s.onerror = () => { motor = null; s.remove(); erro(new Error('sem leitor')); }; document.head.append(s);
  });
}
async function ocr(arquivo) {
  tela.oninput = null;
  montar('Ler notinha', `<img class="previa" alt="Foto da notinha" src="${URL.createObjectURL(arquivo)}">
  <button class="btn" id="digitar">Preencher olhando a foto</button>
  <button class="btn sec" id="auto">Ler automaticamente (só texto impresso)</button><p id="st"></p>
  <div id="res"><label>Texto da notinha (pode colar o texto do Google Lens)<textarea id="txt" rows="8"></textarea></label><button class="btn" id="usar">Preencher a venda</button></div><button class="btn sec" id="x">Cancelar</button>`, 'vendas');
  const st = $('#st'), res = $('#res'), txt = $('#txt');
  $('#x').onclick = () => telas.vendas();
  const foto = tela.querySelector('img').src;
  $('#usar').onclick = () => formVenda(null, { ...lerNotinha(txt.value), foto });
  $('#digitar').onclick = () => formVenda(null, { ...lerNotinha(''), foto });
  $('#auto').onclick = async () => {
  st.textContent = 'Lendo a foto, aguarde…';
  try {
    await carregarMotor();
    // Reduz fotos enormes, amplia as pequenas e deixa em tons de cinza.
    const img = await createImageBitmap(arquivo), k = Math.min(2, 1800 / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k;
    const g = c.getContext('2d'); g.filter = 'grayscale(1) contrast(1.3)'; g.drawImage(img, 0, 0, c.width, c.height);
    const abs = p => new URL(p, location.href).href;
    const w = await Tesseract.createWorker('por', 1, { workerPath: abs('ocr/worker.min.js'), corePath: abs('ocr/'), langPath: abs('ocr/') });
    const { data } = await w.recognize(c); await w.terminate();
    txt.value = data.text; st.textContent = 'Confira o texto abaixo.';
  } catch (e) { console.error(e); st.textContent = 'Não consegui ler a foto. Na primeira vez é preciso ter internet.'; }
  };
}
document.querySelectorAll('nav button').forEach(b => b.onclick = () => { tela.oninput = null; telas[b.dataset.t](); });
telas.inicio();
Drive.preparar();
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
