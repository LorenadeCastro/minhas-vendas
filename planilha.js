// Cria e lê planilhas .xlsx (várias abas) sem bibliotecas. Usada na cópia do Google Drive.
const Planilha = (() => {
  const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const enc = new TextEncoder(), dec = new TextDecoder();
  const tabCrc = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = b => { let c = 0xFFFFFFFF; for (const x of b) c = tabCrc[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  const u16 = n => [n & 255, (n >> 8) & 255], u32 = n => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];
  const xml = s => String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const letra = n => { let s = ''; for (n++; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; };

  function zip(arqs) {
    const partes = [], central = []; let pos = 0;
    for (const a of arqs) {
      const nome = enc.encode(a.nome), c = crc(a.dados), t = a.dados.length;
      const cab = Uint8Array.from([...u32(0x04034b50), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(33), ...u32(c), ...u32(t), ...u32(t), ...u16(nome.length), ...u16(0)]);
      partes.push(cab, nome, a.dados);
      central.push(Uint8Array.from([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(33), ...u32(c), ...u32(t), ...u32(t),
        ...u16(nome.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(pos)]), nome);
      pos += cab.length + nome.length + t;
    }
    const tam = central.reduce((s, x) => s + x.length, 0);
    const fim = Uint8Array.from([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(arqs.length), ...u16(arqs.length), ...u32(tam), ...u32(pos), ...u16(0)]);
    return new Blob([...partes, ...central, fim], { type: XLSX });
  }
  async function abrirZip(buf) {
    const b = new Uint8Array(buf), v = new DataView(buf);
    let f = b.length - 22; while (f >= 0 && v.getUint32(f, true) !== 0x06054b50) f--;
    if (f < 0) throw new Error('arquivo inválido');
    const n = v.getUint16(f + 10, true); let p = v.getUint32(f + 16, true); const out = {};
    for (let i = 0; i < n; i++) {
      const met = v.getUint16(p + 10, true), cs = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), el = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), lo = v.getUint32(p + 42, true);
      const nome = dec.decode(b.subarray(p + 46, p + 46 + nl));
      const ini = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true);
      let d = b.subarray(ini, ini + cs);
      if (met === 8) d = new Uint8Array(await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
      else if (met !== 0) throw new Error('arquivo inválido');
      out[nome] = dec.decode(d); p += 46 + nl + el + cl;
    }
    return out;
  }

  const folha = ab => {
    const lin = [ab.cab, ...ab.linhas].map((r, i) => `<row r="${i + 1}">${r.map((x, j) => {
      const ref = letra(j) + (i + 1);
      if (x === '' || x == null) return '';
      if (i === 0) return `<c r="${ref}" t="inlineStr" s="1"><is><t>${xml(x)}</t></is></c>`;
      if (typeof x === 'number') return `<c r="${ref}"${ab.dinheiro?.includes(j) ? ' s="2"' : ''}><v>${x}</v></c>`;
      return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xml(x)}</t></is></c>`;
    }).join('')}</row>`).join('');
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols><col min="1" max="${ab.cab.length}" width="24" customWidth="1"/></cols><sheetData>${lin}</sheetData></worksheet>`;
  };
  function criar(abas) {
    const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', R = 'http://schemas.openxmlformats.org/package/2006/relationships', O = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    const arqs = [
      ['[Content_Types].xml', `${H}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${abas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
      ['_rels/.rels', `${H}<Relationships xmlns="${R}"><Relationship Id="rId1" Type="${O}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', `${H}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${O}"><sheets>${abas.map((a, i) => `<sheet name="${xml(a.nome)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
      ['xl/_rels/workbook.xml.rels', `${H}<Relationships xmlns="${R}">${abas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${O}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${abas.length + 1}" Type="${O}/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', `${H}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>`],
      ...abas.map((a, i) => [`xl/worksheets/sheet${i + 1}.xml`, folha(a)])
    ];
    return zip(arqs.map(([nome, t]) => ({ nome, dados: enc.encode(t) })));
  }
  async function ler(buf) {
    const z = await abrirZip(buf), doc = t => new DOMParser().parseFromString(t, 'application/xml');
    const txt = e => [...e.getElementsByTagName('t')].map(x => x.textContent).join('');
    const comum = z['xl/sharedStrings.xml'] ? [...doc(z['xl/sharedStrings.xml']).getElementsByTagName('si')].map(txt) : [];
    const rels = Object.fromEntries([...doc(z['xl/_rels/workbook.xml.rels']).getElementsByTagName('Relationship')].map(r => {
      const t = r.getAttribute('Target'); return [r.getAttribute('Id'), t.startsWith('/') ? t.slice(1) : 'xl/' + t];
    }));
    const out = {};
    for (const s of doc(z['xl/workbook.xml']).getElementsByTagName('sheet')) {
      const arq = z[rels[s.getAttribute('r:id')]]; if (!arq) continue;
      out[s.getAttribute('name')] = [...doc(arq).getElementsByTagName('row')].map(r => {
        const linha = [];
        for (const c of r.getElementsByTagName('c')) {
          const col = c.getAttribute('r').match(/^[A-Z]+/)[0].split('').reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1, t = c.getAttribute('t');
          const v = c.getElementsByTagName('v')[0]?.textContent;
          linha[col] = t === 'inlineStr' ? txt(c.getElementsByTagName('is')[0]) : t === 's' ? comum[+v] : t === 'str' ? v : v === undefined ? undefined : parseFloat(v);
        }
        return linha;
      });
    }
    return out;
  }

  // ---- Conversão entre os dados do app e as abas da planilha ----
  const reais = c => c / 100, dataBr = s => s ? s.split('-').reverse().join('/') : '';
  function deDados(db, resumo) {
    const tot = v => resumo.total(v), ab = v => resumo.aberto(v);
    return [
      { nome: 'Vendas', cab: ['Data', 'Ciclo', 'Cliente', 'Produtos', 'Desconto %', 'Total', 'Em aberto', 'Parcelas', 'ID'], dinheiro: [5, 6],
        linhas: db.vendas.map(v => [dataBr(v.data), v.ciclo || '', v.cliente, v.itens.map(i => `${i.qtd}x ${i.nome}`).join(', '), v.desconto || 0, reais(tot(v)), reais(ab(v)), v.parcelas.length, v.id]) },
      { nome: 'Parcelas', cab: ['ID da venda', 'Nº', 'Valor', 'Vencimento', 'Pago', 'Cliente'], dinheiro: [2],
        linhas: db.vendas.flatMap(v => v.parcelas.map((p, n) => [v.id, n + 1, reais(p.valor), dataBr(p.venc), p.pago ? 'Sim' : 'Não', v.cliente])) },
      { nome: 'Itens', cab: ['ID da venda', 'Produto', 'Qtd', 'Valor unitário', 'ID do produto'], dinheiro: [3],
        linhas: db.vendas.flatMap(v => v.itens.map(i => [v.id, i.nome, i.qtd, reais(i.unit), i.pid || ''])) },
      { nome: 'Clientes', cab: ['Nome', 'WhatsApp', 'ID'], linhas: db.clientes.map(c => [c.nome, c.fone || '', c.id]) },
      { nome: 'Estoque', cab: ['Produto', 'Marca', 'Código', 'Custo', 'Preço de venda', 'Quantidade', 'ID'], dinheiro: [3, 4],
        linhas: db.produtos.map(p => [p.nome, p.marca || '', p.codigo || '', reais(p.custo || 0), reais(p.preco || 0), p.qtd, p.id]) }
    ];
  }
  function paraDados(abas) {
    for (const n of ['Vendas', 'Parcelas', 'Itens', 'Clientes', 'Estoque']) if (!abas[n]) throw new Error('planilha inválida');
    const lin = n => abas[n].slice(1).filter(r => r.some(x => x !== undefined && x !== ''));
    const s = x => x == null ? '' : String(x), cent = x => Math.round((parseFloat(x) || 0) * 100);
    const iso = x => { const m = s(x).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : s(x); };
    const itens = {}, parcelas = {};
    lin('Itens').forEach(r => (itens[s(r[0])] ||= []).push({ nome: s(r[1]), qtd: parseInt(r[2]) || 1, unit: cent(r[3]), ...(s(r[4]) ? { pid: s(r[4]) } : {}) }));
    lin('Parcelas').sort((a, b) => a[1] - b[1]).forEach(r => (parcelas[s(r[0])] ||= []).push({ valor: cent(r[2]), venc: iso(r[3]), pago: s(r[4]) === 'Sim' }));
    return {
      vendas: lin('Vendas').map(r => {
        const id = s(r[8]); if (!id) throw new Error('planilha inválida');
        return { id, data: iso(r[0]), ciclo: s(r[1]), cliente: s(r[2]), desconto: parseFloat(r[4]) || 0, itens: itens[id] || [], parcelas: parcelas[id] || [] };
      }),
      clientes: lin('Clientes').map(r => ({ nome: s(r[0]), fone: s(r[1]), id: s(r[2]) })),
      produtos: lin('Estoque').map(r => ({ nome: s(r[0]), marca: s(r[1]), codigo: s(r[2]), custo: cent(r[3]), preco: cent(r[4]), qtd: parseInt(r[5]) || 0, id: s(r[6]) }))
    };
  }
  return { XLSX, criar, ler, deDados, paraDados };
})();
