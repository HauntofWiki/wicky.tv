import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import NavHeader from '../components/NavHeader'
import XmasGuide from '../components/XmasGuide'
import { getXmasEventByRoomCode, joinXmasEvent, listXmasEvents } from '../api'

export default function XmasHome() {
  const navigate = useNavigate()
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [roomCode, setRoomCode] = useState('')
  const [joining, setJoining] = useState(false)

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
  }, [])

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

  const openEvents = events.filter((e) => e.status === 'open' || e.status === 'running')
  const history = events.filter((e) => e.status === 'closed')
  const draft = events.filter((e) => e.status === 'draft')

  return (
    <div style={styles.page}>
      <NavHeader />
      <div style={styles.body}>
        <div style={styles.headerRow}>
          <h1 style={styles.title}>xmas proggy</h1>
          <XmasGuide />
        </div>

        {error && <p style={styles.error}>{error}</p>}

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

        {loading ? (
          <p style={styles.muted}>loading...</p>
        ) : (
          <>
            {openEvents.length > 0 && (
              <section style={styles.section}>
                <h2 style={styles.sectionTitle}>my events</h2>
                <div style={styles.list}>
                  {openEvents.map((ev) => (
                    <div key={ev.id} style={styles.card}>
                      <div>
                        <strong>
                          {ev.holiday} {ev.year}
                        </strong>
                        <span style={styles.badge}>{ev.status}</span>
                      </div>
                      <button
                        onClick={() => navigate(`/xmas/events/${ev.id}/gifts`)}
                        style={styles.smallBtn}
                      >
                        add / edit gifts
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {draft.length > 0 && (
              <section style={styles.section}>
                <h2 style={styles.sectionTitle}>upcoming</h2>
                <div style={styles.list}>
                  {draft.map((ev) => (
                    <div key={ev.id} style={styles.card}>
                      <div>
                        <strong>
                          {ev.holiday} {ev.year}
                        </strong>
                        <span style={styles.badge}>{ev.status}</span>
                      </div>
                      <button
                        onClick={() => navigate(`/xmas/events/${ev.id}/gifts`)}
                        style={styles.smallBtn}
                      >
                        add gifts
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {history.length > 0 && (
              <section style={styles.section}>
                <h2 style={styles.sectionTitle}>history</h2>
                <div style={styles.list}>
                  {history.map((ev) => (
                    <div key={ev.id} style={styles.card}>
                      <div>
                        <strong>
                          {ev.holiday} {ev.year}
                        </strong>
                        <span style={styles.badge}>{ev.status}</span>
                      </div>
                      <button
                        onClick={() => navigate(`/xmas/events/${ev.id}/gifts`)}
                        style={styles.smallBtn}
                      >
                        view gifts
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {openEvents.length === 0 && draft.length === 0 && history.length === 0 && (
              <p style={styles.muted}>
                You are not in any events yet. Enter a room code above to join one.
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
  error: {
    color: 'var(--error)',
    marginBottom: '16px',
  },
}
