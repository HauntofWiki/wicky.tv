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
  listXmasGifts,
  listXmasParticipants,
  login,
  updateXmasGift,
  uploadXmasImage,
} from '../api'

export default function XmasGiftEntry() {
  const { id } = useParams()
  const { user, setUser } = useAuth()
  const navigate = useNavigate()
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

  const me = participants.find((p) => p.user_id === user?.id)
  const isAdmin = user?.is_admin

  async function load() {
    try {
      const [ev, parts, gs] = await Promise.all([
        getXmasEvent(id),
        listXmasParticipants(id),
        listXmasGifts(id),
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
    load()
  }, [id])

  useEffect(() => {
    if (!user || !event || me || isAdmin) return
    if (event.status === 'open' || event.status === 'running') {
      setAutoJoining(true)
      joinXmasEvent(event.id, user.display_name || user.username)
        .then(() => load())
        .catch(() => {})
        .finally(() => setAutoJoining(false))
    }
  }, [user, event, me, isAdmin])

  useEffect(() => {
    if (!form.from_display_name) {
      setForm((f) => ({ ...f, from_display_name: user?.display_name || user?.username || me?.nickname || '' }))
    }
  }, [user, me])

  async function handleLogin(e) {
    e.preventDefault()
    setError('')
    setLoggingIn(true)
    try {
      const meUser = await login(loginForm.username, loginForm.password)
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
    if (event?.status === 'open') return isOwner(gift)
    if (event?.status === 'running') return isOwner(gift)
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
        await updateXmasGift(id, editingId, form)
      } else {
        await createXmasGift(id, form)
      }
      resetForm()
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleDelete(giftId) {
    if (!window.confirm('Delete this gift?')) return
    try {
      await deleteXmasGift(id, giftId)
      await load()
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
    if (gift.from_participant?.profile?.display_name) {
      return gift.from_participant.profile.display_name
    }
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
    if (status === 'running') return 'in progress'
    if (status === 'closed') return 'complete'
    return status
  }

  if (loading) {
    return (
      <div style={styles.page}>
        <NavHeader />
        <p style={styles.muted}>loading...</p>
      </div>
    )
  }

  if (!user) {
    return (
      <div style={styles.page}>
        <NavHeader />
        <div className="page-body" style={styles.body}>
          <div style={styles.headerRow}>
            <h1 style={styles.title}>{event ? `${event.holiday} ${event.year}` : 'xmas proggy'}</h1>
            <XmasGuide />
          </div>
          {error && <p className="error" style={styles.error}>{error}</p>}
          <section style={styles.section}>
            <h2 style={styles.sectionTitle}>log in to manage gifts</h2>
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
  }

  if (!event) {
    return (
      <div style={styles.page}>
        <NavHeader />
        <p style={styles.muted}>event not found.</p>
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
      <div className="page-body" style={styles.body}>
        <div style={styles.headerRow}>
          <h1 style={styles.title}>{event.holiday} {event.year}</h1>
          <XmasGuide />
        </div>
        <p style={styles.muted}>
          status: <strong>{statusLabel(event.status)}</strong>
          {me && <> · participating as <strong>{me.nickname}</strong></>}
        </p>
        {autoJoining && <p style={styles.muted}>joining event...</p>}

        {error && <p className="error" style={styles.error}>{error}</p>}

        {isReadOnly && <p style={styles.banner}>this event is complete — gifts are view-only.</p>}
        {isInProgress && (
          <p style={styles.banner}>the party is in progress — you can edit your gift details, but can't add or remove gifts.</p>
        )}
        {!canCreate && !isReadOnly && !isInProgress && (
          <p style={styles.banner}>this event hasn't opened yet. come back when it's open.</p>
        )}

        {canCreate && (
          <section style={styles.section}>
            <h2 style={styles.sectionTitle}>{editingId ? 'edit gift' : 'add a gift'}</h2>
            <form onSubmit={handleSubmit} style={styles.form}>
              <div style={styles.field}>
                <label>recipient name (real / formal)</label>
                <input
                  type="text"
                  value={form.recipient_name}
                  onChange={(e) => setForm({ ...form, recipient_name: e.target.value })}
                  placeholder="e.g., Mom"
                  required
                />
              </div>
              <div style={styles.row}>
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

              <label style={styles.checkRow}>
                <input
                  style={styles.checkBox}
                  type="checkbox"
                  checked={form.is_secret_santa}
                  onChange={(e) => setForm({ ...form, is_secret_santa: e.target.checked })}
                />
                <span style={styles.checkLabel}>secret santa — hide giver on reveal</span>
              </label>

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
          <h2 style={styles.sectionTitle}>your gifts ({myGifts.length})</h2>
          {myGifts.length === 0 ? (
            <p style={styles.muted}>you haven't added any gifts yet.</p>
          ) : (
            <ul style={styles.list}>
              {myGifts.map((gift) => (
                <li key={gift.id} style={styles.card}>
                  {gift.image_url && (
                    <img src={gift.image_url} alt="" style={styles.cardThumb} />
                  )}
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
                      {gift.is_opened && (
                        <span style={styles.tagGray}>opened #{gift.opened_order}</span>
                      )}
                      <span style={styles.tagGray}>{statusLabel(event.status)}</span>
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
  page: {
    minHeight: '100vh',
  },
  body: {
    maxWidth: '720px',
    margin: '0 auto',
    padding: '24px',
  },
  box: {
    maxWidth: '420px',
    margin: '40px auto',
    padding: '32px',
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: '6px',
  },
  title: {
    fontSize: '24px',
    marginBottom: '12px',
    color: 'var(--accent)',
  },
  headerRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '12px',
    marginBottom: '12px',
  },
  sectionTitle: {
    fontSize: '16px',
    marginBottom: '16px',
    color: 'var(--text)',
  },
  section: {
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: '6px',
    padding: '20px',
    marginBottom: '24px',
  },
  banner: {
    padding: '12px 16px',
    background: 'rgba(255, 176, 0, 0.08)',
    border: '1px solid rgba(255, 176, 0, 0.2)',
    borderRadius: '6px',
    color: 'var(--text)',
    marginBottom: '20px',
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
  },
  checkRow: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '10px',
    fontSize: '14px',
    cursor: 'pointer',
  },
  checkBox: {
    flexShrink: 0,
    width: '18px',
    height: '18px',
    marginTop: '2px',
  },
  checkLabel: {
    lineHeight: 1.4,
  },
  optional: {
    color: 'var(--text-muted)',
    fontWeight: 'normal',
  },
  muted: {
    color: 'var(--text-muted)',
    fontSize: '14px',
    marginBottom: '16px',
  },
  mutedInline: {
    color: 'var(--text-muted)',
  },
  profileSub: {
    fontSize: '12px',
    color: 'var(--text-muted)',
    marginBottom: '4px',
  },
  error: {
    marginBottom: '16px',
  },
  thumbRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  thumb: {
    width: '80px',
    height: '80px',
    objectFit: 'cover',
    borderRadius: '4px',
  },
  textBtn: {
    background: 'transparent',
    border: 'none',
    color: 'var(--text-muted)',
    cursor: 'pointer',
    fontSize: '13px',
    padding: 0,
  },
  secondaryBtn: {
    background: 'transparent',
    border: '1px solid var(--border)',
    color: 'var(--text)',
  },
  list: {
    listStyle: 'none',
    margin: 0,
    padding: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  },
  card: {
    display: 'flex',
    gap: '16px',
    padding: '16px',
    background: 'var(--bg)',
    border: '1px solid var(--border)',
    borderRadius: '6px',
  },
  cardThumb: {
    width: '80px',
    height: '80px',
    objectFit: 'cover',
    borderRadius: '4px',
    flexShrink: 0,
  },
  cardBody: {
    flex: 1,
    minWidth: 0,
  },
  cardActions: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  tags: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '8px',
    marginTop: '8px',
  },
  tagPurple: {
    background: 'rgba(200, 120, 255, 0.15)',
    color: '#d8aaff',
    padding: '2px 8px',
    borderRadius: '12px',
    fontSize: '12px',
  },
  tagGray: {
    background: 'rgba(255,255,255,0.08)',
    color: 'var(--text-muted)',
    padding: '2px 8px',
    borderRadius: '12px',
    fontSize: '12px',
  },
}
