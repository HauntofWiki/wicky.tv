import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../App'
import NavHeader from '../components/NavHeader'
import XmasGuide from '../components/XmasGuide'
import { listXmasEvents, login } from '../api'

export default function XmasHome() {
  const navigate = useNavigate()
  const { user, setUser } = useAuth()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [loginForm, setLoginForm] = useState({ username: '', password: '' })
  const [loggingIn, setLoggingIn] = useState(false)

  useEffect(() => {
    if (!user) {
      setLoading(false)
      return
    }
    ;(async () => {
      try {
        const events = await listXmasEvents()
        if (events.length === 0) {
          setLoading(false)
          return
        }
        const selected =
          events.find((e) => e.status === 'open') ||
          events.find((e) => e.status === 'ready') ||
          events.find((e) => e.status === 'running') ||
          events.find((e) => e.status === 'closed') ||
          events[0]
        navigate(`/xmas/events/${selected.id}/gifts`, { replace: true })
      } catch (err) {
        setError(err.message)
        setLoading(false)
      }
    })()
  }, [user, navigate])

  async function handleLogin(e) {
    e.preventDefault()
    setError('')
    setLoggingIn(true)
    try {
      const name = loginForm.username.trim().toLowerCase()
      const me = await login(name, loginForm.password)
      setUser(me)
    } catch (err) {
      setError(err.message || 'login failed')
    } finally {
      setLoggingIn(false)
    }
  }

  return (
    <div style={styles.page}>
      <NavHeader />
      <div style={styles.body}>
        <div style={styles.headerRow}>
          <div>
            <h1 style={styles.title}>Dobie's Xmas Proggy</h1>
            <p style={styles.subtitle}>Gift Registry</p>
          </div>
          <XmasGuide />
        </div>

        {error && <p className="error" style={styles.error}>{error}</p>}

        {user && loading ? (
          <p style={styles.muted}>opening gift registry...</p>
        ) : (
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
      </div>
    </div>
  )
}

const styles = {
  page: { minHeight: '100vh' },
  body: { maxWidth: '720px', margin: '0 auto', padding: '24px' },
  headerRow: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: '12px',
    marginBottom: '24px',
  },
  title: { fontSize: '24px', margin: 0, color: 'var(--accent)' },
  subtitle: { fontSize: '13px', color: 'var(--text-muted)', margin: '4px 0 0' },
  section: {
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: '6px',
    padding: '20px',
    marginBottom: '20px',
  },
  sectionTitle: { fontSize: '16px', marginBottom: '16px', color: 'var(--text)' },
  form: { display: 'flex', flexDirection: 'column', gap: '12px' },
  field: { display: 'flex', flexDirection: 'column', gap: '4px', flex: '1 1 220px', minWidth: 0 },
  row: { display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'flex-end' },
  muted: { color: 'var(--text-muted)', fontSize: '14px', marginTop: '12px' },
  link: { color: 'var(--accent)', cursor: 'pointer', textDecoration: 'underline' },
  error: { marginBottom: '16px' },
}
