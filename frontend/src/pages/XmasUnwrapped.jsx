import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import NavHeader from '../components/NavHeader'
import XmasGuide from '../components/XmasGuide'

const BASE = '/api'

async function fetchUnwrapped(eventId) {
  const res = await fetch(`${BASE}/xmas/events/${eventId}/unwrapped`, {
    credentials: 'include',
  })
  if (!res.ok) throw new Error('Failed to load unwrapped stats')
  return res.json()
}

function formatDuration(seconds) {
  if (seconds == null) return '—'
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  const parts = []
  if (h > 0) parts.push(`${h}h`)
  if (m > 0) parts.push(`${m}m`)
  parts.push(`${s}s`)
  return parts.join(' ')
}

function formatTime(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString()
}

export default function XmasUnwrapped() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    fetchUnwrapped(id)
      .then(setData)
      .catch((err) => setError(err.message))
  }, [id])

  if (error) {
    return (
      <div style={styles.page}>
        <NavHeader />
        <div className="page-body" style={styles.body}>
          <p className="error">{error}</p>
        </div>
      </div>
    )
  }

  if (!data) {
    return (
      <div style={styles.page}>
        <NavHeader />
        <div className="page-body" style={styles.body}>
          <p>loading...</p>
        </div>
      </div>
    )
  }

  const { event, rolls, recipients, givers, lottery } = data

  return (
    <div style={styles.page}>
      <NavHeader />
      <div className="page-body" style={styles.body}>
        <div style={styles.headerRow}>
          <div>
            <h1 style={styles.title}>proggy unwrapped</h1>
            <p style={styles.subtitle}>
              {event.holiday} {event.year}
            </p>
          </div>
          <div style={styles.headerActions}>
            <button
              type="button"
              style={styles.copyBtn}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(window.location.href)
                  setCopied(true)
                  setTimeout(() => setCopied(false), 2000)
                } catch {
                  // ignore
                }
              }}
            >
              {copied ? 'copied!' : 'copy link'}
            </button>
            <XmasGuide />
          </div>
        </div>

        <section style={styles.section}>
          <h2 style={styles.sectionTitle}>event summary</h2>
          <div style={styles.grid}>
            <div style={styles.stat}>
              <div style={styles.statLabel}>gifts opened</div>
              <div style={styles.statValue}>
                {event.opened_gifts} / {event.total_gifts}
              </div>
            </div>
            <div style={styles.stat}>
              <div style={styles.statLabel}>participants</div>
              <div style={styles.statValue}>{event.total_participants}</div>
            </div>
            <div style={styles.stat}>
              <div style={styles.statLabel}>total rolls</div>
              <div style={styles.statValue}>{rolls.length}</div>
            </div>
            <div style={styles.stat}>
              <div style={styles.statLabel}>duration</div>
              <div style={styles.statValue}>{formatDuration(event.duration_seconds)}</div>
            </div>
            <div style={styles.stat}>
              <div style={styles.statLabel}>avg time between rolls</div>
              <div style={styles.statValue}>
                {event.avg_seconds_between_draws != null
                  ? `${event.avg_seconds_between_draws}s`
                  : '—'}
              </div>
            </div>
            <div style={styles.stat}>
              <div style={styles.statLabel}>lottery winners</div>
              <div style={styles.statValue}>
                {lottery.awarded} / {lottery.total}
              </div>
            </div>
          </div>
        </section>

        <section style={styles.section}>
          <h2 style={styles.sectionTitle}>top recipients</h2>
          {recipients.length === 0 ? (
            <p style={styles.muted}>no gifts yet.</p>
          ) : (
            <ul style={styles.rankList}>
              {recipients.slice(0, 10).map((r) => (
                <li key={r.name} style={styles.rankItem}>
                  <span style={styles.rankName}>{r.display || r.name}</span>
                  <span style={styles.rankCount}>{r.count} gift{r.count !== 1 ? 's' : ''}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section style={styles.section}>
          <h2 style={styles.sectionTitle}>top givers</h2>
          {givers.length === 0 ? (
            <p style={styles.muted}>no gifts yet.</p>
          ) : (
            <ul style={styles.rankList}>
              {givers.slice(0, 10).map((g) => (
                <li key={g.name} style={styles.rankItem}>
                  <span style={styles.rankName}>
                    {g.name}
                    {g.has_secret_santa && <span style={styles.badge}>secret</span>}
                  </span>
                  <span style={styles.rankCount}>{g.count} gift{g.count !== 1 ? 's' : ''}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section style={styles.section}>
          <h2 style={styles.sectionTitle}>lottery breakdown</h2>
          {lottery.winners.length === 0 ? (
            <p style={styles.muted}>no lottery tickets awarded.</p>
          ) : (
            <>
              <ul style={styles.rankList}>
                {lottery.winners.map((w) => (
                  <li key={w.display} style={styles.rankItem}>
                    <span style={styles.rankName}>{w.display}</span>
                    <span style={styles.rankCount}>
                      {w.wins} win{w.wins !== 1 ? 's' : ''} (round {w.rounds.join(', ')})
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <section style={styles.section}>
          <h2 style={styles.sectionTitle}>roll timeline</h2>
          {rolls.length === 0 ? (
            <p style={styles.muted}>no rolls yet.</p>
          ) : (
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>round</th>
                  <th style={styles.th}>gift</th>
                  <th style={styles.th}>recipient</th>
                  <th style={styles.th}>giver</th>
                  <th style={styles.th}>time since prev</th>
                  <th style={styles.th}>timestamp</th>
                </tr>
              </thead>
              <tbody>
                {rolls.map((r) => (
                  <tr key={r.round} style={styles.tr}>
                    <td style={styles.td}>{r.round}</td>
                    <td style={styles.td}>
                      {r.gift_display}
                      {r.secret_santa && <span style={styles.badge}>secret</span>}
                      {r.lottery_ticket_id && <span style={styles.badgeLottery}>🎫</span>}
                    </td>
                    <td style={styles.td}>{r.recipient}</td>
                    <td style={styles.td}>{r.giver}</td>
                    <td style={styles.td}>
                      {r.seconds_since_previous != null ? `${r.seconds_since_previous}s` : '—'}
                    </td>
                    <td style={styles.td}>{formatTime(r.drawn_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <div style={styles.back}>
          <button onClick={() => navigate(-1)}>back</button>
        </div>
      </div>
    </div>
  )
}

const styles = {
  page: { minHeight: '100vh' },
  body: { maxWidth: '960px', margin: '0 auto', padding: '24px' },
  title: { fontSize: '28px', margin: 0, color: 'var(--accent)' },
  subtitle: { fontSize: '14px', color: 'var(--text-muted)', margin: '4px 0 0' },
  headerRow: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: '12px',
    marginBottom: '16px',
  },
  headerActions: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  copyBtn: {
    background: 'rgba(255,255,255,0.08)',
    border: '1px solid var(--border)',
    color: 'var(--text)',
    borderRadius: '6px',
    padding: '6px 12px',
    fontSize: '13px',
    cursor: 'pointer',
  },
  section: {
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: '6px',
    padding: '16px',
    marginBottom: '16px',
  },
  sectionTitle: { fontSize: '16px', margin: '0 0 12px', color: 'var(--text)' },
  muted: { color: 'var(--text-muted)' },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
    gap: '12px',
  },
  stat: {
    background: 'rgba(255,255,255,0.05)',
    borderRadius: '6px',
    padding: '12px',
  },
  statLabel: { fontSize: '12px', color: 'var(--text-muted)', textTransform: 'uppercase' },
  statValue: { fontSize: '24px', fontWeight: 700, marginTop: '4px' },
  rankList: { listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '8px' },
  rankItem: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid var(--border)' },
  rankName: { fontWeight: 600 },
  rankCount: { color: 'var(--text-muted)' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: '14px' },
  th: { textAlign: 'left', padding: '8px', borderBottom: '1px solid var(--border)', color: 'var(--text-muted)', fontWeight: 600 },
  tr: { borderBottom: '1px solid var(--border)' },
  td: { padding: '8px', verticalAlign: 'top' },
  badge: { fontSize: '11px', color: 'var(--accent)', marginLeft: '6px' },
  badgeLottery: { fontSize: '12px', marginLeft: '6px' },
  back: { marginTop: '16px' },
}
