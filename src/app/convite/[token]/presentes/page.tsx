'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import type { Presente } from '@/types'
import styles from './page.module.css'

type Status = 'loading' | 'not-found' | 'error' | 'ready'

const PIX_COPIA_COLA = process.env.NEXT_PUBLIC_PIX_COPIA_COLA ?? ''

function normalizar(texto: string) {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

async function copiarTexto(texto: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto)
    return true
  } catch {
    try {
      const area = document.createElement('textarea')
      area.value = texto
      area.style.position = 'fixed'
      area.style.opacity = '0'
      document.body.appendChild(area)
      area.select()
      const ok = document.execCommand('copy')
      document.body.removeChild(area)
      return ok
    } catch {
      return false
    }
  }
}

export default function PresentesPage({ params }: { params: { token: string } }) {
  const { token } = params

  const [status, setStatus] = useState<Status>('loading')
  const [presentes, setPresentes] = useState<Presente[]>([])
  const [marcados, setMarcados] = useState<Record<string, boolean>>({})
  const [busca, setBusca] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [adicionando, setAdicionando] = useState(false)
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null)
  const [pixCopiado, setPixCopiado] = useState(false)

  const carregar = useCallback(
    async (preservar: boolean) => {
      try {
        const res = await fetch(`/api/presentes?token=${encodeURIComponent(token)}`, {
          cache: 'no-store',
        })
        if (res.status === 404) { setStatus('not-found'); return }
        if (!res.ok) { setStatus('error'); return }
        const json: { presentes: Presente[] } = await res.json()
        setPresentes(json.presentes)
        setMarcados((anterior) => {
          const novo: Record<string, boolean> = {}
          for (const p of json.presentes) {
            novo[p.id] = p.meu || (preservar && !p.escolhido && !!anterior[p.id])
          }
          return novo
        })
        setStatus('ready')
      } catch {
        setStatus('error')
      }
    },
    [token]
  )

  useEffect(() => { carregar(false) }, [carregar])

  const visiveis = useMemo(() => {
    const termo = normalizar(busca)
    const filtrados = presentes.filter((p) => !termo || normalizar(p.nome).includes(termo))
    return [...filtrados.filter((p) => !p.escolhido), ...filtrados.filter((p) => p.escolhido)]
  }, [presentes, busca])

  const nomeDigitado = busca.replace(/\s+/g, ' ').trim()
  const jaExiste = presentes.some((p) => normalizar(p.nome) === normalizar(nomeDigitado))
  const podeAdicionar = nomeDigitado.length >= 2 && !jaExiste && !adicionando

  const escolher = presentes.filter((p) => !p.escolhido && marcados[p.id]).map((p) => p.id)
  const desmarcar = presentes.filter((p) => p.meu && !marcados[p.id]).map((p) => p.id)
  const alterado = escolher.length + desmarcar.length > 0

  const salvar = async () => {
    setSalvando(true)
    setAviso(null)
    try {
      const res = await fetch('/api/presentes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, acao: 'salvar', escolher, desmarcar }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setAviso({ tipo: 'erro', texto: json.error ?? 'Não foi possível salvar. Tente novamente.' })
      } else if (json.indisponiveis?.length) {
        setAviso({
          tipo: 'erro',
          texto: `Alguém acabou de escolher: ${json.indisponiveis.join(', ')}. Os demais foram salvos.`,
        })
      } else {
        setAviso({ tipo: 'ok', texto: 'Salvo! Obrigado pelo carinho ♡' })
      }
      await carregar(false)
    } catch {
      setAviso({ tipo: 'erro', texto: 'Não foi possível salvar. Tente novamente.' })
    }
    setSalvando(false)
  }

  const adicionar = async () => {
    if (!podeAdicionar) return
    setAdicionando(true)
    setAviso(null)
    try {
      const res = await fetch('/api/presentes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, acao: 'adicionar', nome: nomeDigitado }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setAviso({ tipo: 'erro', texto: json.error ?? 'Não foi possível adicionar.' })
      } else {
        setAviso({ tipo: 'ok', texto: 'Presente adicionado à lista.' })
        await carregar(true)
        setBusca('')
      }
    } catch {
      setAviso({ tipo: 'erro', texto: 'Não foi possível adicionar.' })
    }
    setAdicionando(false)
  }

  const copiarPix = async () => {
    const ok = await copiarTexto(PIX_COPIA_COLA)
    setPixCopiado(ok)
    if (ok) setTimeout(() => setPixCopiado(false), 2500)
    else setAviso({ tipo: 'erro', texto: 'Não consegui copiar. Segure o código para copiar manualmente.' })
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link href={`/convite/${token}`} className={styles.back}>
          ← Voltar
        </Link>
        <h1 className={styles.title}>Lista de presentes</h1>
      </header>

      {status === 'loading' && <p className={styles.state}>Carregando…</p>}
      {status === 'not-found' && <p className={styles.state}>Convite não encontrado. Verifique o QR Code.</p>}
      {status === 'error' && (
        <div className={styles.state}>
          <p>Algo deu errado.</p>
          <button className={styles.btnLine} onClick={() => carregar(false)}>Tentar novamente</button>
        </div>
      )}

      {status === 'ready' && (
        <>
          {PIX_COPIA_COLA && (
            <details className={styles.pix}>
              <summary>Prefere presentear com Pix?</summary>
              <div className={styles.pixBody}>
                <p className={styles.pixHint}>
                  Toque em copiar, abra o app do seu banco, vá em Pix → Pix Copia e Cola, cole o código e digite o valor.
                </p>
                <button className={styles.btnPrimary} onClick={copiarPix}>
                  {pixCopiado ? 'Código copiado ✓' : 'Copiar Pix Copia e Cola'}
                </button>
                <p className={styles.pixHint}>Está no computador? Aponte a câmera do celular:</p>
                <img src="/pix-qr.jpg" alt="QR Code do Pix" className={styles.qr} />
              </div>
            </details>
          )}

          <div className={styles.searchRow}>
            <input
              className={styles.search}
              type="text"
              value={busca}
              maxLength={60}
              placeholder="Buscar ou adicionar presente"
              onChange={(e) => setBusca(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') adicionar() }}
            />
            <button
              className={styles.btnAdd}
              onClick={adicionar}
              disabled={!podeAdicionar}
              aria-label="Adicionar à lista"
              title={jaExiste ? 'Esse presente já está na lista' : 'Adicionar à lista'}
            >
              +
            </button>
          </div>

          {aviso && (
            <p className={aviso.tipo === 'ok' ? styles.avisoOk : styles.avisoErro}>{aviso.texto}</p>
          )}

          <ul className={styles.list}>
            {visiveis.map((p) => {
              const bloqueado = p.escolhido && !p.meu
              return (
                <li key={p.id} className={`${styles.item} ${p.escolhido ? styles.itemEscolhido : ''}`}>
                  <label className={styles.label}>
                    <input
                      type="checkbox"
                      className={styles.check}
                      checked={!!marcados[p.id] || bloqueado}
                      disabled={bloqueado}
                      onChange={() => setMarcados((m) => ({ ...m, [p.id]: !m[p.id] }))}
                    />
                    <span className={`${styles.nome} ${p.escolhido ? styles.riscado : ''}`}>{p.nome}</span>
                  </label>
                </li>
              )
            })}
            {visiveis.length === 0 && (
              <li className={styles.vazio}>
                Nada encontrado. {podeAdicionar ? 'Toque em + para adicionar à lista.' : ''}
              </li>
            )}
          </ul>

          <div className={styles.footer}>
            <button className={styles.btnPrimary} onClick={salvar} disabled={!alterado || salvando}>
              {salvando ? 'Salvando…' : 'Salvar'}
            </button>
          </div>
        </>
      )}
    </main>
  )
}
