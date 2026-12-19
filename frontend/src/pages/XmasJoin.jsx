import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../App'
import { getMe } from '../api'
import { getXmasEventByRoomCode, joinXmasEvent } from '../api'
import XmasGuide from '../components/XmasGuide'

export default function XmasJoin() {
  const navigate = useNavigate()
  const { user, setUser } = useAuth()
  const [roomCode, setRoomCode] = useState('')
  const [nickname, setNickname] = useState(user?.display_name || user?.username || '')
  const [event, setEvent] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [joined, setJoined] = useState(false)

  async function handleLookup(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const ev = await getXmasEventByRoomCode(roomCode)
      setEvent(ev)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function handleJoin(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      if (!user) {
        // Prompt login by navigating to login with return path
        const returnPath = `/xmas/join?room=${encodeURIComponent(roomCode)}`
        navigate(`/login?next=${encodeURIComponent(returnPath)}`)
        return
      }
      await joinXmasEvent(event.id, nickname)
      setJoined(true)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  if (joined) {
    return (
      <div style={styles.screen}>
        <div style={styles.box}>
          <h1 style={styles.title}>you're in!</h1>
          <p style={styles.muted}>
            {event.holiday} {event.year}
          </p>
          <p>nickname: <strong>{nickname}</strong></p>
          <button onClick={() => navigate(`/xmas/events/${event.id}/gifts`)} style={styles.btn}>
            add your gifts
          </button>
        </div>
      </div>
    )
  }

  return (
    <div style={styles.screen}>
      <div style={styles.guide}>
        <XmasGuide />
      </div>
      <div style={styles.box}>
        <h1 style={styles.title}>join the party</h1>
        {error && <p className="error" style={styles.error}>{error}</p>}

        {!event ? (
          <form onSubmit={handleLookup} style={styles.form}>
            <div style={styles.field}>
              <label>room code</label>
              <input
                type="text"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value)}
                placeholder="e.g., SANTA26"
                autoCapitalize="characters"
                autoCorrect="off"
                required
              />
            </div>
            <button type="submit" disabled={loading}>
              {loading ? 'looking up...' : 'find party'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleJoin} style={styles.form}>
            <p style={styles.muted}>
              found <strong>{event.holiday} {event.year}</strong>
            </p>
            <div style={styles.field}>
              <label>your party nickname</label>
              <input
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                required
              />
            </div>
            {!user && (
              <p style={styles.muted}>
                you'll be asked to log in next.
              </p>
            )}
            <button type="submit" disabled={loading}>
              {loading ? 'joining...' : 'join'}
            </button>
            <button
              type="button"
              onClick={() => setEvent(null)}
              style={styles.secondaryBtn}
            >
              back
            </button>
          </form>
        )}
      </div>
    </div>
  )
}

const styles = {
  screen: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '24px',
    background: 'var(--bg)',
    position: 'relative',
  },
  guide: {
    position: 'absolute',
    top: '16px',
    right: '16px',
  },
  box: {
    width: '100%',
    maxWidth: '360px',
    padding: '40px',
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: '6px',
  },
  title: {
    fontSize: '24px',
    marginBottom: '28px',
    color: 'var(--accent)',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  },
  field: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  muted: {
    color: 'var(--text-muted)',
    fontSize: '14px',
  },
  error: {
    marginBottom: '8px',
  },
  btn: {
    marginTop: '12px',
  },
  secondaryBtn: {
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    color: 'var(--text)',
  },
}
