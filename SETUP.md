# 💍 Wedding RSVP — Guia de Setup Completo

Projeto Next.js + TypeScript para confirmação de presença no casamento via QR Code único por convite.

---

## Pré-requisitos

- [Node.js 18+](https://nodejs.org/)
- Conta no [GitHub](https://github.com)
- Conta no [Vercel](https://vercel.com) (gratuita)
- Conta no [Google Cloud](https://console.cloud.google.com)

---

## Parte 1 — Google Cloud (Service Account)

### 1.1 Criar projeto
1. Acesse [console.cloud.google.com](https://console.cloud.google.com)
2. Clique em **"Novo Projeto"** → dê um nome (ex: `wedding-rsvp`)
3. Aguarde a criação e selecione o projeto

### 1.2 Ativar a API do Sheets
1. No menu lateral, vá em **APIs e Serviços → Biblioteca**
2. Pesquise por `Google Sheets API`
3. Clique em **Ativar**

### 1.3 Criar Service Account
1. Vá em **APIs e Serviços → Credenciais**
2. Clique em **Criar credenciais → Conta de serviço**
3. Nome: `wedding-sheets-bot` (ou qualquer nome)
4. Clique em **Criar e continuar → Concluído**

### 1.4 Baixar a chave JSON
1. Na lista de contas de serviço, clique na que você criou
2. Aba **Chaves → Adicionar chave → Criar nova chave → JSON**
3. O arquivo será baixado — **guarde-o com segurança, não publique nunca**

### 1.5 Compartilhar a planilha com a Service Account
1. Abra sua planilha no Google Sheets
2. Clique em **Compartilhar**
3. Cole o e-mail da service account (parece com `nome@projeto.iam.gserviceaccount.com`)
4. Permissão: **Editor**
5. Desmarque "Notificar pessoas" → Compartilhar

---

## Parte 2 — Configurar variáveis de ambiente

Copie `.env.local.example` para `.env.local`:

```bash
cp .env.local.example .env.local
```

Preencha os valores:

| Variável | Onde encontrar |
|---|---|
| `GOOGLE_SPREADSHEET_ID` | URL da planilha: `docs.google.com/spreadsheets/d/**ID**/edit` |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | E-mail da service account (arquivo JSON → campo `client_email`) |
| `GOOGLE_PRIVATE_KEY` | Arquivo JSON → campo `private_key` (cole a string inteira com `\n`) |
| `NEXT_PUBLIC_MAPS_URL` | Link do Google Maps do local do casamento |

**Exemplo de `GOOGLE_PRIVATE_KEY`:**
```
GOOGLE_PRIVATE_KEY="-----BEGIN RSA PRIVATE KEY-----\nMIIEpAIBAAKCAQEA...\n-----END RSA PRIVATE KEY-----"
```

---

## Parte 3 — Rodar localmente

```bash
npm install
npm run dev
```

Acesse: `http://localhost:3000/convite/HGNSHY7TQU`

---

## Parte 4 — Deploy no Vercel

### 4.1 Subir para o GitHub
```bash
git init
git add .
git commit -m "initial commit"
# Crie um repositório no GitHub e siga as instruções para push
```

### 4.2 Importar no Vercel
1. Acesse [vercel.com/new](https://vercel.com/new)
2. Conecte sua conta do GitHub
3. Selecione o repositório
4. Clique em **Deploy** (configurações padrão funcionam)

### 4.3 Adicionar variáveis de ambiente no Vercel
1. Após o deploy, vá em **Settings → Environment Variables**
2. Adicione as mesmas variáveis do `.env.local`:
   - `GOOGLE_SPREADSHEET_ID`
   - `GOOGLE_SERVICE_ACCOUNT_EMAIL`
   - `GOOGLE_PRIVATE_KEY`
   - `NEXT_PUBLIC_MAPS_URL`
3. Clique em **Save** e depois em **Redeploy** (necessário para as variáveis surtirem efeito)

---

## Parte 5 — Gerar os QR Codes

Para cada convite, o link será:
```
https://SEU-PROJETO.vercel.app/convite/TOKEN
```

Exemplo: `https://casamento-cesar.vercel.app/convite/HGNSHY7TQU`

Você pode usar qualquer gerador de QR Code gratuito:
- [qr-code-generator.com](https://www.qr-code-generator.com)
- [goqr.me](https://goqr.me)

Gere um QR Code por TOKEN e inclua no convite correspondente.

---

## Estrutura do projeto

```
src/
├── app/
│   ├── api/
│   │   ├── convite/[token]/route.ts   ← GET: busca convite por token
│   │   └── confirm/route.ts           ← POST: salva confirmações
│   ├── convite/[token]/
│   │   ├── page.tsx                   ← Página de confirmação
│   │   └── page.module.css
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── lib/
│   └── sheets.ts                      ← Toda a lógica com Google Sheets
└── types/
    └── index.ts                       ← Tipos TypeScript
```

---

## O que acontece quando o convidado escaneia o QR Code?

1. Abre `casamento.vercel.app/convite/TOKEN`
2. O sistema busca o TOKEN na aba **CONVITES** da planilha
3. Carrega os convidados daquele convite da aba **CONVIDADOS**
4. Exibe checkboxes com o nome de cada pessoa
5. Ao confirmar → atualiza coluna **Status** em CONVIDADOS + **Confirmados** em CONVITES
6. Botão de localização abre o Google Maps

---

## Dúvidas comuns

**O QR Code pode ser escaneado várias vezes?**  
Sim. O sistema mostra o estado atual e permite atualizar. Se já confirmou, aparece um aviso.

**Funciona no celular?**  
Sim, o layout é responsivo.

**A planilha do AppScript continua funcionando?**  
Sim! O projeto só usa a API do Sheets para ler/escrever. O AppScript continua funcionando normalmente na mesma planilha.

**É seguro?**  
As credenciais ficam em variáveis de ambiente no Vercel — nunca no código. O TOKEN único por convite garante que ninguém acesse o convite de outra pessoa.
