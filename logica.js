// Funções puras: dinheiro (sempre em centavos), datas, parcelas e leitura da notinha.
const centavos = s => {
  s = String(s ?? '').replace(/[^\d,.]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return Math.round((parseFloat(s) || 0) * 100);
};
const reais = c => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const br = s => s ? s.split('-').reverse().join('/') : '';
// Soma meses sem "pular" mês: 31/01 + 1 = último dia de fevereiro.
const maisMeses = (s, n) => {
  const [a, m, d] = s.split('-').map(Number);
  return iso(new Date(a, m - 1 + n, Math.min(d, new Date(a, m + n, 0).getDate())));
};
// Aplica o desconto em porcentagem sobre o total (em centavos).
const comDesconto = (subtotal, pct) => subtotal - Math.round(subtotal * (pct || 0) / 100);
const porcentagem = s => Math.min(99, Math.max(0, parseFloat(String(s).replace(',', '.')) || 0));
// Mantém o que já foi pago e divide o restante nas parcelas em aberto.
function parcelar(total, n, primeira, antigas = []) {
  const pagas = antigas.filter(p => p.pago);
  const resto = total - pagas.reduce((s, p) => s + p.valor, 0);
  if (resto <= 0) return pagas;
  const q = Math.max(1, n - pagas.length), base = Math.floor(resto / q), sobra = resto - base * q;
  return pagas.concat(Array.from({ length: q }, (_, i) => ({
    valor: base + (i < sobra ? 1 : 0), venc: maisMeses(primeira, pagas.length + i), pago: false })));
}
function lerNotinha(texto) {
  const r = { cliente: '', ciclo: '', itens: [], venc: '', parcelas: 0 };
  const datas = [];
  const linhas = texto.split('\n').map(l => l.trim()).filter(Boolean);
  for (let [n, linha] of linhas.entries()) {
    let m;
    // Notinha dela: parcelas escritas como "1ª parc. 10/01/27 - 139,95".
    if ((m = linha.match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4})\s*[-–]\s*(?:R\$\s*)?\d+[.,]\d{2}/))) {
      datas.push(`${m[3].length === 2 ? '20' + m[3] : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`); continue;
    }
    if (/[÷=]/.test(linha)) continue;
    if (/^cliente\s*:?$/i.test(linha)) { r.cliente = linhas[n + 1] || ''; continue; }
    linha = linha.replace(/(\d)\.(\d{2})$/, '$1,$2');
    if ((m = linha.match(/^(?:cliente|nome)\s*[:\-]?\s*(.+)/i))) r.cliente = m[1];
    else if ((m = linha.match(/^ciclo\s*[:\-]?\s*(\d+)/i))) r.ciclo = m[1];
    else if ((m = linha.match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/)) && /venc|pag|data/i.test(linha)) {
      const a = !m[3] ? new Date().getFullYear() : m[3].length === 2 ? 2000 + +m[3] : +m[3];
      if (+m[2] >= 1 && +m[2] <= 12 && +m[1] >= 1 && +m[1] <= 31) r.venc = `${a}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    } else if (!/total|subtotal|parcela/i.test(linha) && (m = linha.match(/^(?:(\d{1,2})\s*(?:x\s+|un\.?\s+|\s))?\s*(.*?[a-zà-ú].*?)[\s.:\-]*(?:R\$\s*)?(\d[\d.]*,\d{2})$/i))) {
      const qtd = +m[1] || 1;
      r.itens.push({ nome: m[2].replace(/R\$/g, '').trim(), qtd, unit: Math.round(centavos(m[3]) / qtd) });
    }
  }
  if (datas.length) { r.venc = datas.sort()[0]; r.parcelas = datas.length; }
  return r;
}
if (typeof module !== 'undefined') module.exports = { centavos, maisMeses, parcelar, lerNotinha, comDesconto, porcentagem };
