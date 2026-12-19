import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { getDadChar } from '../xmasDadFont'

const COLS = 80
const ROWS = 25
const LETTER_H = 8
const LETTER_W = 8
const ANIMATION_FRAMES = 18
const FRAME_MS = 80
const HOLD_FRAMES = 18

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

function generateFrames(text) {
  const chars = String(text)
    .toUpperCase()
    .replace(/[^A-Z0-9\-! ]/g, ' ')
    .padEnd(8, ' ')
    .slice(0, 8)

  const totalLetterWidth = chars.length * LETTER_W + (chars.length - 1) * 2
  const startCol = Math.floor((COLS - totalLetterWidth) / 2)
  const endRow = Math.floor((ROWS - LETTER_H) / 2)

  const targets = chars.split('').map((_, i) => ({
    r: endRow,
    c: startCol + i * (LETTER_W + 2),
  }))

  // 8 fly-in origins, one per slot, matching the chaotic spirit of XMASRND.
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

  // Hold frames for the final color cycle.
  const final = buildGrid()
  chars.split('').forEach((ch, i) => drawLetter(final, ch, targets[i].r, targets[i].c))
  for (let i = 0; i < HOLD_FRAMES; i++) frames.push(final)

  return frames
}

const COLORS = [
  '#33ff00',
  '#00ff66',
  '#00ffcc',
  '#00ccff',
  '#0066ff',
  '#3300ff',
  '#cc00ff',
  '#ff0066',
  '#ff3300',
  '#ffcc00',
]

export default function XmasDadMode() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const text = searchParams.get('text') || 'DAD MODE'
  const returnTo = searchParams.get('return') || '/xmas/admin'

  const frames = useMemo(() => generateFrames(text), [text])
  const [frameIndex, setFrameIndex] = useState(0)
  const [colorIndex, setColorIndex] = useState(0)
  const [showHelp, setShowHelp] = useState(true)
  const frameRef = useRef(0)

  useEffect(() => {
    const hideHelp = setTimeout(() => setShowHelp(false), 2000)
    return () => clearTimeout(hideHelp)
  }, [])

  useEffect(() => {
    playDadBeep()
    const id = setInterval(() => {
      frameRef.current += 1
      if (frameRef.current >= frames.length) {
        frameRef.current = frames.length - 1
      }
      setFrameIndex(frameRef.current)
    }, FRAME_MS)
    return () => clearInterval(id)
  }, [frames])

  useEffect(() => {
    const id = setInterval(() => {
      setColorIndex((i) => (i + 1) % COLORS.length)
    }, 120)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    function onKey(e) {
      if (e.code === 'Escape' || e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault()
        navigate(returnTo)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navigate, returnTo])

  const grid = frames[frameIndex]
  const color = COLORS[colorIndex]

  return (
    <div style={styles.screen}>
      <div style={styles.crt}>
        <pre style={{ ...styles.terminal, color }}>
          {grid.map((row, i) => (
            <div key={i}>{row.join('')}</div>
          ))}
        </pre>
      </div>
      {showHelp && (
        <div style={styles.help}>Press any key to exit Dad mode</div>
      )}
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
  },
  crt: {
    position: 'relative',
    padding: '2vw',
    borderRadius: '20px',
    boxShadow: 'inset 0 0 80px rgba(0,0,0,0.9), 0 0 40px rgba(51,255,0,0.15)',
    background: 'radial-gradient(ellipse at center, #0b1a0b 0%, #000 100%)',
  },
  terminal: {
    margin: 0,
    fontFamily: "'Courier New', Courier, monospace",
    fontSize: 'clamp(10px, 1.4vw, 18px)',
    lineHeight: '1.15',
    letterSpacing: '1px',
    textShadow: '0 0 8px currentColor, 0 0 16px currentColor',
    whiteSpace: 'pre',
  },
  help: {
    position: 'absolute',
    bottom: '24px',
    left: '50%',
    transform: 'translateX(-50%)',
    color: 'rgba(255,255,255,0.5)',
    fontFamily: "'Courier New', Courier, monospace",
    fontSize: '14px',
    textTransform: 'uppercase',
    letterSpacing: '2px',
  },
}
