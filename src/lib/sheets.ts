import { google } from 'googleapis'
import type { Convite, Convidado, ConviteComConvidados } from '@/types'

function getAuth() {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL
  const key = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, '\n')

  if (!email || !key) {
    throw new Error('Credenciais do Google não configuradas nas variáveis de ambiente.')
  }

  return new google.auth.GoogleAuth({
    credentials: {
      client_email: email,
      private_key: key,
    },
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  })
}

function getSheets() {
  return google.sheets({ version: 'v4', auth: getAuth() })
}

const SPREADSHEET_ID = process.env.GOOGLE_SPREADSHEET_ID!

// ─── Leitura ────────────────────────────────────────────────────────────────

export async function getConviteByToken(token: string): Promise<ConviteComConvidados | null> {
  const sheets = getSheets()

  // Busca aba CONVITES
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

  // Busca aba CONVIDADOS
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
      status: (row[3] as Convidado['status']) ?? 'Pendente',
      obs: row[4] ?? '',
      custo: row[5] ?? '',
    }))

  return { convite, convidados }
}

// ─── Escrita ─────────────────────────────────────────────────────────────────

export async function confirmarPresenca(
  token: string,
  confirmacoes: Record<string, boolean> // { idConvidado: true/false }
): Promise<void> {
  const sheets = getSheets()

  // 1. Busca todas as linhas de CONVIDADOS
  const convidadosRes = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: 'CONVIDADOS!A2:F',
  })

  const rows = convidadosRes.data.values ?? []

  // 2. Monta as atualizações de status por convidado
  const requests = rows
    .map((row, idx) => {
      const idConvidado = row[0]
      if (!(idConvidado in confirmacoes)) return null

      const novoStatus = confirmacoes[idConvidado] ? 'Confirmado' : 'Recusado'
      const sheetRow = idx + 2 // +1 header, +1 porque idx começa em 0

      return {
        range: `CONVIDADOS!D${sheetRow}`,
        values: [[novoStatus]],
      }
    })
    .filter(Boolean) as { range: string; values: string[][] }[]

  if (requests.length === 0) return

  // 3. Atualiza os status dos convidados (batch)
  await sheets.spreadsheets.values.batchUpdate({
    spreadsheetId: SPREADSHEET_ID,
    requestBody: {
      valueInputOption: 'RAW',
      data: requests,
    },
  })

  // 4. Recalcula total de confirmados e atualiza aba CONVITES
  const convitesRes = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: 'CONVITES!A2:G',
  })

  const conviteRows = convitesRes.data.values ?? []
  const conviteIdx = conviteRows.findIndex((row) => row[6] === token)
  if (conviteIdx === -1) return

  const conviteId = conviteRows[conviteIdx][0]

  // Busca convidados atualizados para recontagem
  const convidadosAtualizadosRes = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: 'CONVIDADOS!A2:F',
  })

  const convidadosAtualizados = convidadosAtualizadosRes.data.values ?? []
  const totalConfirmados = convidadosAtualizados.filter(
    (row) => row[1] === conviteId && row[3] === 'Confirmado'
  ).length

  const conviteSheetRow = conviteIdx + 2
  await sheets.spreadsheets.values.update({
    spreadsheetId: SPREADSHEET_ID,
    range: `CONVITES!E${conviteSheetRow}`,
    valueInputOption: 'RAW',
    requestBody: { values: [[totalConfirmados]] },
  })
}
