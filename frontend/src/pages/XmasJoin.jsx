import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../App'
import { getMe } from '../api'
import { getXmasEventByRoomCode, joinXmasEvent, listXmasParticipants } from '../api'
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
  const [participants, setParticipants] = useState([])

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
      await joinXmasEvent(event.id, nickname)
    } catch (err) {
      if (!err.message?.toLowerCase().includes('already joined')) {
        setError(err.message)
        setLoading(false)
        return
      }
    }
    try {
      const parts = await listXmasParticipants(event.id)
      setParticipants(parts)
      setJoined(true)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  function participantLabel(p) {
    if (p.profile?.display_name) return p.profile.display_name
    if (p.profile?.username) return `@${p.profile.username}`
    return p.nickname || 'guest'
  }

  function participantSub(p) {
    const bits = []
    if (p.profile?.display_name && p.nickname && p.nickname !== p.profile.display_name) {
      bits.push(p.nickname)
    }
    if (p.profile?.title) bits.push(p.profile.title)
    return bits.join(' · ')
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

          {participants.length > 0 && (
            <div style={styles.lobby}>
              <h3 style={styles.lobbyTitle}>lobby</h3>
              <ul style={styles.lobbyList}>
                {participants.map((p) => (
                  <li key={p.id} style={styles.lobbyItem}>
                    <span style={styles.lobbyName}>{participantLabel(p)}</span>
                    {participantSub(p) && <span style={styles.lobbySub}>{participantSub(p)}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {user ? (
            <button onClick={() => navigate(`/xmas/events/${event.id}/gifts`)} style={styles.btn}>
              add your gifts
            </button>
          ) : (
            <p style={styles.muted}>log in to add gifts.</p>
          )}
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
                guests can join the lobby without an account.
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
  lobby: {
    margin: '20px 0',
    padding: '16px',
    background: 'var(--bg)',
    border: '1px solid var(--border)',
    borderRadius: '4px',
  },
  lobbyTitle: {
    fontSize: '14px',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
    marginBottom: '12px',
    color: 'var(--text-muted)',
  },
  lobbyList: {
    listStyle: 'none',
    padding: 0,
    margin: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  lobbyItem: {
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
  },
  lobbyName: {
    fontWeight: 700,
  },
  lobbySub: {
    fontSize: '12px',
    color: 'var(--text-muted)',
  },
}
