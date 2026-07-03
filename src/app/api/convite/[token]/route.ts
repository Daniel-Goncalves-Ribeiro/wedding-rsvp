import { NextRequest, NextResponse } from 'next/server'
import { getConviteByToken } from '@/lib/sheets'

export async function GET(
  _req: NextRequest,
  { params }: { params: { token: string } }
) {
  try {
    const data = await getConviteByToken(params.token)

    if (!data) {
      return NextResponse.json(
        { error: 'Convite não encontrado.' },
        { status: 404 }
      )
    }

    return NextResponse.json(data)
  } catch (err) {
    console.error('Erro ao buscar convite:', err)
    return NextResponse.json(
      { error: 'Erro interno. Tente novamente mais tarde.' },
      { status: 500 }
    )
  }
}
