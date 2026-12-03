import { useEffect, useRef, useState } from 'react'
import { getMemorialMessages } from '../api'

const DISPLAY_URL = 'waybad.wicky.tv'
const POLL_INTERVAL = 5000
const SLIDE_DURATION = 10000  // ms per message
const FADE_DURATION = 800     // ms for fade transition

const HIGHLIGHT_WORDS = [
  'Brett', 'Alan', 'Dobie',
  'memory', 'memories', 'family', 'love', 'prayers', 'prayer',
  'legend', 'referee', 'sports', 'thunder', 'celtics', 'rams',
  'blackhawks', 'soccer', 'nokc', 'game', 'mentor', 'dad', 'father',
  'son', 'brother', 'daughter', 'kids', 'children',
  'osu cowboys', 'cowboys', 'go pokes', 'pokes', 'osu', 'bad',
]

function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function buildHighlightPattern(words) {
  const sorted = [...words].sort((a, b) => b.length - a.length)
  const parts = sorted.map(w => {
    const escaped = escapeRegExp(w)
    return escaped.includes(' ') ? escaped : `\\b${escaped}\\b`
  })
  return new RegExp(`(${parts.join('|')})`, 'gi')
}

const HIGHLIGHT_PATTERN = buildHighlightPattern(HIGHLIGHT_WORDS)

function isHighlighted(part) {
  if (!part) return false
  return HIGHLIGHT_WORDS.some(w => w.toLowerCase() === part.toLowerCase())
}

function highlightText(text) {
  if (!text) return text
  const parts = text.split(HIGHLIGHT_PATTERN)
  return parts.map((part, i) => {
    if (!part) return null
    return isHighlighted(part)
      ? <span key={i} style={styles.highlight}>{part}</span>
      : <span key={i}>{part}</span>
  })
}

function shuffle(arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export default function MemorialDisplay() {
  const [allMessages, setAllMessages] = useState([])
  const [queue, setQueue] = useState([])
  const [seenIds, setSeenIds] = useState(new Set())
  const [current, setCurrent] = useState(null)
  const [visible, setVisible] = useState(true)
  const randomPoolRef = useRef([])
  const timerRef = useRef(null)
  const messagesMapRef = useRef({})

  useEffect(() => {
    function poll() {
      getMemorialMessages().then(msgs => {
        const map = {}
        msgs.forEach(m => { map[m.id] = m })
        messagesMapRef.current = map
        setAllMessages(msgs)

        setSeenIds(prev => {
          const newIds = msgs.filter(m => !prev.has(m.id)).map(m => m.id)
          if (newIds.length > 0) {
            setQueue(q => [...newIds, ...q])
          }
          const updated = new Set(prev)
          newIds.forEach(id => updated.add(id))
          return updated
        })
      }).catch(() => {})
    }

    poll()
    const interval = setInterval(poll, POLL_INTERVAL)
    return () => clearInterval(interval)
  }, [])

  function advance() {
    setVisible(false)
    setTimeout(() => {
      setQueue(q => {
        let nextId = null
        let remaining = q

        if (q.length > 0) {
          nextId = q[0]
          remaining = q.slice(1)
        } else {
          if (randomPoolRef.current.length === 0) {
            const ids = Object.keys(messagesMapRef.current).map(Number)
            if (ids.length === 0) return q
            randomPoolRef.current = shuffle(ids)
          }
          nextId = randomPoolRef.current.shift()
        }

        const msg = messagesMapRef.current[nextId]
        if (msg) {
          setCurrent(msg)
          setVisible(true)
        }
        return remaining
      })
    }, FADE_DURATION)
  }

  useEffect(() => {
    if (allMessages.length > 0 && !current) {
      advance()
    }
  }, [allMessages.length])

  useEffect(() => {
    if (!current) return
    clearTimeout(timerRef.current)
    const duration = current.media_type ? SLIDE_DURATION + 4000 : SLIDE_DURATION
    timerRef.current = setTimeout(advance, duration)
    return () => clearTimeout(timerRef.current)
  }, [current])

  return (
    <div style={styles.page}>
      <div style={{ ...styles.slide, opacity: visible ? 1 : 0 }}>
        {current ? (
          <>
            {current.media_type === 'image' && current.media_url && (
              <img src={current.media_url} style={styles.media} alt="" />
            )}
            {current.media_type === 'video' && current.media_url && (
              <video src={current.media_url} style={styles.media} muted playsInline poster="" />
            )}

            {current.to_name && (
              <p style={styles.toLine}>To {highlightText(current.to_name)}</p>
            )}

            <blockquote style={styles.messageText}>
              {highlightText(current.message)}
            </blockquote>

            <p style={styles.fromLine}>— {highlightText(current.from_name)}</p>
          </>
        ) : (
          <div style={styles.waiting}>
            <p style={styles.waitingText}>Share a memory to see it here</p>
          </div>
        )}
      </div>

      <div style={styles.bottomBar}>
        <div style={styles.bottomLeft}>
          <span style={styles.bottomIcon}>✦</span>
          <span style={styles.bottomNames}>Celebrating Brett Alan Dobie</span>
        </div>
        <div style={styles.bottomRight}>
          <span style={styles.sendPrompt}>Share a memory →</span>
          <span style={styles.urlText}>{DISPLAY_URL}</span>
          <img
            src={`https://api.qrserver.com/v1/create-qr-code/?size=256x256&color=e87722&bgcolor=0f0f0f&margin=8&data=https://${DISPLAY_URL}`}
            style={styles.qr}
            alt="QR"
          />
        </div>
      </div>
    </div>
  )
}

const ORANGE = '#e87722'
const CREAM = '#f0e6d8'
const MUTED = '#a89a88'

const styles = {
  page: {
    width: '100vw',
    height: '100vh',
    background: 'radial-gradient(ellipse at center, #1a1512 0%, #0a0909 70%)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    fontFamily: 'Georgia, serif',
    color: CREAM,
    overflow: 'hidden',
    position: 'relative',
  },
  slide: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '40px 80px',
    maxWidth: '900px',
    width: '100%',
    transition: `opacity ${FADE_DURATION}ms ease`,
    textAlign: 'center',
  },
  media: {
    maxHeight: '280px',
    maxWidth: '500px',
    borderRadius: '12px',
    marginBottom: '28px',
    objectFit: 'contain',
    border: '1px solid rgba(232,119,34,0.25)',
  },
  toLine: {
    fontSize: '22px',
    color: MUTED,
    margin: '0 0 12px',
    fontStyle: 'italic',
  },
  messageText: {
    fontSize: '36px',
    lineHeight: '1.5',
    margin: '0 0 24px',
    fontWeight: 'normal',
    color: CREAM,
    maxWidth: '800px',
  },
  fromLine: {
    fontSize: '24px',
    color: MUTED,
    margin: '0',
  },
  highlight: {
    color: ORANGE,
    fontStyle: 'italic',
    textShadow: '0 0 24px rgba(232,119,34,0.35)',
  },
  waiting: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  waitingText: {
    fontSize: '28px',
    color: '#6a5e4f',
    fontStyle: 'italic',
  },
  bottomBar: {
    width: '100%',
    padding: '12px 32px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTop: '1px solid rgba(232,119,34,0.2)',
    background: '#0f0f0f',
    boxSizing: 'border-box',
  },
  bottomLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
  },
  bottomIcon: {
    color: ORANGE,
    fontSize: '20px',
  },
  bottomNames: {
    fontSize: '18px',
    color: MUTED,
  },
  bottomRight: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  sendPrompt: {
    fontSize: '14px',
    color: '#6a5e4f',
  },
  urlText: {
    fontSize: '16px',
    color: CREAM,
    fontFamily: 'monospace',
    letterSpacing: '0.5px',
  },
  qr: {
    width: '64px',
    height: '64px',
    borderRadius: '4px',
  },
}
