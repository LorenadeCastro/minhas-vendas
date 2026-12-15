# Minhas Vendas

Aplicativo de celular, gratuito e sem servidor, para **consultoras de venda direta** (Natura, Avon e similares) controlarem vendas, parcelas, clientes e estoque no lugar do caderno e das notinhas de papel.

Nasceu para uma consultora real e já é usado por ela. O objetivo agora é evoluir para que **qualquer revendedora possa usar** e **qualquer pessoa possa contribuir**.

> **Status:** em uso real, ainda pré-1.0. Funciona bem para uma pessoa em um celular. Veja [Limitações conhecidas](#limitações-conhecidas) e o [Roteiro](#roteiro-ideias-para-torná-lo-útil-a-todos).

---

## O que ele faz

| Área | Recursos |
|---|---|
| **Vendas** | Cliente, ciclo, data, vários produtos, **desconto em %**, parcelas (valor e vencimento), marcação de "pago" por parcela, filtro por ciclo |
| **Início** | Total a receber, total em atraso e próximos vencimentos |
| **Clientes** | Cadastro com WhatsApp, histórico de compras, lembrete de pagamento e notinha enviados pelo WhatsApp |
| **Estoque** | Produtos com marca, código, custo, preço e quantidade (quando o produto da venda está cadastrado, a venda dá baixa na quantidade) |
| **Notinhas** | Anexar **várias fotos** por venda (câmera ou galeria), consultar depois e ampliar |
| **Leitura de notinha** | OCR no próprio aparelho (Tesseract.js) para texto impresso; para letra de mão, preencher olhando a foto |
| **Backup** | Cópia automática em planilha `.xlsx` no Google Drive, arquivo de backup local (com fotos) e exportação CSV |
| **Offline** | Funciona sem internet depois de instalado |

## Princípios de projeto

Quem for contribuir deve preservar estes pontos, que explicam as decisões do código:

1. **Os dados são da usuária.** Ficam no aparelho dela (e, se ela quiser, no Drive dela). Não existe servidor nosso.
2. **Offline primeiro.** Tudo, inclusive o OCR e o idioma português, está dentro do app e vai para o cache.
3. **Sem etapa de build e sem dependências.** É HTML, CSS e JavaScript puros. Dá para editar um arquivo no GitHub e publicar.
4. **Feito para quem não é da tecnologia.** Botões grandes, textos em português simples, poucas telas, confirmação antes de apagar.
5. **Dinheiro sempre em centavos inteiros.** Nunca use `float` para valores (`27990`, não `279.9`). Só se converte para reais ao exibir.

---

## Para quem vai usar

### Instalar no celular
1. Abra o endereço do app no navegador, com internet:
   - **Android (Chrome):** menu ⋮ > *Instalar app* (ou *Adicionar à tela inicial*).
   - **iPhone (Safari):** Compartilhar > *Adicionar à Tela de Início*.
2. Abra sempre pelo **ícone**, não pelo navegador.
3. Teste uma vez em modo avião para confirmar que abre.

### Atualizações
O app baixa a versão nova sozinho. Para ela aparecer, **feche o app por completo e abra de novo** (às vezes duas vezes). Os dados continuam lá.

### Cuidados com os dados
- Os dados ficam **neste celular**. Limpar os dados do navegador, desinstalar ou perder o aparelho pode apagar tudo.
- Ligue a **cópia automática no Drive** em *Mais* e faça também, de vez em quando, *Salvar cópia (backup)*: esse arquivo é o único que leva as **fotos**.
- Celular novo: use **Restaurar do Drive antes de cadastrar qualquer coisa**.

---

## Para quem vai desenvolver

### Rodar no computador
Não há nada para instalar além de um servidor de arquivos estáticos. O service worker exige `localhost` ou HTTPS, então não abra o `index.html` com duplo clique.

```bash
git clone https://github.com/LorenadeCastro/minhas-vendas
cd minhas-vendas
python3 -m http.server 8000      # ou: npx serve
# abra http://localhost:8000
```

Teste no tamanho de celular (DevTools > modo dispositivo, 390 px de largura).

### Testes
As regras de negócio (dinheiro, datas, parcelas, desconto, leitura da notinha) ficam em `logica.js` e têm testes automatizados. Precisa do Node 18 ou mais novo.

```bash
node --test tests/*.test.js
```

O restante (telas, câmera, Drive, offline) ainda é testado **à mão**. Antes de abrir um pull request, confira:

- [ ] criar, editar e excluir uma venda, com 2 ou mais produtos e parcelas
- [ ] marcar e desmarcar uma parcela como paga
- [ ] anexar 2 fotos, salvar, reabrir a venda e remover uma
- [ ] fechar e abrir o app: os dados continuam
- [ ] modo avião: o app abre e funciona
- [ ] backup, restaurar um arquivo e (se mexeu no Drive) enviar e restaurar do Drive

### Estrutura

| Arquivo | Função |
|---|---|
| `index.html` | Casca da página e ordem de carregamento dos scripts |
| `app.js` | Telas, formulários e fluxo (venda, cliente, estoque, backup) |
| `logica.js` | **Funções puras** e testáveis: dinheiro, datas, parcelas, desconto, leitura de notinha |
| `fotos.js` | Fotos das notinhas no IndexedDB (com compressão) |
| `drive.js` | Login Google e envio/restauração da cópia no Drive |
| `planilha.js` | Gera e lê `.xlsx` sem bibliotecas (zip e XML escritos à mão) |
| `sw.js` | Service worker: cache para funcionar offline e atualização |
| `config.js` | ID do cliente do Google (`GOOGLE_CLIENT_ID`) |
| `style.css`, `manifest.webmanifest`, `icon-*.png` | Visual e instalação como app |
| `ocr/` | Tesseract.js, núcleo WebAssembly e idioma português (tudo local) |
| `tests/` | Testes automatizados de `logica.js` |

### Onde ficam os dados
- **`localStorage`**, chave `minhasVendas`: um único JSON com vendas, produtos e clientes.
- **IndexedDB**, banco `notinhas`, tabela `fotos`: as imagens (JPEG, redimensionadas para no máximo 1600 px). A venda guarda só os ids.
- `localStorage`, chaves `drive.*`: estado da cópia no Drive.

```jsonc
{
  "vendas": [{
    "id": "mxgiy80sio56", "cliente": "Paula Silva", "ciclo": "17", "data": "2026-12-09",
    "itens": [{ "nome": "Col. Essencial Sentir", "qtd": 1, "unit": 27990, "pid": "p1" }],
    "desconto": 10,                                   // porcentagem
    "parcelas": [{ "valor": 25191, "venc": "2027-01-10", "pago": false }],
    "fotos": ["mxgj3k1abc"]                           // ids no IndexedDB
  }],
  "produtos": [{ "id": "p1", "nome": "…", "marca": "Natura", "codigo": "", "custo": 0, "preco": 27990, "qtd": 3 }],
  "clientes": [{ "id": "c1", "nome": "Paula Silva", "fone": "31999990000" }]
}
```

Valores em centavos, datas em `AAAA-MM-DD`. Versões antigas guardavam `foto` (uma só); a função `migrar` em `app.js` converte para `fotos`. **Mudanças no formato precisam de migração**, porque há dados reais em uso.

### Publicar (GitHub Pages)
1. Envie o conteúdo do repositório para a raiz da branch `main`, inclusive `ocr/`.
2. *Settings > Pages > Deploy from a branch > `main` / root*.
3. O endereço sai como `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`.

**Regra de ouro das atualizações:** toda mudança que o usuário precise receber exige **trocar `VERSAO` em `sw.js`** (`'v12'` > `'v13'`) e, se criou um arquivo novo, **incluí-lo na lista `ARQUIVOS`**. Sem isso, os celulares continuam com a versão guardada no cache. Envie todos os arquivos num único commit, porque vários commits seguidos cancelam a publicação anterior.

### Cópia no Google Drive (configuração única por instalação)
1. Em [console.cloud.google.com](https://console.cloud.google.com), crie um projeto.
2. *APIs e serviços > Biblioteca*: ative a **Google Drive API**.
3. *Google Auth Platform*: nome do app, e-mail de contato, público **Externo**. Publique o app, ou adicione os e-mails das usuárias como usuários de teste.
4. *Clientes > Criar cliente > Aplicativo da Web*. Em *Origens JavaScript autorizadas*, coloque `https://SEU-USUARIO.github.io` (sem caminho e sem barra no final).
5. Cole o **ID do cliente** em `config.js`.
6. No app: *Mais > Ligar cópia automática*.

Segurança: o app pede só o escopo `drive.file`, que dá acesso **apenas aos arquivos que ele mesmo criou**, nunca ao resto do Drive. O ID do cliente **não é um segredo** (aparece no código de qualquer site que usa login do Google); a chave secreta nunca deve entrar no repositório. O repositório é público e deve conter **somente código, nunca dados reais de clientes**.

Erros comuns: `origin_mismatch` (a origem do passo 4 difere do endereço do app) e `access_denied` (app em modo de teste e e-mail não cadastrado).

---

## Limitações conhecidas

- **Um aparelho por pessoa.** Não há sincronização entre celulares; o Drive é só cópia de segurança.
- **As fotos não vão para o Drive.** Só o backup em arquivo as inclui.
- **OCR só funciona bem com texto impresso.** Letra de mão não é reconhecida; por isso existe o modo "Preencher olhando a foto".
- **A autorização do Google dura cerca de 1 hora.** Depois, ao salvar, pode abrir rapidamente uma janela do Google para renovar.
- **O `localStorage` tem limite (cerca de 5 MB).** Basta para milhares de vendas, mas é um teto. Uma migração para IndexedDB será necessária para uso muito intenso.
- **iPhone:** o Safari pode apagar dados de sites usados raramente. Instalar na tela de início ajuda, mas o backup continua indispensável.
- Parcelas são sempre **mensais**, a partir da data da primeira. Datas irregulares ainda não podem ser editadas uma a uma.
- Não registra **quando** nem **como** a parcela foi paga, nem pagamento parcial.
- Interface somente em português do Brasil.

## Roteiro: ideias para torná-lo útil a todos

São ideias, não promessas. Contribuições são bem-vindas, e abrir uma *issue* antes de começar é o melhor caminho.

- **Personalização por revendedora:** nome e logo próprios, sem editar código (hoje o ícone e o nome são fixos).
- **Pagamentos:** data e forma (Pix, dinheiro, cartão), pagamento parcial e datas de parcela editáveis.
- **Relatórios:** lucro por ciclo (o custo já existe no estoque), mais vendidos, quem mais deve.
- **Lembretes** de vencimento.
- **Sincronização opcional** entre aparelhos, mantendo "os dados são da usuária".
- **Cadastro do catálogo** de produtos (importar uma lista) e desconto por item.
- **Outras marcas e países:** moeda, idioma e formato de data configuráveis.
- **Acessibilidade:** testes com leitor de tela, fonte ajustável e contraste.
- **Mais testes automatizados**, incluindo de interface (por exemplo, Playwright).

## Como contribuir

1. Abra uma *issue* descrevendo o problema ou a ideia.
2. Faça um *fork*, crie uma branch e mantenha a mudança pequena e focada.
3. Siga os [princípios de projeto](#princípios-de-projeto): sem dependências novas, dinheiro em centavos, texto em português simples.
4. Se mudou regra de negócio, **escreva ou ajuste um teste** em `tests/`.
5. Se mudou o formato dos dados, **inclua a migração**.
6. Se a mudança precisa chegar às usuárias, troque `VERSAO` em `sw.js`.
7. Rode `node --test tests/*.test.js` e o checklist manual acima.
8. Abra o *pull request* explicando o que mudou e como testou.

## Licença

[MIT](LICENSE): uso, cópia, modificação e distribuição livres, inclusive comercial, desde que o aviso de copyright seja mantido. Ao contribuir, você concorda que sua contribuição seja distribuída sob a mesma licença.

As bibliotecas da pasta `ocr/` seguem as licenças próprias de cada uma (veja Créditos).

## Créditos

- [Tesseract.js](https://github.com/naptha/tesseract.js) e dados de idioma do [tessdata](https://github.com/tesseract-ocr/tessdata) (Apache-2.0), para o reconhecimento de texto.
