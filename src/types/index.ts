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
  status: 'Pendente' | 'Confirmado' | 'Recusado'
  obs: string
  custo: string
}

export interface ConviteComConvidados {
  convite: Convite
  convidados: Convidado[]
}
