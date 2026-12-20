import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../App'
import NavHeader from '../components/NavHeader'
import XmasGuide from '../components/XmasGuide'
import {
  createXmasGift,
  deleteXmasGift,
  getXmasEvent,
  joinXmasEvent,
  listXmasEvents,
  listXmasGifts,
  listXmasParticipants,
  listUsers,
  login,
  updateXmasGift,
  uploadXmasImage,
} from '../api'

export default function XmasGiftEntry() {
  const { id: routeId } = useParams()
  const { user, setUser } = useAuth()
  const navigate = useNavigate()

  const [allEvents, setAllEvents] = useState([])
  const [allUsers, setAllUsers] = useState([])
  const [event, setEvent] = useState(null)
  const [participants, setParticipants] = useState([])
  const [gifts, setGifts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [autoJoining, setAutoJoining] = useState(false)
  const [uploading, setUploading] = useState(false)

  const [loginForm, setLoginForm] = useState({ username: '', password: '' })
  const [loggingIn, setLoggingIn] = useState(false)

  const [form, setForm] = useState({
    recipient_name: '',
    to_display_name: '',
    from_display_name: '',
    description: '',
    image_url: '',
    is_secret_santa: false,
  })
  const [editingId, setEditingId] = useState(null)
  const [recipientFocus, setRecipientFocus] = useState(false)

  const me = participants.find((p) => p.user_id === user?.id)
  const isAdmin = user?.is_admin

  async function loadEvents() {
    try {
      const evs = await listXmasEvents()
      setAllEvents(evs)
      return evs
    } catch (err) {
      setError(err.message)
      return []
    }
  }

  async function loadEvent(eventId) {
    if (!eventId) return
    try {
      const [ev, parts, gs] = await Promise.all([
        getXmasEvent(eventId),
        listXmasParticipants(eventId),
        listXmasGifts(eventId),
      ])
      setEvent(ev)
      setParticipants(parts)
      setGifts(gs)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!user) {
      setLoading(false)
      return
    }
    ;(async () => {
      setLoading(true)
      const evs = await loadEvents()
      if (routeId) {
        await loadEvent(Number(routeId))
      } else if (evs.length > 0) {
        const selected = pickDefaultEvent(evs)
        if (selected) {
          navigate(`/xmas/events/${selected.id}/gifts`, { replace: true })
          return
        }
      }
      setLoading(false)
    })()
  }, [user, routeId])

  useEffect(() => {
    if (!user || !event || me || isAdmin) return
    if (event.status === 'open' || event.status === 'running') {
      setAutoJoining(true)
      joinXmasEvent(event.id, user.display_name || user.username)
        .then(() => loadEvent(event.id))
        .catch(() => {})
        .finally(() => setAutoJoining(false))
    }
  }, [user, event, me, isAdmin])

  useEffect(() => {
    if (allUsers.length === 0 && user) {
      listUsers().then(setAllUsers).catch(() => {})
    }
  }, [user])

  useEffect(() => {
    setForm((f) => ({
      ...f,
      from_display_name: f.from_display_name || user?.display_name || user?.username || me?.nickname || '',
    }))
  }, [user, me])

  function pickDefaultEvent(evs) {
    const byStatus = (s) => evs.find((e) => e.status === s)
    return byStatus('open') || byStatus('running') || byStatus('closed') || evs[0]
  }

  async function handleLogin(e) {
    e.preventDefault()
    setError('')
    setLoggingIn(true)
    try {
      const name = loginForm.username.trim().toLowerCase()
      const meUser = await login(name, loginForm.password)
      setUser(meUser)
    } catch (err) {
      setError(err.message || 'login failed')
    } finally {
      setLoggingIn(false)
    }
  }

  function canAdd() {
    return isAdmin || event?.status === 'open'
  }

  function canEdit(gift) {
    if (gift.is_opened) return false
    if (isAdmin) return true
    if (event?.status === 'open' || event?.status === 'ready' || event?.status === 'running') return isOwner(gift)
    return false
  }

  function canDelete(gift) {
    if (gift.is_opened) return false
    if (isAdmin) return true
    if (event?.status !== 'open') return false
    return isOwner(gift)
  }

  function isOwner(gift) {
    if (!user) return false
    if (gift.from_participant?.user_id === user.id) return true
    return gift.from_display_name === (user.display_name || user.username)
  }

  function resetForm() {
    setForm({
      recipient_name: '',
      to_display_name: '',
      from_display_name: user?.display_name || user?.username || me?.nickname || '',
      description: '',
      image_url: '',
      is_secret_santa: false,
    })
    setEditingId(null)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    try {
      if (editingId) {
        await updateXmasGift(event.id, editingId, form)
      } else {
        await createXmasGift(event.id, form)
      }
      resetForm()
      await loadEvent(event.id)
      await loadEvents()
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleDelete(giftId) {
    if (!window.confirm('Delete this gift?')) return
    try {
      await deleteXmasGift(event.id, giftId)
      await loadEvent(event.id)
      await loadEvents()
    } catch (err) {
      setError(err.message)
    }
  }

  function startEdit(gift) {
    setEditingId(gift.id)
    setForm({
      recipient_name: gift.recipient_name,
      to_display_name: gift.to_display_name,
      from_display_name: gift.from_display_name,
      description: gift.description || '',
      image_url: gift.image_url || '',
      is_secret_santa: gift.is_secret_santa,
    })
  }

  async function handleFileChange(e) {
    const file = e.target.files[0]
    if (!file) return
    setUploading(true)
    try {
      const { url } = await uploadXmasImage(file)
      setForm((f) => ({ ...f, image_url: url }))
    } catch (err) {
      setError(err.message)
    } finally {
      setUploading(false)
    }
  }

  function fromLabel(gift) {
    if (gift.is_secret_santa) return 'Secret Santa'
    if (gift.from_participant?.profile?.display_name) return gift.from_participant.profile.display_name
    return gift.from_display_name
  }

  function fromSub(gift) {
    if (gift.is_secret_santa) return null
    const bits = []
    const profile = gift.from_participant?.profile
    if (profile?.username) bits.push(`@${profile.username}`)
    if (gift.from_display_name && (!profile?.display_name || gift.from_display_name !== profile.display_name)) {
      bits.push(gift.from_display_name)
    }
    if (profile?.title) bits.push(profile.title)
    return bits.length > 0 ? bits.join(' · ') : null
  }

  function statusLabel(status) {
    if (status === 'ready') return 'ready'
    if (status === 'running') return 'in progress'
    if (status === 'closed') return 'complete'
    return status
  }

  function statusCardStyle(status) {
    if (status === 'open') return { background: 'rgba(0, 200, 83, 0.12)', borderColor: 'rgba(0, 200, 83, 0.4)', color: '#69f0ae' }
    if (status === 'ready') return { background: 'rgba(255, 152, 0, 0.12)', borderColor: 'rgba(255, 152, 0, 0.4)', color: '#ffd180' }
    if (status === 'running') return { background: 'rgba(3, 169, 244, 0.12)', borderColor: 'rgba(3, 169, 244, 0.4)', color: '#80d8ff' }
    if (status === 'closed') return { background: 'rgba(158, 158, 158, 0.12)', borderColor: 'rgba(158, 158, 158, 0.4)', color: '#e0e0e0' }
    return { background: 'rgba(255, 255, 255, 0.03)', borderColor: 'var(--border)', color: 'var(--text-muted)' }
  }

  function availableRecipientNames() {
    const names = new Set()
    allUsers.forEach((u) => {
      if (u.display_name) names.add(u.display_name)
      names.add(u.username)
    })
    return Array.from(names).sort()
  }

  function matchingRecipientNames(query = '') {
    const q = query.toLowerCase()
    if (q.length < 2) return []
    return availableRecipientNames()
      .filter((n) => n.toLowerCase().includes(q))
      .slice(0, 8)
  }

  const loginPage = (
    <div style={styles.page}>
      <NavHeader />
      <div className="page-body" style={styles.body}>
        <div style={styles.headerRow}>
          <div>
            <h1 style={styles.title}>Dobie's Xmas Proggy</h1>
            <p style={styles.subtitle}>Gift Entry Screen</p>
          </div>
          <XmasGuide />
        </div>
        {error && <p className="error" style={styles.error}>{error}</p>}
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
        </section>
      </div>
    </div>
  )

  if (!user) return loginPage

  if (loading) {
    return (
      <div style={styles.page}>
        <NavHeader />
        <p style={styles.muted}>loading...</p>
      </div>
    )
  }

  if (!event) {
    return (
      <div style={styles.page}>
        <NavHeader />
        <div className="page-body" style={styles.body}>
          <div style={styles.headerRow}>
            <div>
              <h1 style={styles.title}>Dobie's Xmas Proggy</h1>
              <p style={styles.subtitle}>Gift Entry Screen</p>
            </div>
            <XmasGuide />
          </div>
          <p style={styles.muted}>no events available.</p>
        </div>
      </div>
    )
  }

  const myGifts = gifts.filter((g) => isOwner(g))
  const canCreate = canAdd()
  const isReadOnly = !isAdmin && event.status === 'closed'
  const isInProgress = !isAdmin && event.status === 'running'

  return (
    <div style={styles.page}>
      <NavHeader />
      <style>{`
        .xmas-gift-form input:not([type='checkbox']), .xmas-gift-form textarea, .xmas-gift-form select {
          padding: 5px 10px;
          margin: 0;
        }
        .xmas-gift-form input[type='file'] {
          padding: 4px 0;
        }
        .xmas-gift-form label {
          margin: 0 0 2px;
          font-size: 13px;
        }
      `}</style>
      <div className="page-body" style={styles.body}>
        <div style={styles.headerRow}>
          <div>
            <h1 style={styles.title}>Dobie's Xmas Proggy</h1>
            <p style={styles.subtitle}>Gift Entry Screen</p>
          </div>
          <XmasGuide />
        </div>

        {error && <p className="error" style={styles.error}>{error}</p>}

        <div style={styles.eventBar}>
          <div style={styles.field}>
            <label>event</label>
            <select
              value={event.id}
              onChange={(e) => navigate(`/xmas/events/${e.target.value}/gifts`)}
              style={styles.select}
            >
              {allEvents.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.holiday} {ev.year} ({statusLabel(ev.status)})
                </option>
              ))}
            </select>
          </div>
          <div style={{ ...styles.statusCard, ...statusCardStyle(event.status) }}>
            {statusLabel(event.status)}
          </div>
        </div>

        <div style={styles.giverBar}>
          <strong>Giver:</strong>{' '}
          {me?.profile?.display_name || me?.nickname || user.display_name || user.username}
        </div>

        {autoJoining && <p style={styles.muted}>joining event...</p>}

        {isReadOnly && (
          <p style={styles.banner}>this event is complete — gifts are view-only.</p>
        )}
        {isInProgress && (
          <p style={styles.banner}>the party is in progress — you can edit your gift details, but can't add or remove gifts.</p>
        )}
        {!canCreate && !isReadOnly && !isInProgress && (
          <p style={styles.banner}>this event hasn't opened yet. come back when it's open.</p>
        )}

        {canCreate && (
          <section style={styles.section}>
            <h2 style={styles.sectionTitle}>{editingId ? 'edit gift' : 'add a gift'}</h2>
            <form onSubmit={handleSubmit} className="xmas-gift-form" style={styles.form}>
              <div style={styles.row}>
                <div style={styles.field}>
                  <label>recipient name (real / formal)</label>
                  <input
                    type="text"
                    value={form.recipient_name}
                    onChange={(e) => setForm({ ...form, recipient_name: e.target.value })}
                    onFocus={() => setRecipientFocus(true)}
                    onBlur={() => setTimeout(() => setRecipientFocus(false), 150)}
                    placeholder="e.g., Mom"
                    required
                  />
                  {recipientFocus && form.recipient_name.length >= 2 && (
                    <div style={styles.suggestions}>
                      {matchingRecipientNames(form.recipient_name).map((name) => (
                        <button
                          key={name}
                          type="button"
                          style={styles.suggestion}
                          onMouseDown={(e) => {
                            e.preventDefault()
                            setForm({ ...form, recipient_name: name })
                            setRecipientFocus(false)
                          }}
                        >
                          {name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div style={styles.field}>
                  <label>recipient display name / nickname</label>
                  <input
                    type="text"
                    value={form.to_display_name}
                    onChange={(e) => setForm({ ...form, to_display_name: e.target.value })}
                    placeholder="e.g., Momzilla"
                    required
                  />
                </div>
              </div>

              <div style={styles.row}>
                <div style={styles.field}>
                  <label>giver display name</label>
                  <input
                    type="text"
                    value={form.from_display_name}
                    onChange={(e) => setForm({ ...form, from_display_name: e.target.value })}
                    placeholder={user?.display_name || user?.username}
                    required
                  />
                </div>
                <div style={styles.field}>
                  <label>description</label>
                  <input
                    type="text"
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="e.g., Medium rectangular stripes"
                  />
                </div>
              </div>

              <div style={styles.row}>
                <div style={styles.field}>
                  <label>photo <span style={styles.optional}>(optional)</span></label>
                  {form.image_url ? (
                    <div style={styles.thumbRow}>
                      <img src={form.image_url} alt="Gift" style={styles.thumb} />
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, image_url: '' })}
                        style={styles.textBtn}
                      >
                        remove
                      </button>
                    </div>
                  ) : (
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      disabled={uploading}
                    />
                  )}
                  {uploading && <span style={styles.muted}>uploading...</span>}
                </div>
                <div style={{ ...styles.field, justifyContent: 'flex-end' }}>
                  <label style={styles.checkRow}>
                    <input
                      style={styles.checkBox}
                      type="checkbox"
                      checked={form.is_secret_santa}
                      onChange={(e) => setForm({ ...form, is_secret_santa: e.target.checked })}
                    />
                    <span style={styles.checkLabel}>secret santa — hide giver on reveal</span>
                  </label>
                </div>
              </div>

              <div style={styles.row}>
                <button type="submit" disabled={uploading}>
                  {editingId ? 'save changes' : 'add gift'}
                </button>
                {editingId && (
                  <button type="button" onClick={resetForm} style={styles.secondaryBtn}>
                    cancel
                  </button>
                )}
              </div>
            </form>
          </section>
        )}

        <section style={styles.section}>
          <h2 style={styles.sectionTitle}>your gifts ({myGifts.length}) · {gifts.length} presents in this event</h2>
          {myGifts.length === 0 ? (
            <p style={styles.muted}>you haven't added any gifts yet.</p>
          ) : (
            <ul style={styles.list}>
              {myGifts.map((gift) => (
                <li key={gift.id} style={styles.card}>
                  {gift.image_url && <img src={gift.image_url} alt="" style={styles.cardThumb} />}
                  <div style={styles.cardBody}>
                    <div>
                      <strong>{gift.to_display_name}</strong>{' '}
                      <span style={styles.mutedInline}>({gift.recipient_name})</span>
                    </div>
                    <div>
                      <strong>from:</strong> {fromLabel(gift)}
                    </div>
                    {fromSub(gift) && <div style={styles.profileSub}>{fromSub(gift)}</div>}
                    <div style={styles.muted}>{gift.description}</div>
                    <div style={styles.tags}>
                      {gift.is_secret_santa && <span style={styles.tagPurple}>secret santa</span>}
                      {gift.is_opened ? (
                        <span style={styles.tagGray}>opened #{gift.opened_order}</span>
                      ) : (
                        <span style={styles.tagGreen}>unopened</span>
                      )}
                    </div>
                  </div>
                  {!gift.is_opened && (canEdit(gift) || canDelete(gift)) && (
                    <div style={styles.cardActions}>
                      {canEdit(gift) && (
                        <button type="button" onClick={() => startEdit(gift)} style={styles.textBtn}>
                          edit
                        </button>
                      )}
                      {canDelete(gift) && (
                        <button
                          type="button"
                          onClick={() => handleDelete(gift.id)}
                          style={{ ...styles.textBtn, color: 'var(--error)' }}
                        >
                          delete
                        </button>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}

const styles = {
  page: { minHeight: '100vh' },
  body: { maxWidth: '760px', margin: '0 auto', padding: '16px' },
  title: { fontSize: '24px', margin: 0, color: 'var(--accent)' },
  subtitle: { fontSize: '13px', color: 'var(--text-muted)', margin: '4px 0 0' },
  headerRow: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: '12px',
    marginBottom: '10px',
  },
  sectionTitle: { fontSize: '16px', margin: '0 0 8px', color: 'var(--text)' },
  section: {
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: '6px',
    padding: '8px',
    marginBottom: '8px',
  },
  eventBar: {
    display: 'flex',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: '12px',
    marginBottom: '12px',
  },
  field: { display: 'flex', flexDirection: 'column', gap: 0, flex: '1 1 220px', minWidth: 0 },
  select: {
    padding: '10px',
    borderRadius: '4px',
    border: '1px solid var(--border)',
    background: 'var(--bg)',
    color: 'var(--text)',
    fontSize: '14px',
  },
  statusCard: {
    padding: '10px 16px',
    borderRadius: '6px',
    border: '1px solid',
    fontWeight: 700,
    textTransform: 'uppercase',
    fontSize: '13px',
  },
  giverBar: {
    marginBottom: '6px',
    fontSize: '14px',
  },
  banner: {
    padding: '6px 10px',
    background: 'rgba(255, 176, 0, 0.08)',
    border: '1px solid rgba(255, 176, 0, 0.2)',
    borderRadius: '6px',
    color: 'var(--text)',
    marginBottom: '6px',
    fontSize: '14px',
  },
  form: { display: 'flex', flexDirection: 'column', gap: 0 },
  row: { display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'flex-start' },
  checkRow: { display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '14px', cursor: 'pointer' },
  checkBox: { flexShrink: 0, width: '18px', height: '18px', marginTop: '2px' },
  checkLabel: { lineHeight: 1.4 },
  optional: { color: 'var(--text-muted)', fontWeight: 'normal' },
  muted: { color: 'var(--text-muted)', fontSize: '14px', marginBottom: '16px' },
  mutedInline: { color: 'var(--text-muted)' },
  suggestions: {
    display: 'flex',
    flexDirection: 'column',
    marginTop: '4px',
    border: '1px solid var(--border)',
    borderRadius: '4px',
    background: 'var(--bg)',
    overflow: 'hidden',
  },
  suggestion: {
    background: 'transparent',
    border: 'none',
    borderBottom: '1px solid var(--border)',
    color: 'var(--text)',
    cursor: 'pointer',
    padding: '6px 10px',
    textAlign: 'left',
    fontSize: '14px',
  },
  profileSub: { fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' },
  error: { marginBottom: '16px' },
  thumbRow: { display: 'flex', alignItems: 'center', gap: '8px' },
  thumb: { width: '48px', height: '48px', objectFit: 'cover', borderRadius: '4px' },
  textBtn: { background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '13px', padding: 0 },
  secondaryBtn: { background: 'transparent', border: '1px solid var(--border)', color: 'var(--text)' },
  list: { listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '16px' },
  card: { display: 'flex', gap: '16px', padding: '16px', background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '6px' },
  cardThumb: { width: '80px', height: '80px', objectFit: 'cover', borderRadius: '4px', flexShrink: 0 },
  cardBody: { flex: 1, minWidth: 0 },
  cardActions: { display: 'flex', flexDirection: 'column', gap: '8px' },
  tags: { display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '8px' },
  tagPurple: { background: 'rgba(200, 120, 255, 0.15)', color: '#d8aaff', padding: '2px 8px', borderRadius: '12px', fontSize: '12px' },
  tagGreen: { background: 'rgba(0, 200, 83, 0.12)', color: '#69f0ae', padding: '2px 8px', borderRadius: '12px', fontSize: '12px' },
  tagGray: { background: 'rgba(255,255,255,0.08)', color: 'var(--text-muted)', padding: '2px 8px', borderRadius: '12px', fontSize: '12px' },
}
