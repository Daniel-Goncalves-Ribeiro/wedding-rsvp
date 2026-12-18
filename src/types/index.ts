export type StatusConvidado = 'Pendente' | 'Confirmado' | 'Recusado'

export const STATUS_VALIDOS: StatusConvidado[] = ['Pendente', 'Confirmado', 'Recusado']

export interface Convite {
  id: string
  nomeConvite: string
  obs: string
  totalPessoas: number
  confirmados: number
  presencial: string
  token: string
}

export interface Convidado {
  id: string
  idConvite: string
  nome: string
  status: StatusConvidado
  obs: string
  custo: string
}

export interface ConviteComConvidados {
  convite: Convite
  convidados: Convidado[]
}

export interface Presente {
  id: string
  nome: string
  escolhido: boolean
  meu: boolean
}
