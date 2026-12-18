import { NextRequest, NextResponse } from 'next/server'
import {
  adicionarPresente,
  listarPresentes,
  salvarPresentes,
  RequestError,
} from '@/lib/sheets'

export const dynamic = 'force-dynamic'

function erro(err: unknown) {
  if (err instanceof RequestError) {
    return NextResponse.json({ error: err.message }, { status: err.status })
  }
  console.error('Erro em /api/presentes:', err)
  return NextResponse.json(
    { error: 'Erro interno. Tente novamente mais tarde.' },
    { status: 500 }
  )
}

export async function GET(req: NextRequest) {
  try {
    const token = req.nextUrl.searchParams.get('token') ?? ''
    const presentes = await listarPresentes(token)
    return NextResponse.json(
      { presentes },
      { headers: { 'Cache-Control': 'no-store' } }
    )
  } catch (err) {
    return erro(err)
  }
}

function listaDeIds(valor: unknown): string[] {
  if (!Array.isArray(valor)) return []
  return valor.filter((v): v is string => typeof v === 'string').slice(0, 300)
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { token, acao } = body as { token?: string; acao?: string }

    if (!token || typeof token !== 'string') {
      return NextResponse.json({ error: 'Dados inválidos.' }, { status: 400 })
    }

    if (acao === 'salvar') {
      const resultado = await salvarPresentes(
        token,
        listaDeIds(body.escolher),
        listaDeIds(body.desmarcar)
      )
      return NextResponse.json({ ok: true, ...resultado })
    }

    if (acao === 'adicionar') {
      await adicionarPresente(token, body.nome)
      return NextResponse.json({ ok: true })
    }

    return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 })
  } catch (err) {
    return erro(err)
  }
}
