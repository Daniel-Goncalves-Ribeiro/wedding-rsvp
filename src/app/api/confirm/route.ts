import { NextRequest, NextResponse } from 'next/server'
import { confirmarPresenca } from '@/lib/sheets'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { token, confirmacoes } = body as {
      token: string
      confirmacoes: Record<string, boolean>
    }

    if (!token || !confirmacoes || typeof confirmacoes !== 'object') {
      return NextResponse.json({ error: 'Dados inválidos.' }, { status: 400 })
    }

    await confirmarPresenca(token, confirmacoes)

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('Erro ao confirmar presença:', err)
    return NextResponse.json(
      { error: 'Erro interno. Tente novamente mais tarde.' },
      { status: 500 }
    )
  }
}
