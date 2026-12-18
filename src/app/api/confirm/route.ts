import { NextRequest, NextResponse } from 'next/server'
import { confirmarPresenca, RequestError } from '@/lib/sheets'
import type { StatusConvidado } from '@/types'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { token, confirmacoes } = body as {
      token: string
      confirmacoes: Record<string, StatusConvidado>
    }

    if (!token || !confirmacoes || typeof confirmacoes !== 'object') {
      return NextResponse.json({ error: 'Dados inválidos.' }, { status: 400 })
    }

    await confirmarPresenca(token, confirmacoes)

    return NextResponse.json({ ok: true })
  } catch (err) {
    if (err instanceof RequestError) {
      return NextResponse.json({ error: err.message }, { status: err.status })
    }
    console.error('Erro ao confirmar presença:', err)
    return NextResponse.json(
      { error: 'Erro interno. Tente novamente mais tarde.' },
      { status: 500 }
    )
  }
}
