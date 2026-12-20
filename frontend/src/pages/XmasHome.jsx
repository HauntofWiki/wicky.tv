import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../App'
import NavHeader from '../components/NavHeader'
import XmasGuide from '../components/XmasGuide'
import { getXmasEventByRoomCode, joinXmasEvent, listXmasEvents, login } from '../api'

export default function XmasHome() {
  const navigate = useNavigate()
  const { user, setUser } = useAuth()
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [roomCode, setRoomCode] = useState('')
  const [joining, setJoining] = useState(false)
  const [loginForm, setLoginForm] = useState({ username: '', password: '' })
  const [loggingIn, setLoggingIn] = useState(false)

  async function load() {
    setLoading(true)
    try {
      const evs = await listXmasEvents()
      setEvents(evs)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [user])

  async function handleJoin(e) {
    e.preventDefault()
    setError('')
    setJoining(true)
    try {
      const ev = await getXmasEventByRoomCode(roomCode)
      await joinXmasEvent(ev.id, '')
      navigate(`/xmas/events/${ev.id}/gifts`)
    } catch (err) {
      setError(err.message)
    } finally {
      setJoining(false)
    }
  }

  async function handleLogin(e) {
    e.preventDefault()
    setError('')
    setLoggingIn(true)
    try {
      const me = await login(loginForm.username, loginForm.password)
      setUser(me)
    } catch (err) {
      setError(err.message || 'login failed')
    } finally {
      setLoggingIn(false)
    }
  }

  function statusLabel(status) {
    if (status === 'running') return 'in progress'
    if (status === 'closed') return 'complete'
    return status
  }

  function eventAction(ev) {
    if (ev.status === 'open') {
      return { label: 'add / edit gifts', disabled: false }
    }
    if (ev.status === 'running') {
      return { label: 'view your gifts', disabled: false }
    }
    if (ev.status === 'closed') {
      return { label: 'view history', disabled: false }
    }
    return { label: 'not open yet', disabled: true }
  }

  return (
    <div style={styles.page}>
      <NavHeader />
      <div style={styles.body}>
        <div style={styles.headerRow}>
          <h1 style={styles.title}>xmas proggy</h1>
          <XmasGuide />
        </div>

        {error && <p style={styles.error}>{error}</p>}

        {!user && (
          <section style={styles.section}>
            <h2 style={styles.sectionTitle}>log in</h2>
            <form onSubmit={handleLogin} style={styles.form}>
              <div style={styles.row}>
                <div style={styles.field}>
                  <label>username</label>
                  <input
                    type="text"
                    value={loginForm.username}
                    onChange={(e) => setLoginForm((f) => ({ ...f, username: e.target.value }))}
                    required
                  />
                </div>
                <div style={styles.field}>
                  <label>pin</label>
                  <input
                    type="password"
                    value={loginForm.password}
                    onChange={(e) => setLoginForm((f) => ({ ...f, password: e.target.value }))}
                    required
                  />
                </div>
              </div>
              <button type="submit" disabled={loggingIn}>
                {loggingIn ? '...' : 'log in'}
              </button>
            </form>
            <p style={styles.muted}>
              or{' '}
              <span style={styles.link} onClick={() => navigate('/xmas/join')}>
                join as a guest
              </span>
            </p>
          </section>
        )}

        {user && (
          <section style={styles.section}>
            <h2 style={styles.sectionTitle}>join an event</h2>
            <form onSubmit={handleJoin} style={styles.row}>
              <input
                type="text"
                placeholder="room code"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                style={styles.input}
              />
              <button type="submit" disabled={!roomCode || joining} style={styles.btn}>
                {joining ? '...' : 'join'}
              </button>
            </form>
          </section>
        )}

        {loading ? (
          <p style={styles.muted}>loading...</p>
        ) : (
          <>
            {events.length > 0 && (
              <section style={styles.section}>
                <h2 style={styles.sectionTitle}>events</h2>
                <div style={styles.list}>
                  {events.map((ev) => {
                    const action = eventAction(ev)
                    return (
                      <div key={ev.id} style={styles.card}>
                        <div>
                          <strong>
                            {ev.holiday} {ev.year}
                          </strong>
                          <span style={styles.badge}>{statusLabel(ev.status)}</span>
                        </div>
                        <button
                          onClick={() => navigate(`/xmas/events/${ev.id}/gifts`)}
                          disabled={action.disabled}
                          style={action.disabled ? styles.disabledBtn : styles.smallBtn}
                        >
                          {action.label}
                        </button>
                      </div>
                    )
                  })}
                </div>
              </section>
            )}

            {!user && events.length === 0 && (
              <p style={styles.muted}>
                Log in to see events and add your gifts, or join as a guest with a room code.
              </p>
            )}

            {user && events.length === 0 && (
              <p style={styles.muted}>
                No events yet. Check back when an admin opens one, or join with a room code above.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  )
}

const styles = {
  page: {
    minHeight: '100vh',
  },
  body: {
    maxWidth: '720px',
    margin: '0 auto',
    padding: '24px',
  },
  headerRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '12px',
    marginBottom: '20px',
  },
  title: {
    fontSize: '24px',
    color: 'var(--accent)',
    margin: 0,
  },
  section: {
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: '6px',
    padding: '20px',
    marginBottom: '20px',
  },
  sectionTitle: {
    fontSize: '16px',
    marginBottom: '16px',
    color: 'var(--text)',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  field: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
    flex: '1 1 220px',
    minWidth: 0,
  },
  row: {
    display: 'flex',
    gap: '12px',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
  },
  input: {
    flex: 1,
    minWidth: '200px',
    padding: '10px',
    borderRadius: '4px',
    border: '1px solid var(--border)',
    background: 'var(--bg)',
    color: 'var(--text)',
    fontSize: '14px',
  },
  btn: {
    padding: '10px 20px',
    borderRadius: '4px',
    border: 'none',
    background: 'var(--accent)',
    color: '#000',
    fontWeight: 700,
    cursor: 'pointer',
  },
  smallBtn: {
    padding: '6px 12px',
    borderRadius: '4px',
    border: '1px solid var(--border)',
    background: 'transparent',
    color: 'var(--text)',
    cursor: 'pointer',
    fontSize: '13px',
  },
  disabledBtn: {
    padding: '6px 12px',
    borderRadius: '4px',
    border: '1px solid var(--border)',
    background: 'rgba(255,255,255,0.03)',
    color: 'var(--text-muted)',
    cursor: 'not-allowed',
    fontSize: '13px',
  },
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  card: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '12px',
    padding: '12px',
    borderRadius: '4px',
    border: '1px solid var(--border)',
    background: 'var(--bg)',
  },
  badge: {
    display: 'inline-block',
    marginLeft: '8px',
    padding: '2px 8px',
    borderRadius: '12px',
    background: 'rgba(255,255,255,0.1)',
    fontSize: '12px',
    textTransform: 'uppercase',
  },
  muted: {
    color: 'var(--text-muted)',
    fontSize: '14px',
  },
  link: {
    color: 'var(--accent)',
    cursor: 'pointer',
    textDecoration: 'underline',
  },
  error: {
    color: 'var(--error)',
    marginBottom: '16px',
  },
}
