import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import NavHeader from '../components/NavHeader'
import XmasGuide from '../components/XmasGuide'
import {
  createXmasEvent,
  drawXmasGift,
  getXmasEvent,
  listXmasDraws,
  listXmasEvents,
  listXmasGifts,
  listXmasParticipants,
  resetXmasEvent,
  updateXmasEvent,
  uploadXmasImage,
} from '../api'

const STATUSES = ['draft', 'open', 'ready', 'running', 'closed']

export default function XmasAdmin() {
  const navigate = useNavigate()
  const [events, setEvents] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [event, setEvent] = useState(null)
  const [participants, setParticipants] = useState([])
  const [gifts, setGifts] = useState([])
  const [draws, setDraws] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [drawResult, setDrawResult] = useState(null)

  const [newHoliday, setNewHoliday] = useState('Christmas')
  const [newYear, setNewYear] = useState(new Date().getFullYear())
  const [roomCode, setRoomCode] = useState('')
  const [editHoliday, setEditHoliday] = useState('')
  const [editYear, setEditYear] = useState('')
  const [editHidden, setEditHidden] = useState(false)
  const [soundUploading, setSoundUploading] = useState(false)
  const [lotteryTotal, setLotteryTotal] = useState(0)

  async function loadEvents() {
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
    loadEvents()
  }, [])

  async function loadEventDetail(id) {
    setSelectedId(id)
    setDrawResult(null)
    try {
      const [ev, parts, gs, ds] = await Promise.all([
        getXmasEvent(id),
        listXmasParticipants(id),
        listXmasGifts(id),
        listXmasDraws(id),
      ])
      setEvent(ev)
      setParticipants(parts)
      setGifts(gs)
      setDraws(ds)
      setRoomCode(ev.room_code || '')
      setEditHoliday(ev.holiday)
      setEditYear(String(ev.year))
      setEditHidden(ev.is_hidden)
      setLotteryTotal(ev.lottery_total || 0)
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleCreate(e) {
    e.preventDefault()
    try {
      const ev = await createXmasEvent(newHoliday, Number(newYear))
      setEvents((prev) => [ev, ...prev])
      setSelectedId(ev.id)
      await loadEventDetail(ev.id)
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleStatusChange(status) {
    if (!event) return
    try {
      await updateXmasEvent(event.id, { status })
      await loadEventDetail(event.id)
      await loadEvents()
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleSaveName() {
    if (!event) return
    try {
      await updateXmasEvent(event.id, {
        holiday: editHoliday.trim(),
        year: Number(editYear),
      })
      await loadEventDetail(event.id)
      await loadEvents()
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleToggleHidden() {
    if (!event) return
    try {
      await updateXmasEvent(event.id, { is_hidden: !editHidden })
      await loadEventDetail(event.id)
      await loadEvents()
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleRoomCodeSave() {
    if (!event) return
    const code = roomCode.trim().toUpperCase()
    setRoomCode(code)
    try {
      await updateXmasEvent(event.id, { room_code: code })
      await loadEventDetail(event.id)
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleSoundUpload(e) {
    const file = e.target.files[0]
    if (!file || !event) return
    setSoundUploading(true)
    try {
      const { url } = await uploadXmasImage(file)
      await updateXmasEvent(event.id, { sound_url: url })
      await loadEventDetail(event.id)
    } catch (err) {
      setError(err.message)
    } finally {
      setSoundUploading(false)
    }
  }

  async function handleLotteryTotalSave() {
    if (!event) return
    try {
      await updateXmasEvent(event.id, { lottery_total: Number(lotteryTotal) })
      await loadEventDetail(event.id)
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleClearSound() {
    if (!event) return
    try {
      await updateXmasEvent(event.id, { sound_url: '' })
      await loadEventDetail(event.id)
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleDraw() {
    if (!event) return
    try {
      const gift = await drawXmasGift(event.id)
      setDrawResult(gift)
      await loadEventDetail(event.id)
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleReset() {
    if (!event) return
    if (!window.confirm(`Reset ${event.holiday} ${event.year}? This clears all draws and un-opens gifts.`)) {
      return
    }
    try {
      await resetXmasEvent(event.id)
      await loadEventDetail(event.id)
      await loadEvents()
    } catch (err) {
      setError(err.message)
    }
  }

  const openedCount = gifts.filter((g) => g.is_opened).length
  const remainingCount = gifts.length - openedCount

  if (loading) {
    return (
      <div style={styles.page}>
        <NavHeader />
        <p style={styles.muted}>loading...</p>
      </div>
    )
  }

  return (
    <div style={styles.page}>
      <NavHeader />
      <div className="page-body" style={styles.body}>
        <div style={styles.headerRow}>
          <h1 style={styles.title}>xmas admin</h1>
          <XmasGuide />
        </div>

        {error && <p className="error" style={styles.error}>{error}</p>}

        <section style={styles.section}>
          <h2 style={styles.sectionTitle}>create event</h2>
          <form onSubmit={handleCreate} style={styles.row}>
            <div style={styles.field}>
              <label>holiday</label>
              <input
                type="text"
                value={newHoliday}
                onChange={(e) => setNewHoliday(e.target.value)}
                required
              />
            </div>
            <div style={styles.field}>
              <label>year</label>
              <input
                type="number"
                value={newYear}
                onChange={(e) => setNewYear(e.target.value)}
                required
              />
            </div>
            <button type="submit">create</button>
          </form>
        </section>

        <section style={styles.section}>
          <h2 style={styles.sectionTitle}>events</h2>
          {events.length === 0 ? (
            <p style={styles.muted}>no events yet.</p>
          ) : (
            <ul style={styles.list}>
              {events.map((ev) => (
                <li
                  key={ev.id}
                  style={{
                    ...styles.eventRow,
                    ...(selectedId === ev.id ? styles.eventRowActive : {}),
                  }}
                  onClick={() => loadEventDetail(ev.id)}
                >
                  <span style={styles.eventName}>
                    {ev.holiday} {ev.year}
                  </span>
                  <span style={styles.tagGray}>{ev.status}</span>
                  {ev.room_code && <span style={styles.tagGray}>room: {ev.room_code}</span>}
                </li>
              ))}
            </ul>
          )}
        </section>

        {event && (
          <section style={styles.section}>
            <div style={styles.detailHeader}>
              <h2 style={styles.sectionTitle}>
                {event.holiday} {event.year}
                {event.is_hidden && <span style={styles.tagHidden}>hidden</span>}
              </h2>
              <button
                style={styles.secondaryBtn}
                onClick={() => navigate(`/xmas/events/${event.id}/gifts`)}
              >
                gift entry
              </button>
              <button
                style={styles.secondaryBtn}
                onClick={() => navigate(`/xmas/events/${event.id}/unwrapped`)}
              >
                unwrapped
              </button>
            </div>

            <div style={styles.stats}>
              <div style={styles.stat}>
                <div style={styles.statNum}>{participants.length}</div>
                <div style={styles.statLabel}>participants</div>
              </div>
              <div style={styles.stat}>
                <div style={styles.statNum}>{gifts.length}</div>
                <div style={styles.statLabel}>gifts</div>
              </div>
              <div style={styles.stat}>
                <div style={styles.statNum}>{openedCount}</div>
                <div style={styles.statLabel}>opened</div>
              </div>
              <div style={styles.stat}>
                <div style={styles.statNum}>{remainingCount}</div>
                <div style={styles.statLabel}>remaining</div>
              </div>
            </div>

            <div style={styles.row}>
              <div style={styles.field}>
                <label>event name</label>
                <input
                  type="text"
                  value={editHoliday}
                  onChange={(e) => setEditHoliday(e.target.value)}
                />
              </div>
              <div style={styles.field}>
                <label>year</label>
                <input
                  type="number"
                  value={editYear}
                  onChange={(e) => setEditYear(e.target.value)}
                />
              </div>
              <button type="button" onClick={handleSaveName}>
                rename
              </button>
            </div>

            <div style={styles.row}>
              <button
                type="button"
                onClick={handleToggleHidden}
                style={editHidden ? styles.hiddenActiveBtn : styles.statusBtn}
              >
                {editHidden ? 'unhide event' : 'hide event'}
              </button>
            </div>

            <div style={styles.row}>
              {STATUSES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => handleStatusChange(s)}
                  style={event.status === s ? styles.statusActive : styles.statusBtn}
                >
                  {s}
                </button>
              ))}
            </div>

            <div style={styles.row}>
              <div style={styles.field}>
                <label>room code</label>
                <input
                  type="text"
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                  placeholder="e.g., SANTA26"
                  autoCapitalize="characters"
                  autoCorrect="off"
                />
              </div>
              <button type="button" onClick={handleRoomCodeSave}>
                save code
              </button>
            </div>

            <div style={styles.row}>
              <div style={styles.field}>
                <label>lottery tickets (max {remainingCount})</label>
                <input
                  type="number"
                  min={0}
                  max={remainingCount}
                  value={lotteryTotal}
                  onChange={(e) => setLotteryTotal(e.target.value)}
                />
              </div>
              <button type="button" onClick={handleLotteryTotalSave}>
                seed tickets
              </button>
            </div>

            {event.lottery_total > 0 && (
              <div style={styles.lotteryStatus}>
                lottery: {draws.filter((d) => d.lottery_ticket_id).length} awarded /{' '}
                {event.lottery_total} total
              </div>
            )}

            <div style={styles.row}>
              <div style={styles.field}>
                <label>reveal sound (optional, max ~3s recommended)</label>
                {event.sound_url ? (
                  <div style={styles.soundRow}>
                    <audio controls src={event.sound_url} style={styles.audio} />
                    <button type="button" onClick={handleClearSound} style={styles.textBtn}>
                      clear
                    </button>
                  </div>
                ) : (
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={handleSoundUpload}
                    disabled={soundUploading}
                  />
                )}
                {soundUploading && <span style={styles.muted}>uploading...</span>}
              </div>
            </div>

            <div style={styles.drawBox}>
              <button type="button" onClick={handleDraw} style={styles.drawBtn}>
                draw next gift
              </button>
              <button
                type="button"
                onClick={handleReset}
                style={{ ...styles.drawBtn, ...styles.resetBtn }}
              >
                reset event
              </button>
              {drawResult && (
                <div style={styles.drawResult}>
                  <strong>Round #{drawResult.opened_order}:</strong>{' '}
                  {drawResult.to_display_name} — {drawResult.description}
                </div>
              )}
            </div>

            <h3 style={styles.subTitle}>participants ({participants.length})</h3>
            <ul style={styles.plainList}>
              {participants.map((p) => (
                <li key={p.id} style={styles.plainItem}>
                  {p.nickname} <span style={styles.muted}>(@{p.username})</span>
                </li>
              ))}
            </ul>

            <h3 style={styles.subTitle}>gifts ({gifts.length})</h3>
            <ul style={styles.list}>
              {gifts.map((g) => (
                <li key={g.id} style={styles.card}>
                  {g.image_url && <img src={g.image_url} alt="" style={styles.cardThumb} />}
                  <div style={styles.cardBody}>
                    <div>
                      <strong>to:</strong> {g.to_display_name} ·{' '}
                      <strong>from:</strong> {g.from_display_name}
                    </div>
                    <div style={styles.muted}>{g.description}</div>
                    <div style={styles.tags}>
                      {g.is_secret_santa && <span style={styles.tagPurple}>secret santa</span>}
                      {g.is_opened ? (
                        <span style={styles.tagGray}>opened #{g.opened_order}</span>
                      ) : (
                        <span style={styles.tagGreen}>unopened</span>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <h3 style={styles.subTitle}>draw history ({draws.length})</h3>
            {draws.length === 0 ? (
              <p style={styles.muted}>no draws yet.</p>
            ) : (
              <ol style={styles.drawList}>
                {draws.map((d) => {
                  const gift = gifts.find((g) => g.id === d.gift_id)
                  return (
                    <li key={d.id} style={styles.drawItem}>
                      <strong>Round {d.round_number}:</strong>{' '}
                      {gift ? `${gift.to_display_name} — ${gift.description}` : 'unknown gift'}
                    </li>
                  )
                })}
              </ol>
            )}
          </section>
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
    maxWidth: '900px',
    margin: '0 auto',
    padding: '24px',
  },
  title: {
    fontSize: '24px',
    marginBottom: '20px',
    color: 'var(--accent)',
  },
  headerRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '12px',
    marginBottom: '20px',
  },
  sectionTitle: {
    fontSize: '16px',
    marginBottom: '16px',
    color: 'var(--text)',
  },
  subTitle: {
    fontSize: '14px',
    marginTop: '24px',
    marginBottom: '12px',
    color: 'var(--text-muted)',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },
  section: {
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: '6px',
    padding: '20px',
    marginBottom: '24px',
  },
  row: {
    display: 'flex',
    gap: '16px',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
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
    marginBottom: '16px',
  },
  list: {
    listStyle: 'none',
    padding: 0,
    margin: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  eventRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '12px',
    border: '1px solid var(--border)',
    borderRadius: '6px',
    cursor: 'pointer',
  },
  eventRowActive: {
    borderColor: 'var(--accent)',
    background: 'rgba(255,255,255,0.03)',
  },
  eventName: {
    flex: 1,
    fontWeight: 500,
  },
  detailHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '16px',
  },
  stats: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(100px, 1fr))',
    gap: '12px',
    marginBottom: '20px',
  },
  stat: {
    background: 'var(--bg)',
    border: '1px solid var(--border)',
    borderRadius: '6px',
    padding: '16px',
    textAlign: 'center',
  },
  statNum: {
    fontSize: '24px',
    fontWeight: 'bold',
    color: 'var(--accent)',
  },
  statLabel: {
    fontSize: '12px',
    color: 'var(--text-muted)',
    textTransform: 'uppercase',
  },
  statusBtn: {
    background: 'var(--bg)',
    border: '1px solid var(--border)',
    color: 'var(--text-muted)',
    textTransform: 'capitalize',
  },
  statusActive: {
    background: 'var(--accent)',
    border: '1px solid var(--accent)',
    color: '#000',
    textTransform: 'capitalize',
  },
  hiddenActiveBtn: {
    background: 'var(--error)',
    border: '1px solid var(--error)',
    color: '#fff',
    textTransform: 'capitalize',
  },
  tagHidden: {
    marginLeft: '8px',
    padding: '2px 8px',
    background: 'rgba(239, 83, 80, 0.2)',
    color: '#ff8a80',
    fontSize: '12px',
    borderRadius: '12px',
    textTransform: 'uppercase',
  },
  drawBox: {
    marginTop: '20px',
    padding: '20px',
    background: 'var(--bg)',
    border: '1px dashed var(--border)',
    borderRadius: '6px',
    textAlign: 'center',
  },
  drawBtn: {
    fontSize: '16px',
    padding: '12px 24px',
  },
  resetBtn: {
    marginLeft: '12px',
    background: 'transparent',
    border: '1px solid var(--border)',
    color: 'var(--text-muted)',
  },
  drawResult: {
    marginTop: '16px',
    fontSize: '16px',
  },
  lotteryStatus: {
    marginTop: '12px',
    padding: '10px 14px',
    background: 'rgba(255, 176, 0, 0.08)',
    border: '1px solid rgba(255, 176, 0, 0.3)',
    borderRadius: '6px',
    color: '#ffb000',
    fontSize: '14px',
  },
  plainList: {
    listStyle: 'none',
    padding: 0,
    margin: 0,
    display: 'flex',
    flexWrap: 'wrap',
    gap: '8px',
  },
  plainItem: {
    background: 'var(--bg)',
    border: '1px solid var(--border)',
    borderRadius: '6px',
    padding: '6px 12px',
    fontSize: '14px',
  },
  card: {
    display: 'flex',
    gap: '12px',
    padding: '12px',
    border: '1px solid var(--border)',
    borderRadius: '6px',
    background: 'var(--bg)',
  },
  cardThumb: {
    width: '64px',
    height: '64px',
    objectFit: 'cover',
    borderRadius: '4px',
  },
  cardBody: {
    flex: 1,
    fontSize: '14px',
  },
  tags: {
    display: 'flex',
    gap: '8px',
    marginTop: '6px',
  },
  tagGray: {
    fontSize: '12px',
    background: 'var(--border)',
    color: 'var(--text-muted)',
    padding: '2px 8px',
    borderRadius: '12px',
  },
  tagGreen: {
    fontSize: '12px',
    background: 'rgba(34, 197, 94, 0.15)',
    color: 'rgb(74, 222, 128)',
    padding: '2px 8px',
    borderRadius: '12px',
  },
  tagPurple: {
    fontSize: '12px',
    background: 'rgba(139, 92, 246, 0.15)',
    color: 'rgb(167, 139, 250)',
    padding: '2px 8px',
    borderRadius: '12px',
  },
  drawList: {
    paddingLeft: '20px',
    margin: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  drawItem: {
    fontSize: '14px',
  },
  soundRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  audio: {
    height: '36px',
  },
  textBtn: {
    background: 'none',
    border: 'none',
    color: 'var(--accent)',
    cursor: 'pointer',
    padding: '0',
    fontSize: '14px',
  },
  secondaryBtn: {
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    color: 'var(--text)',
  },
}
