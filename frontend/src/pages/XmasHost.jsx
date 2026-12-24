import { useEffect, useMemo, useRef, useState } from 'react'
import { useParams, useSearchParams, useNavigate } from 'react-router-dom'
import {
  drawXmasGift,
  getCurrentXmasEvent,
  getXmasEventByRoomCode,
  listXmasEvents,
  updateXmasEvent,
} from '../api'
import { QRCodeSVG } from 'qrcode.react'
import XmasGuide from '../components/XmasGuide'

const BASE = '/api'
const ASSET = 'https://cdn.wicky.tv/file/wicky-tv/xmas'

async function fetchHostState(eventId) {
  const res = await fetch(`${BASE}/xmas/events/${eventId}/host`, { credentials: 'include' })
  if (!res.ok) throw new Error('Failed to load host state')
  return res.json()
}

async function fetchHostStateByRoom(roomCode) {
  const event = await getXmasEventByRoomCode(roomCode)
  return fetchHostState(event.id)
}

function playTicketSound() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const now = ctx.currentTime
    const notes = [880, 1108.73, 1318.51, 1760]
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'square'
      osc.frequency.value = freq
      osc.connect(gain)
      gain.connect(ctx.destination)
      const t = now + i * 0.08
      osc.start(t)
      gain.gain.setValueAtTime(0, t)
      gain.gain.linearRampToValueAtTime(0.12, t + 0.03)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5)
      osc.stop(t + 0.5)
    })
  } catch {
    // ignore
  }
}

function playDefaultRevealSound() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const now = ctx.currentTime
    const notes = [523.25, 659.25, 783.99, 1046.5]
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = freq
      osc.connect(gain)
      gain.connect(ctx.destination)
      const t = now + i * 0.12
      osc.start(t)
      gain.gain.setValueAtTime(0, t)
      gain.gain.linearRampToValueAtTime(0.15, t + 0.03)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4)
      osc.stop(t + 0.4)
    })
  } catch {
    // ignore
  }
}

function playCustomSound(url) {
  return new Promise((resolve) => {
    const audio = new Audio(url)
    audio.volume = 0.8
    audio.onended = resolve
    audio.onerror = resolve
    audio.play().then(resolve).catch(resolve)
    setTimeout(() => {
      audio.pause()
      resolve()
    }, 3000)
  })
}

export default function XmasHost() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const roomCode = searchParams.get('room')
  const [event, setEvent] = useState(null)
  const [gifts, setGifts] = useState([])
  const [draws, setDraws] = useState([])
  const [participants, setParticipants] = useState([])
  const [reactions, setReactions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [rolling, setRolling] = useState(false)
  const [displayText, setDisplayText] = useState('Ready to roll')
  const [displaySub, setDisplaySub] = useState('')
  const [showImage, setShowImage] = useState(false)
  const [lottery, setLottery] = useState(null)
  const [showTicket, setShowTicket] = useState(false)
  const [events, setEvents] = useState([])
  const [pickerOpen, setPickerOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)

  const tickRef = useRef(null)
  const eventIdRef = useRef(null)
  const ticketTimeoutRef = useRef(null)
  const lastTicketDrawId = useRef(null)

  const latestDraw = draws.length > 0 ? draws[draws.length - 1] : null
  const latestGift = useMemo(
    () => (latestDraw ? gifts.find((g) => g.id === latestDraw.gift_id) : null),
    [draws, gifts]
  )

  function giverSub(gift) {
    const profile = gift.from_participant?.profile
    if (!profile) return null
    const bits = []
    if (profile.display_name && profile.display_name !== gift.from_display_name) {
      bits.push(profile.display_name)
    }
    if (profile.username && profile.display_name !== profile.username) {
      bits.push(`@${profile.username}`)
    }
    if (profile.title) bits.push(profile.title)
    return bits.length > 0 ? bits.join(' · ') : null
  }

  async function load() {
    const eventId = id ? Number(id) : null
    try {
      let targetEventId = eventId
      const [evs] = await Promise.all([listXmasEvents()])
      setEvents(evs)
      if (!targetEventId && !roomCode) {
        const ev = await getCurrentXmasEvent()
        targetEventId = ev.id
      }
      const state = targetEventId
        ? await fetchHostState(targetEventId)
        : await fetchHostStateByRoom(roomCode)
      eventIdRef.current = state.event.id
      setEvent(state.event)
      setGifts(state.gifts)
      setDraws(state.draws)
      setParticipants(state.participants)
      setReactions(state.reactions || [])
      setLottery(state.lottery || null)

      if (state.draws && state.draws.length > 0 && state.gifts) {
        const latestDraw = state.draws[state.draws.length - 1]
        const latestGift = state.gifts.find((g) => g.id === latestDraw.gift_id)
        if (latestGift) {
          setDisplayText(latestGift.is_secret_santa ? 'Secret Santa' : latestGift.to_display_name)
          setDisplaySub('')
        }
      }

      if (state.draws && state.draws.length > 0) {
        const latestDraw = state.draws[state.draws.length - 1]
        if (latestDraw?.lottery_ticket_id && latestDraw.id !== lastTicketDrawId.current) {
          lastTicketDrawId.current = latestDraw.id
          setShowTicket(true)
          playTicketSound()
        } else if (!latestDraw?.lottery_ticket_id) {
          setShowTicket(false)
        }
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
      setRolling(false)
    }
  }

  useEffect(() => {
    load()
    const interval = setInterval(() => {
      if (eventIdRef.current && !rolling) load()
    }, 5000)
    return () => clearInterval(interval)
  }, [id, roomCode])

  useEffect(() => {
    if (!showImage) return
    const original = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = original
    }
  }, [showImage])

  function goToDadMode(text, auto = false) {
    const returnPath = id
      ? `/xmas/display/${id}`
      : `/display?room=${encodeURIComponent(roomCode || '')}`
    navigate(`/xmas/dadmode?text=${encodeURIComponent(text)}&return=${encodeURIComponent(returnPath)}${auto ? '&auto=1' : ''}`)
  }

  async function handleStartParty() {
    if (!eventIdRef.current || !event) return
    try {
      const nextStatus = event.status === 'ready' ? 'running' : 'ready'
      await updateXmasEvent(eventIdRef.current, { status: nextStatus })
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  function statusLabel(status) {
    if (status === 'running') return 'in progress'
    if (status === 'closed') return 'complete'
    return status
  }

  async function handleRoll() {
    if (rolling || !eventIdRef.current) return
    setRolling(true)
    setDisplayText('Rolling...')
    setDisplaySub('')
    setShowTicket(false)

    let drawnGift = null
    try {
      drawnGift = await drawXmasGift(eventIdRef.current)
    } catch (err) {
      setError(err.message)
      clearInterval(tickRef.current)
      setRolling(false)
      return
    }

    const dadText = drawnGift.is_secret_santa ? 'SANTA' : (drawnGift.to_display_name || 'DOBIE')
    goToDadMode(dadText, true)
  }

  if (loading) {
    return (
      <div style={styles.screen}>
        <div style={styles.center}>loading...</div>
      </div>
    )
  }

  if (error) {
    return (
      <div style={styles.screen}>
        <div style={styles.center}>
          {error}
        </div>
      </div>
    )
  }

  if (!event) {
    return (
      <div style={styles.screen}>
        <div style={styles.center}>no event found.</div>
      </div>
    )
  }

  const remaining = gifts.filter((g) => !g.is_opened).length

  return (
    <>
      <div style={styles.screen}>
        <aside style={styles.sidebar}>
          <h2 style={styles.sidebarTitle}>in the lobby</h2>
          <div style={styles.sidebarList}>
            {participants.map((p) => (
              <div key={p.id} style={styles.sidebarCard}>
                <div style={styles.sidebarName}>{p.profile?.display_name || p.nickname}</div>
                {p.status_message && <div style={styles.sidebarStatus}>{p.status_message}</div>}
                {p.profile?.title && <div style={styles.sidebarTitleSub}>{p.profile.title}</div>}
              </div>
            ))}
          </div>
          {event.room_code && (
            <div style={styles.qrWrap}>
              <div style={styles.qrLabel}>join at proggy.wicky.tv</div>
              <div style={styles.qrCode}>
                <QRCodeSVG
                  value={`https://proggy.wicky.tv/?room=${encodeURIComponent(event.room_code)}`}
                  size={140}
                  bgColor="#ffffff"
                  fgColor="#000000"
                />
              </div>
              <div style={styles.qrRoom}>room: {event.room_code}</div>
            </div>
          )}
        </aside>
        <div style={styles.content}>
          <div className="xmas-ornaments-cluster" style={styles.ornamentsLeft} aria-hidden="true">
            <img src={`${ASSET}/Gold.png`} alt="" style={styles.ornament} />
            <img src={`${ASSET}/Red2.png`} alt="" style={styles.ornament} />
            <img src={`${ASSET}/Blue.png`} alt="" style={styles.ornament} />
            <img src={`${ASSET}/Greendeer.png`} alt="" style={styles.ornament} />
          </div>
          <div className="xmas-ornaments-cluster" style={styles.ornamentsRight} aria-hidden="true">
            <img src={`${ASSET}/Gold.png`} alt="" style={styles.ornament} />
            <img src={`${ASSET}/Red2.png`} alt="" style={styles.ornament} />
            <img src={`${ASSET}/Blue.png`} alt="" style={styles.ornament} />
            <img src={`${ASSET}/Greendeer.png`} alt="" style={styles.ornament} />
          </div>
          <header style={styles.header}>
        <h1 style={styles.title}>
          {event.holiday} {event.year}
        </h1>
        <div style={styles.headerActions}>
          {events.length > 0 && (
            <button style={styles.headerBtn} onClick={() => setPickerOpen((o) => !o)}>
              {pickerOpen ? 'close' : 'change event'}
            </button>
          )}
          <div style={styles.meta}>
            <span style={styles.statusPill}>{statusLabel(event.status)}</span>
            {event.room_code && <span>room: {event.room_code}</span>}
            <span>remaining: {remaining}</span>
            <span>opened: {draws.length}</span>
            {lottery && lottery.total > 0 && (
              <span>🎫 {lottery.awarded}/{lottery.total}</span>
            )}
          </div>
          <div style={styles.rightGroup}>
            <button style={styles.headerBtn} onClick={() => setHistoryOpen((o) => !o)}>
              {historyOpen ? 'hide so far' : 'so far'}
            </button>
            <XmasGuide />
          </div>
        </div>
      </header>

      {pickerOpen && (
        <div style={styles.pickerBar}>
          <label style={styles.pickerLabel}>show event:</label>
          <select
            style={styles.pickerSelect}
            value={event.id}
            onChange={(e) => {
              const eventId = e.target.value
              setPickerOpen(false)
              navigate(`/xmas/display/${eventId}`)
            }}
          >
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.holiday} {ev.year} ({ev.status})
              </option>
            ))}
          </select>
        </div>
      )}

      <main style={styles.main}>
        <div style={styles.stage}>
          {showTicket && (
            <div style={styles.ticketBanner}>
              <div style={styles.ticketEmoji}>🎫</div>
              <div style={styles.ticketText}>LOTTERY WINNER!</div>
              <div style={styles.ticketSub}>{displayText}</div>
            </div>
          )}
          {!showTicket && (
            <>
              <div style={styles.displayLabel}>Recipient</div>
              <div style={styles.displayText}>{displayText}</div>
            </>
          )}
        </div>

        {latestGift && !rolling && event.status !== 'draft' && (
          <div style={styles.revealCard}>
            <div style={styles.revealField}>
              <span style={styles.revealLabel}>to</span>
              <span style={styles.revealValue}>{latestGift.is_secret_santa ? 'Secret Santa' : latestGift.recipient_name}</span>
            </div>
            <div style={styles.revealField}>
              <span style={styles.revealLabel}>from</span>
              <div style={styles.giverLine}>
                <span style={styles.revealValue}>{latestGift.is_secret_santa ? 'Secret Santa' : latestGift.from_display_name}</span>
                {!latestGift.is_secret_santa && giverSub(latestGift) && (
                  <span style={styles.revealSub}>{giverSub(latestGift)}</span>
                )}
              </div>
            </div>
            {latestGift.description && (
              <div style={styles.revealField}>
                <span style={styles.revealLabel}>Description:</span>
                <span style={styles.revealDescription}>{latestGift.description}</span>
              </div>
            )}
            {latestGift.image_url && (
              <button
                type="button"
                style={styles.imageBtn(true)}
                onClick={() => setShowImage(true)}
              >
                show image
              </button>
            )}
          </div>
        )}

        {showImage && latestGift?.image_url && (
          <div
            style={styles.imageOverlay}
            onClick={() => setShowImage(false)}
          >
            <button
              type="button"
              style={styles.imageCloseBtn}
              onClick={(e) => {
                e.stopPropagation()
                setShowImage(false)
              }}
            >
              ×
            </button>
            <img
              src={latestGift.image_url}
              alt="gift"
              style={styles.imageModal}
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        )}

        {!rolling && (event.status === 'draft' || event.status === 'open' || event.status === 'ready') && (
          <button style={styles.startBtn} onClick={handleStartParty}>
            {event.status === 'ready' ? 'START PARTY' : 'LOCK IN GIFTS'}
          </button>
        )}

        {!rolling && event.status === 'running' && (
          <button
            style={{
              ...styles.rollBtn,
              opacity: remaining === 0 ? 0.5 : 1,
              cursor: remaining === 0 ? 'not-allowed' : 'pointer',
            }}
            onClick={handleRoll}
            disabled={remaining === 0}
          >
            {remaining === 0 ? 'ALL GIFTS OPENED' : 'ROLL NEXT GIFT'}
          </button>
        )}

        {!rolling && event.status === 'closed' && (
          <div style={styles.closedMsg}>EVENT CLOSED</div>
        )}

      </main>

      {historyOpen && (
        <div style={styles.historyPanel}>
          <h3 style={styles.historyTitle}>draws so far</h3>
          <ol style={styles.drawList}>
            {draws.map((d) => {
              const gift = gifts.find((g) => g.id === d.gift_id)
              return (
                <li key={d.id} style={styles.drawItem}>
                  <strong>#{d.round_number}</strong>{' '}
                  {gift?.is_secret_santa ? 'Secret Santa' : (gift?.to_display_name || '?')}
                  {gift && !gift.is_secret_santa && gift.description && <span> — {gift.description}</span>}
                </li>
              )
            })}
          </ol>
        </div>
      )}
      </div>
    </div>
    </>
  )
}

const styles = {
  screen: {
    minHeight: '100vh',
    background: '#080a08',
    color: '#fff',
    display: 'flex',
    flexDirection: 'row',
    fontFamily: 'system-ui, sans-serif',
    position: 'relative',
  },
  ornamentsLeft: {
    position: 'absolute',
    left: '16px',
    top: '80px',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '10px',
    pointerEvents: 'none',
    opacity: 0.8,
    zIndex: 5,
  },
  ornamentsRight: {
    position: 'absolute',
    right: '16px',
    top: '80px',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '10px',
    pointerEvents: 'none',
    opacity: 0.8,
    zIndex: 5,
  },
  ornament: {
    width: '130px',
    height: 'auto',
    objectFit: 'contain',
    filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.5))',
  },
  sidebar: {
    width: '260px',
    minWidth: '260px',
    background: 'rgba(0,0,0,0.35)',
    borderRight: '1px solid rgba(255,255,255,0.08)',
    padding: '24px',
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
    overflowY: 'auto',
  },
  sidebarTitle: {
    margin: 0,
    fontSize: '18px',
    color: '#d46b1e',
    textTransform: 'uppercase',
    letterSpacing: '1px',
  },
  sidebarList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  sidebarCard: {
    background: 'rgba(255,255,255,0.05)',
    border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: '8px',
    padding: '12px',
  },
  sidebarName: {
    fontWeight: 700,
    fontSize: '15px',
    color: '#fff',
    marginBottom: '4px',
  },
  sidebarStatus: {
    fontSize: '16px',
    color: '#baffc9',
    lineHeight: 1.3,
    wordBreak: 'break-word',
  },
  sidebarTitleSub: {
    fontSize: '12px',
    color: 'rgba(255,255,255,0.5)',
    marginTop: '4px',
  },
  content: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    position: 'relative',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '24px 40px',
    borderBottom: '1px solid rgba(255,255,255,0.1)',
  },
  title: {
    margin: 0,
    fontSize: '28px',
    color: '#d46b1e',
    textShadow: '0 0 20px rgba(212, 107, 30, 0.4)',
  },
  meta: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    fontSize: '14px',
    color: 'rgba(255,255,255,0.6)',
    textTransform: 'uppercase',
    letterSpacing: '1px',
  },
  statusPill: {
    padding: '4px 10px',
    borderRadius: '12px',
    background: 'rgba(212, 107, 30, 0.15)',
    color: '#d46b1e',
    fontWeight: 700,
  },
  qrWrap: {
    marginTop: '24px',
    padding: '16px',
    background: 'rgba(255,255,255,0.05)',
    borderRadius: '10px',
    border: '1px solid rgba(255,255,255,0.1)',
    textAlign: 'center',
  },
  qrLabel: {
    fontSize: '12px',
    textTransform: 'uppercase',
    letterSpacing: '1px',
    color: '#d46b1e',
    marginBottom: '10px',
  },
  qrCode: {
    display: 'inline-flex',
    padding: '8px',
    background: '#fff',
    borderRadius: '8px',
  },
  qrRoom: {
    marginTop: '8px',
    fontSize: '14px',
    color: 'rgba(255,255,255,0.7)',
    letterSpacing: '1px',
  },
  headerActions: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
  },
  headerBtn: {
    fontSize: '12px',
    padding: '8px 14px',
    borderRadius: '4px',
    border: '1px solid rgba(212, 107, 30, 0.6)',
    background: 'rgba(212, 107, 30, 0.1)',
    color: '#d46b1e',
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: '1px',
    cursor: 'pointer',
  },
  pickerBar: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '12px',
    padding: '12px 24px',
    background: 'rgba(212, 107, 30, 0.08)',
    borderBottom: '1px solid rgba(212, 107, 30, 0.2)',
  },
  pickerLabel: {
    fontSize: '14px',
    color: 'rgba(255,255,255,0.7)',
    textTransform: 'uppercase',
    letterSpacing: '1px',
  },
  pickerSelect: {
    fontSize: '16px',
    padding: '8px 12px',
    borderRadius: '6px',
    border: '1px solid rgba(212, 107, 30, 0.4)',
    background: '#080a08',
    color: '#fff',
    minWidth: '240px',
  },
  main: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'flex-start',
    padding: '24px 40px 0',
    textAlign: 'center',
  },
  stage: {
    marginBottom: '8px',
  },
  displayText: {
    fontSize: 'clamp(48px, 10vw, 120px)',
    fontWeight: 800,
    lineHeight: 1.1,
    textShadow: '0 0 40px rgba(212, 107, 30, 0.35)',
    minHeight: '1.2em',
    color: '#fff8e7',
  },
  displayLabel: {
    fontSize: 'clamp(16px, 2.5vw, 24px)',
    textTransform: 'uppercase',
    letterSpacing: '4px',
    color: 'rgba(212, 107, 30, 0.85)',
    marginBottom: '12px',
  },

  revealCard: {
    background: 'rgba(255,255,255,0.07)',
    border: '1px solid rgba(255,255,255,0.12)',
    borderRadius: '12px',
    padding: '24px 28px',
    marginTop: '8px',
    marginBottom: '12px',
    maxWidth: '760px',
    width: '100%',
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
    alignSelf: 'center',
    textAlign: 'left',
    alignItems: 'flex-start',
  },
  revealField: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
  },
  revealLabel: {
    fontSize: '12px',
    textTransform: 'uppercase',
    letterSpacing: '1px',
    color: '#d46b1e',
  },
  revealValue: {
    fontSize: 'clamp(16px, 2.5vw, 24px)',
    color: '#fff',
  },
  revealSub: {
    fontSize: 'clamp(14px, 2vw, 18px)',
    color: 'rgba(255,255,255,0.6)',
  },
  revealDescription: {
    fontSize: 'clamp(18px, 3vw, 30px)',
    color: '#fff',
    lineHeight: 1.35,
  },
  giverLine: {
    display: 'flex',
    alignItems: 'baseline',
    gap: '10px',
    flexWrap: 'wrap',
  },
  imageBtn: (hasImage) => ({
    alignSelf: 'flex-start',
    background: hasImage ? 'rgba(212, 107, 30, 0.12)' : 'rgba(255,255,255,0.05)',
    color: hasImage ? '#d46b1e' : 'rgba(255,255,255,0.3)',
    border: '1px solid rgba(255,255,255,0.12)',
    padding: '6px 12px',
    borderRadius: '6px',
    fontSize: '13px',
    cursor: hasImage ? 'pointer' : 'not-allowed',
  }),
  imageOverlay: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(0,0,0,0.92)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 100,
    padding: '24px',
  },
  imageModal: {
    maxWidth: '90vw',
    maxHeight: '90vh',
    objectFit: 'contain',
    borderRadius: '12px',
    boxShadow: '0 0 60px rgba(0,0,0,0.8)',
  },
  imageCloseBtn: {
    position: 'absolute',
    top: '20px',
    right: '28px',
    background: 'transparent',
    border: 'none',
    color: '#fff',
    fontSize: '48px',
    lineHeight: 1,
    cursor: 'pointer',
    zIndex: 101,
  },
  ticketBanner: {
    background: 'linear-gradient(135deg, #ffd700 0%, #ffaa00 100%)',
    color: '#1a0f00',
    padding: 'clamp(24px, 5vw, 48px) clamp(32px, 8vw, 80px)',
    borderRadius: '16px',
    textAlign: 'center',
    boxShadow: '0 0 60px rgba(255, 215, 0, 0.5)',
  },
  ticketEmoji: {
    fontSize: 'clamp(48px, 10vw, 96px)',
    lineHeight: 1,
    marginBottom: '12px',
  },
  ticketText: {
    fontSize: 'clamp(24px, 5vw, 48px)',
    fontWeight: 800,
    letterSpacing: '2px',
  },
  ticketSub: {
    marginTop: '12px',
    fontSize: 'clamp(18px, 3vw, 32px)',
    fontWeight: 600,
  },
  rollBtn: {
    fontSize: 'clamp(24px, 4vw, 48px)',
    padding: 'clamp(18px, 3vw, 32px) clamp(48px, 8vw, 120px)',
    borderRadius: '12px',
    border: 'none',
    background: '#e63946',
    color: '#fff',
    fontWeight: 800,
    textTransform: 'uppercase',
    letterSpacing: '2px',
    boxShadow: '0 0 32px rgba(230, 57, 70, 0.4)',
    cursor: 'pointer',
    marginTop: 'auto',
    marginBottom: '32px',
  },
  startBtn: {
    fontSize: 'clamp(28px, 5vw, 56px)',
    padding: 'clamp(20px, 4vw, 40px) clamp(56px, 10vw, 140px)',
    borderRadius: '12px',
    border: 'none',
    background: '#2a9d8f',
    color: '#fff',
    fontWeight: 800,
    textTransform: 'uppercase',
    letterSpacing: '2px',
    boxShadow: '0 0 32px rgba(42, 157, 143, 0.4)',
    cursor: 'pointer',
    marginTop: 'auto',
    marginBottom: '32px',
  },
  closedMsg: {
    fontSize: 'clamp(24px, 4vw, 48px)',
    color: 'rgba(255,255,255,0.5)',
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: '2px',
    marginTop: 'auto',
    marginBottom: '32px',
  },
  rightGroup: {
    marginLeft: 'auto',
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  historyPanel: {
    position: 'absolute',
    top: '220px',
    right: '40px',
    width: '320px',
    maxHeight: '60vh',
    overflowY: 'auto',
    background: 'rgba(8,10,8,0.96)',
    border: '1px solid rgba(255,255,255,0.12)',
    borderRadius: '10px',
    padding: '16px 20px',
    zIndex: 10,
  },
  historyTitle: {
    margin: '0 0 12px 0',
    fontSize: '12px',
    textTransform: 'uppercase',
    letterSpacing: '1px',
    color: 'rgba(255,255,255,0.5)',
  },
  drawList: {
    margin: 0,
    padding: 0,
    listStyle: 'none',
    display: 'flex',
    flexWrap: 'wrap',
    gap: '8px',
  },
  drawItem: {
    background: 'rgba(255,255,255,0.06)',
    padding: '6px 12px',
    borderRadius: '4px',
  },

  sidebarHighlight: {
    animation: 'glow 1.5s ease-in-out infinite alternate',
  },
  center: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100vh',
    fontSize: '20px',
  },
  scanlines: {
    position: 'fixed',
    inset: 0,
    pointerEvents: 'none',
    background:
      'repeating-linear-gradient(0deg, rgba(0,0,0,0.18) 0px, rgba(0,0,0,0.18) 1px, transparent 1px, transparent 3px)',
    mixBlendMode: 'multiply',
    zIndex: 9999,
  },
}
