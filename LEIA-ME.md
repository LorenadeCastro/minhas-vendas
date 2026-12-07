# Minhas Vendas

## Publicar (uma vez)
1. No GitHub, crie um repositório (ex.: `minhas-vendas`).
2. Envie todo o conteúdo desta pasta para a raiz, incluindo a pasta `ocr/`.
3. Settings > Pages > Deploy from a branch > `main` / root.
4. Abra o endereço gerado (https://SEU-USUARIO.github.io/minhas-vendas/).

## Instalar no celular dela
- Android (Chrome): menu ⋮ > "Instalar app" ou "Adicionar à tela inicial".
- iPhone (Safari): Compartilhar > "Adicionar à Tela de Início".
Abra pelo ícone, com Wi-Fi, e leia uma foto de teste. Depois teste em modo avião.
No iPhone, cadastre os dados somente pelo ícone instalado.

## Cópia automática no Google Drive (uma vez)
1. Em https://console.cloud.google.com crie um projeto.
2. APIs e serviços > Biblioteca > ative **Google Drive API**.
3. Google Auth Platform: preencha nome do app e e-mail, público "Externo". Em Público, publique o app (ou adicione o e-mail dela como usuário de teste).
4. Clientes > Criar cliente > "Aplicativo da Web". Em origens JavaScript autorizadas: `https://SEU-USUARIO.github.io`.
5. Cole o ID do cliente em `config.js`, mude `VERSAO` em `sw.js` e envie ao GitHub.
6. No app: Mais > Ligar cópia automática, com a conta Google dela.

Celular novo: use "Restaurar do Drive" ANTES de cadastrar qualquer coisa.

## Cuidados
- Os dados ficam no celular e, se ligada, na cópia do Drive (o repositório contém apenas o programa).
- Limpar os dados do navegador ou desinstalar pode apagar tudo.
- A leitura automática não entende a notinha escrita à mão. Use "Preencher olhando a foto", ou copie o texto pelo Google Lens e cole no app.
- Ao atualizar o código, mude `VERSAO` em `sw.js`.

## Arquivos
- `logica.js`: dinheiro, datas, parcelas e leitura do texto da notinha
- `app.js`: telas · `style.css`: visual · `sw.js`: funcionamento sem internet
