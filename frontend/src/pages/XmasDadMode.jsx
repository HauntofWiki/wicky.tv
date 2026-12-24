import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { getDadChar } from '../xmasDadFont'

const COLS = 80
const ROWS = 25
const LETTER_H = 8
const LETTER_W = 8
const ANIMATION_FRAMES = 18
const FRAME_MS = 80
const HOLD_FRAMES = 24

function playDadBeep() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const now = ctx.currentTime
    const freqs = [220, 261.63, 329.63, 392.0]
    freqs.forEach((freq, i) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'square'
      osc.frequency.value = freq
      osc.connect(gain)
      gain.connect(ctx.destination)
      const t = now + i * 0.06
      osc.start(t)
      gain.gain.setValueAtTime(0, t)
      gain.gain.linearRampToValueAtTime(0.08, t + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12)
      osc.stop(t + 0.12)
    })
  } catch {
    // ignore
  }
}

function buildGrid() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(' '))
}

function drawLetter(grid, letter, row, col) {
  const art = getDadChar(letter)
  for (let r = 0; r < LETTER_H; r++) {
    for (let c = 0; c < LETTER_W; c++) {
      const gr = row + r
      const gc = col + c
      if (gr >= 0 && gr < ROWS && gc >= 0 && gc < COLS) {
        const ch = art[r]?.[c]
        if (ch && ch !== ' ') {
          grid[gr][gc] = ch
        }
      }
    }
  }
}

function stripLeadingEmoji(str) {
  return str
    .replace(
      /^(\u00a9|\u00ae|[\u2000-\u3300]|\ud83c[\ud000-\udfff]|\ud83d[\ud000-\udfff]|\ud83e[\ud000-\udfff]|\ufe0f)+/,
      ''
    )
    .trimStart()
}

function generateFrames(text) {
  const maxChars = Math.floor(COLS / LETTER_W) // 10
  const normalized = stripLeadingEmoji(String(text)).trimStart()
  const cleaned = normalized.replace(/[^A-Z0-9\-! ]/gi, ' ').slice(0, maxChars)
  const chars = cleaned.length ? cleaned : ' '

  const len = chars.length
  const spacing = len > 1 ? Math.max(0, Math.floor((COLS - len * LETTER_W) / (len - 1))) : 0
  const totalLetterWidth = len * LETTER_W + (len - 1) * spacing
  const startCol = Math.floor((COLS - totalLetterWidth) / 2)
  const endRow = Math.floor((ROWS - LETTER_H) / 2)

  const targets = chars.split('').map((_, i) => ({
    r: endRow,
    c: startCol + i * (LETTER_W + spacing),
  }))

  const origins = [
    { r: -LETTER_H, c: 0 },
    { r: -LETTER_H, c: COLS - LETTER_W },
    { r: ROWS, c: 0 },
    { r: ROWS, c: COLS - LETTER_W },
    { r: Math.floor(ROWS / 2), c: -LETTER_W },
    { r: Math.floor(ROWS / 2), c: COLS },
    { r: 0, c: Math.floor(COLS / 2) - LETTER_W },
    { r: ROWS - LETTER_H, c: Math.floor(COLS / 2) },
  ]

  const frames = []
  for (let f = 0; f < ANIMATION_FRAMES; f++) {
    const t = f / (ANIMATION_FRAMES - 1)
    const grid = buildGrid()
    chars.split('').forEach((ch, i) => {
      const origin = origins[i % origins.length]
      const target = targets[i]
      const r = Math.round(origin.r + (target.r - origin.r) * t)
      const c = Math.round(origin.c + (target.c - origin.c) * t)
      drawLetter(grid, ch, r, c)
    })
    frames.push(grid)
  }

  const final = buildGrid()
  chars.split('').forEach((ch, i) => drawLetter(final, ch, targets[i].r, targets[i].c))
  for (let i = 0; i < HOLD_FRAMES; i++) frames.push(final)

  return frames
}

const COLORS = [
  '#66ff66',
  '#66ff99',
  '#66ffcc',
  '#66ccff',
  '#6699ff',
  '#9966ff',
  '#ff66cc',
  '#ff6699',
  '#ff9966',
  '#ffcc66',
]

export default function XmasDadMode() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const text = searchParams.get('text') || 'DAD MODE'
  const returnTo = searchParams.get('return') || '/xmas/admin'
  const auto = searchParams.get('auto') === '1'

  const frames = useMemo(() => generateFrames(text), [text])
  const [started, setStarted] = useState(false)
  const [frameIndex, setFrameIndex] = useState(0)
  const [colorIndex, setColorIndex] = useState(0)
  const frameRef = useRef(0)
  const wrapperRef = useRef(null)
  const preRef = useRef(null)
  const [scale, setScale] = useState(1)

  useEffect(() => {
    if (!auto) return
    const id = setTimeout(() => setStarted(true), 0)
    return () => clearTimeout(id)
  }, [auto])

  useEffect(() => {
    function fit() {
      const wrapper = wrapperRef.current
      const pre = preRef.current
      if (!wrapper || !pre) return
      const available = wrapper.clientWidth - 32
      const needed = pre.scrollWidth
      if (needed > 0) {
        setScale(Math.min(1, available / needed))
      }
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [started])

  useEffect(() => {
    if (!started) return
    playDadBeep()
    frameRef.current = 0
    setFrameIndex(0)
    const id = setInterval(() => {
      frameRef.current += 1
      if (frameRef.current >= frames.length) {
        frameRef.current = frames.length - 1
      }
      setFrameIndex(frameRef.current)
    }, FRAME_MS)
    return () => clearInterval(id)
  }, [started, frames])

  useEffect(() => {
    if (!started) return
    const id = setInterval(() => {
      setColorIndex((i) => (i + 1) % COLORS.length)
    }, 120)
    return () => clearInterval(id)
  }, [started])

  useEffect(() => {
    if (!auto || !started) return
    const totalMs = (ANIMATION_FRAMES + HOLD_FRAMES) * FRAME_MS
    const id = setTimeout(() => navigate(returnTo), totalMs + 800)
    return () => clearTimeout(id)
  }, [auto, started, navigate, returnTo])

  useEffect(() => {
    function onKey(e) {
      if (!started) {
        e.preventDefault()
        setStarted(true)
        return
      }
      if (e.code === 'Escape' || e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault()
        navigate(returnTo)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navigate, returnTo, started])

  const grid = frames[frameIndex]
  const color = COLORS[colorIndex]

  return (
    <div style={styles.screen} onClick={() => setStarted(true)}>
      <div style={styles.crt} ref={wrapperRef}>
        {!started ? (
          <div style={styles.splash}>
            <div style={styles.splashTitle}>DAD MODE</div>
            <div style={styles.splashSub}>tap to start</div>
          </div>
        ) : (
          <pre
            ref={preRef}
            style={{
              ...styles.terminal,
              color,
              transform: `scale(${scale})`,
              transformOrigin: 'top center',
            }}
          >
            {grid.map((row, i) => (
              <div key={i}>{row.join('')}</div>
            ))}
          </pre>
        )}
      </div>
      {started && <div style={styles.help}>tap to exit</div>}
    </div>
  )
}

const styles = {
  screen: {
    position: 'fixed',
    inset: 0,
    background: '#050505',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    userSelect: 'none',
  },
  crt: {
    position: 'relative',
    width: '100%',
    maxWidth: 'min(100vw, 1200px)',
    height: 'auto',
    padding: '24px',
    borderRadius: '12px',
    boxShadow: 'inset 0 0 80px rgba(0,0,0,0.9), 0 0 40px rgba(102,255,102,0.2)',
    background: 'radial-gradient(ellipse at center, #0b1a0b 0%, #000 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  terminal: {
    margin: 0,
    fontFamily: "'Courier New', 'Courier Prime', Courier, monospace",
    fontSize: '16px',
    lineHeight: '1.12',
    letterSpacing: '0.5px',
    textShadow: '0 0 6px currentColor, 0 0 12px currentColor',
    whiteSpace: 'pre',
  },
  splash: {
    textAlign: 'center',
    color: '#66ff66',
    fontFamily: "'Courier New', 'Courier Prime', Courier, monospace",
    textShadow: '0 0 12px #66ff66, 0 0 24px #66ff66',
  },
  splashTitle: {
    fontSize: 'clamp(32px, 10vw, 80px)',
    fontWeight: 700,
    letterSpacing: '4px',
  },
  splashSub: {
    fontSize: 'clamp(14px, 4vw, 24px)',
    marginTop: '16px',
    textTransform: 'uppercase',
    letterSpacing: '2px',
    opacity: 0.7,
  },
  help: {
    position: 'absolute',
    bottom: '24px',
    left: '50%',
    transform: 'translateX(-50%)',
    color: 'rgba(255,255,255,0.5)',
    fontFamily: "'Courier New', 'Courier Prime', Courier, monospace",
    fontSize: '14px',
    textTransform: 'uppercase',
    letterSpacing: '2px',
  },
}
