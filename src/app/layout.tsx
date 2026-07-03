import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Confirmação de Presença',
  description: 'Confirme sua presença no nosso casamento',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  )
}
