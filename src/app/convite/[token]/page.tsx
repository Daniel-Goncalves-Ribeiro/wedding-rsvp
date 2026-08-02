'use client'

import { useEffect, useState, useCallback } from 'react'
import type { ConviteComConvidados } from '@/types'
import styles from './page.module.css'

type Status = 'loading' | 'not-found' | 'error' | 'ready' | 'saving' | 'done'

const MAPS_URL = process.env.NEXT_PUBLIC_MAPS_URL ?? '#'

// Link universal que abre Maps no iOS, Waze ou Google Maps no Android
function getLocationUrl() {
  if (typeof window === 'undefined') return MAPS_URL
  const ua = navigator.userAgent
  // iOS — tenta abrir no Apple Maps nativamente, fallback Google Maps
  if (/iPhone|iPad|iPod/.test(ua)) {
    return 'https://maps.apple.com/?q=Espa%C3%A7o+T%C3%B4+%C3%A0+Toa+Bragan%C3%A7a+Paulista'
  }
  return MAPS_URL
}

export default function ConvitePage({ params }: { params: { token: string } }) {
  const { token } = params

  const [status, setStatus] = useState<Status>('loading')
  const [data, setData] = useState<ConviteComConvidados | null>(null)
  const [confirmacoes, setConfirmacoes] = useState<Record<string, boolean>>({})
  const [modalOpen, setModalOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [done, setDone] = useState(false)

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/convite/${token}`)
      if (res.status === 404) { setStatus('not-found'); return }
      if (!res.ok) { setStatus('error'); return }
      const json: ConviteComConvidados = await res.json()
      setData(json)
      const initial: Record<string, boolean> = {}
      for (const c of json.convidados) {
        initial[c.id] = c.status === 'Confirmado'
      }
      setConfirmacoes(initial)
      setStatus('ready')
    } catch {
      setStatus('error')
    }
  }, [token])

  useEffect(() => { load() }, [load])

  // Bloqueia scroll quando modal está aberto
  useEffect(() => {
    document.body.style.overflow = modalOpen ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [modalOpen])

  const handleSubmit = async () => {
    setSaving(true)
    try {
      const res = await fetch('/api/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, confirmacoes }),
      })
      if (!res.ok) { setSaving(false); return }
      setSaving(false)
      setDone(true)
    } catch {
      setSaving(false)
    }
  }

  const toggleConvidado = (id: string) =>
    setConfirmacoes((prev) => ({ ...prev, [id]: !prev[id] }))

  // ── Estados de carregamento / erro ──────────────────────────────
  if (status === 'loading') {
    return (
      <div className={styles.fullpage}>
        <div className={styles.spinner} />
        <p className={styles.hintLight}>Carregando seu convite…</p>
      </div>
    )
  }

  if (status === 'not-found') {
    return (
      <div className={styles.fullpage}>
        <p className={styles.ornament}>✦</p>
        <h1 className={styles.errorTitle}>Convite não encontrado</h1>
        <p className={styles.hintLight}>Verifique o QR Code do seu convite.</p>
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className={styles.fullpage}>
        <p className={styles.ornament}>✦</p>
        <h1 className={styles.errorTitle}>Algo deu errado</h1>
        <p className={styles.hintLight}>Tente novamente em alguns instantes.</p>
        <button className={styles.btnSecondary} onClick={load}>Tentar novamente</button>
      </div>
    )
  }

  if (!data) return null

  return (
    <>
      {/* ── Tela principal: foto + cabeçalho + botões ── */}
      <main className={styles.page}>
        <div className={styles.overlay} />

        <div className={styles.content}>
          {/* Hierarquia: eyebrow → nomes → data → local */}
          <p className={styles.eyebrow}>você está convidado ao casamento de</p>
          <h1 className={styles.names}>
            Keyla <span className={styles.amp}>&amp;</span>&nbsp; Daniel
          </h1>
      <p className={styles.date}>13 · 03 · 2027 às 14h30</p>
          <p className={styles.venue}>Espaço Tô à Toa · Bragança Paulista – SP</p>

          {/* Botões */}
          <div className={styles.buttons}>
            <button
              className={styles.btnPrimary}
              onClick={() => setModalOpen(true)}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/>
              </svg>
              Confirmar presença
            </button>

            <a
              href={getLocationUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.btnOutline}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"/>
                <circle cx="12" cy="9" r="2.5"/>
              </svg>
              Ver localização
            </a>
          </div>
        </div>
      </main>

      {/* ── Modal de confirmação ── */}
      {modalOpen && (
        <div className={styles.modalBackdrop} onClick={() => !saving && setModalOpen(false)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>

            {done ? (
              /* Tela de sucesso dentro do modal */
              <div className={styles.modalSuccess}>
                <p className={styles.successHeart}>♡</p>
                <h2 className={styles.successTitle}>Confirmação recebida!</h2>
                <p className={styles.successHint}>
                  {Object.values(confirmacoes).filter(Boolean).length > 0
                    ? 'Que alegria! Mal podemos esperar para celebrar com vocês.'
                    : 'Sentiremos sua falta. Obrigado por nos avisar!'}
                </p>
                <button className={styles.btnClose} onClick={() => { setModalOpen(false); setDone(false) }}>
                  Fechar
                </button>
              </div>
            ) : (
              <>
                {/* Cabeçalho do modal */}
                <div className={styles.modalHeader}>
                  <div>
                    <p className={styles.modalEyebrow}>confirme sua presença até dia 27/02/2027</p>
                    <p className={styles.modalTitle}>{data.convite.nomeConvite}</p>
                  </div>
                  <button className={styles.btnX} onClick={() => setModalOpen(false)} aria-label="Fechar">✕</button>
                </div>

                <div className={styles.modalDivider} />

                <p className={styles.modalLabel}>Quem vai comparecer?</p>

                {/* Lista */}
                <ul className={styles.list}>
                  {data.convidados.map((c) => (
                    <li key={c.id} className={styles.item}>
                      <label className={styles.label}>
                        <span className={styles.name}>{c.nome}</span>
                        <div className={styles.toggle}>
                          <input
                            type="checkbox"
                            checked={!!confirmacoes[c.id]}
                            onChange={() => toggleConvidado(c.id)}
                            className={styles.checkbox}
                          />
                          <span className={`${styles.pill} ${confirmacoes[c.id] ? styles.pillOn : styles.pillOff}`}>
                            {confirmacoes[c.id] ? 'Confirmado ✓' : 'Confirmar'}
                          </span>
                        </div>
                      </label>
                    </li>
                  ))}
                </ul>

                <div className={styles.modalDivider} />

                {/* Ação */}
                <button
                  onClick={handleSubmit}
                  disabled={saving}
                  className={styles.btnConfirm}
                >
                  {saving ? 'Salvando…' : 'Salvar confirmações'}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  )
}
