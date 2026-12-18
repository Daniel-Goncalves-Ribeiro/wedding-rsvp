import { google } from 'googleapis'
import { createHmac } from 'crypto'
import { STATUS_VALIDOS } from '@/types'
import type { Convite, Convidado, ConviteComConvidados, Presente, StatusConvidado } from '@/types'

function getAuth() {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL
  const rawKey = process.env.GOOGLE_PRIVATE_KEY

  if (!email || !rawKey) {
    throw new Error('Credenciais do Google não configuradas nas variáveis de ambiente.')
  }

  // Remove aspas externas se existirem e converte \n literal em quebra de linha real
  const key = rawKey
    .replace(/^"|"$/g, '')
    .replace(/\\n/g, '\n')

  // Usa JWT diretamente — mais compatível com Node.js moderno no Vercel
  return new google.auth.JWT({
    email,
    key,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  })
}

function getSheets() {
  return google.sheets({ version: 'v4', auth: getAuth() })
}

const SPREADSHEET_ID = process.env.GOOGLE_SPREADSHEET_ID!

export class RequestError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

// ─── Leitura ────────────────────────────────────────────────────────────────

export async function getConviteByToken(token: string): Promise<ConviteComConvidados | null> {
  const sheets = getSheets()

  const convitesRes = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: 'CONVITES!A2:G',
  })

  const conviteRows = convitesRes.data.values ?? []
  const conviteRow = conviteRows.find((row) => row[6] === token)

  if (!conviteRow) return null

  const convite: Convite = {
    id: conviteRow[0],
    nomeConvite: conviteRow[1],
    obs: conviteRow[2] ?? '',
    totalPessoas: Number(conviteRow[3]) || 0,
    confirmados: Number(conviteRow[4]) || 0,
    presencial: conviteRow[5] ?? '',
    token: conviteRow[6],
  }

  const convidadosRes = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: 'CONVIDADOS!A2:F',
  })

  const convidadoRows = convidadosRes.data.values ?? []
  const convidados: Convidado[] = convidadoRows
    .filter((row) => row[1] === convite.id)
    .map((row) => ({
      id: row[0],
      idConvite: row[1],
      nome: row[2],
      status: STATUS_VALIDOS.includes(row[3]) ? (row[3] as StatusConvidado) : 'Pendente',
      obs: row[4] ?? '',
      custo: row[5] ?? '',
    }))

  return { convite, convidados }
}

// ─── Escrita ─────────────────────────────────────────────────────────────────

export async function confirmarPresenca(
  token: string,
  confirmacoes: Record<string, StatusConvidado>
): Promise<void> {
  for (const status of Object.values(confirmacoes)) {
    if (!STATUS_VALIDOS.includes(status)) throw new RequestError(400, 'Dados inválidos.')
  }

  const sheets = getSheets()

  const convitesRes = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: 'CONVITES!A2:G',
  })
  const conviteRows = convitesRes.data.values ?? []
  const conviteIdx = conviteRows.findIndex((row) => row[6] === token)
  if (conviteIdx === -1) throw new RequestError(404, 'Convite não encontrado.')
  const conviteId = conviteRows[conviteIdx][0]

  const convidadosRes = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: 'CONVIDADOS!A2:F',
  })
  const rows = convidadosRes.data.values ?? []

  const atualizacoes: { range: string; values: string[][] }[] = []
  let totalConfirmados = 0

  rows.forEach((row, idx) => {
    if (row[1] !== conviteId) return
    let status: string = row[3]
    const novo = confirmacoes[row[0]]
    if (novo && novo !== status) {
      atualizacoes.push({ range: `CONVIDADOS!D${idx + 2}`, values: [[novo]] })
      status = novo
    }
    if (status === 'Confirmado') totalConfirmados++
  })

  if (atualizacoes.length === 0) return

  await sheets.spreadsheets.values.batchUpdate({
    spreadsheetId: SPREADSHEET_ID,
    requestBody: { valueInputOption: 'RAW', data: atualizacoes },
  })

  await sheets.spreadsheets.values.update({
    spreadsheetId: SPREADSHEET_ID,
    range: `CONVITES!E${conviteIdx + 2}`,
    valueInputOption: 'RAW',
    requestBody: { values: [[totalConfirmados]] },
  })
}

// ─── Presentes ───────────────────────────────────────────────────────────────

const PRESENTES_RANGE = 'PRESENTES!A2:D'
const STATUS_DISPONIVEL = 'Disponível'
const STATUS_ESCOLHIDO = 'Escolhido'
const MAX_PRESENTES = 300

function marca(token: string, idPresente: string): string {
  const secret = process.env.PRESENTES_SECRET
  if (!secret) throw new Error('PRESENTES_SECRET não configurada nas variáveis de ambiente.')
  return createHmac('sha256', secret).update(`${token}:${idPresente}`).digest('hex').slice(0, 24)
}

function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

async function exigirConvite(sheets: ReturnType<typeof getSheets>, token: string) {
  if (!token || typeof token !== 'string' || token.length > 40) {
    throw new RequestError(404, 'Convite não encontrado.')
  }
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: 'CONVITES!G2:G',
  })
  const existe = (res.data.values ?? []).some((row) => row[0] === token)
  if (!existe) throw new RequestError(404, 'Convite não encontrado.')
}

async function lerPresentes(sheets: ReturnType<typeof getSheets>): Promise<string[][]> {
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: PRESENTES_RANGE,
  })
  return (res.data.values ?? []) as string[][]
}

export async function listarPresentes(token: string): Promise<Presente[]> {
  const sheets = getSheets()
  await exigirConvite(sheets, token)
  const rows = await lerPresentes(sheets)

  return rows
    .filter((row) => row[0] && row[1])
    .map((row) => {
      const escolhido = row[2] === STATUS_ESCOLHIDO
      return {
        id: row[0],
        nome: row[1],
        escolhido,
        meu: escolhido && !!row[3] && row[3] === marca(token, row[0]),
      }
    })
}

export async function salvarPresentes(
  token: string,
  escolher: string[],
  desmarcar: string[]
): Promise<{ indisponiveis: string[] }> {
  const sheets = getSheets()
  await exigirConvite(sheets, token)
  const rows = await lerPresentes(sheets)

  const paraEscolher = new Set(escolher)
  const paraDesmarcar = new Set(desmarcar)
  const atualizacoes: { range: string; values: string[][] }[] = []
  const indisponiveis: string[] = []

  rows.forEach((row, idx) => {
    const id = row[0]
    if (!id) return
    const escolhido = row[2] === STATUS_ESCOLHIDO
    const meu = escolhido && !!row[3] && row[3] === marca(token, id)
    const linha = idx + 2

    if (paraEscolher.has(id) && !meu) {
      if (escolhido) {
        indisponiveis.push(row[1])
      } else {
        atualizacoes.push({
          range: `PRESENTES!C${linha}:D${linha}`,
          values: [[STATUS_ESCOLHIDO, marca(token, id)]],
        })
      }
    } else if (paraDesmarcar.has(id) && meu) {
      atualizacoes.push({
        range: `PRESENTES!C${linha}:D${linha}`,
        values: [[STATUS_DISPONIVEL, '']],
      })
    }
  })

  if (atualizacoes.length > 0) {
    await sheets.spreadsheets.values.batchUpdate({
      spreadsheetId: SPREADSHEET_ID,
      requestBody: { valueInputOption: 'RAW', data: atualizacoes },
    })
  }

  return { indisponiveis }
}

export async function adicionarPresente(token: string, nomeBruto: string): Promise<void> {
  const nome = String(nomeBruto ?? '').replace(/\s+/g, ' ').trim()
  if (nome.length < 2 || nome.length > 60 || !normalizar(nome)) {
    throw new RequestError(400, 'Digite um nome de presente entre 2 e 60 caracteres.')
  }

  const sheets = getSheets()
  await exigirConvite(sheets, token)
  const rows = await lerPresentes(sheets)

  if (rows.length >= MAX_PRESENTES) {
    throw new RequestError(400, 'A lista de presentes atingiu o limite.')
  }
  const chave = normalizar(nome)
  if (rows.some((row) => row[1] && normalizar(row[1]) === chave)) {
    throw new RequestError(409, 'Esse presente já está na lista.')
  }

  const maiorId = rows.reduce((max, row) => Math.max(max, Number(row[0]) || 0), 0)

  await sheets.spreadsheets.values.append({
    spreadsheetId: SPREADSHEET_ID,
    range: 'PRESENTES!A:D',
    valueInputOption: 'RAW',
    insertDataOption: 'INSERT_ROWS',
    requestBody: { values: [[String(maiorId + 1), nome, STATUS_DISPONIVEL, '']] },
  })
}
