import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../App'
import { getMe } from '../api'
import { getXmasEvent, getXmasEventByRoomCode, getMyXmasParticipant, getMyAnyXmasParticipant, joinXmasEvent, leaveXmasEvent, listXmasParticipants, updateXmasParticipantStatus } from '../api'
import NavHeader from '../components/NavHeader'
import XmasGuide from '../components/XmasGuide'

export default function XmasJoin() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { user, setUser } = useAuth()
  const [roomCode, setRoomCode] = useState('')
  const [nickname, setNickname] = useState(user?.display_name || user?.username || '')
  const [event, setEvent] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [joined, setJoined] = useState(false)
  const [participants, setParticipants] = useState([])
  const [statusMessage, setStatusMessage] = useState('')
  const [statusSaved, setStatusSaved] = useState(true)

  useEffect(() => {
    const room = searchParams.get('room')
    if (room) {
      setRoomCode(room.toUpperCase())
      handleLookup({ preventDefault: () => {} }, room.toUpperCase())
      return
    }
    restoreLobby()
  }, [searchParams])

  useEffect(() => {
    if (!joined || !event) return
    const cleanup = startParticipantPoll(event.id)
    return cleanup
  }, [joined, event?.id])

  async function restoreLobby() {
    try {
      setLoading(true)
      const me = await getMyAnyXmasParticipant()
      if (!me?.event_id) return
      const [ev, parts] = await Promise.all([
        getXmasEvent(me.event_id),
        listXmasParticipants(me.event_id),
      ])
      setEvent(ev)
      setParticipants(parts)
      setStatusMessage(me.status_message || '')
      setJoined(true)
      startParticipantPoll(me.event_id)
    } catch {
      // not joined anywhere
    } finally {
      setLoading(false)
    }
  }

  async function handleLookup(e, codeOverride) {
    e.preventDefault()
    setError('')
    setLoading(true)
    const code = codeOverride || roomCode
    try {
      const ev = await getXmasEventByRoomCode(code)
      setEvent(ev)
      try {
        const me = await getMyXmasParticipant(ev.id)
        const parts = await listXmasParticipants(ev.id)
        setParticipants(parts)
        setStatusMessage(me.status_message || '')
        setJoined(true)
        startParticipantPoll(ev.id)
      } catch {
        // not already a participant, show join form
        // if the user is signed in, auto-join using their profile name
        if (user) {
          await doJoin(ev.id, user.display_name || user.username)
        }
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function doJoin(eventId, name) {
    setError('')
    setLoading(true)
    try {
      await joinXmasEvent(eventId, name)
    } catch (err) {
      if (!err.message?.toLowerCase().includes('already joined')) {
        setError(err.message)
        setLoading(false)
        return
      }
    }
    try {
      const [parts, me] = await Promise.all([
        listXmasParticipants(eventId),
        getMyXmasParticipant(eventId),
      ])
      setParticipants(parts)
      setStatusMessage(me.status_message || '')
      setJoined(true)
      startParticipantPoll(eventId)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function handleJoin(e) {
    e.preventDefault()
    if (!event) return
    await doJoin(event.id, nickname)
  }

  function startParticipantPoll(eventId) {
    const id = setInterval(async () => {
      try {
        const parts = await listXmasParticipants(eventId)
        setParticipants(parts)
      } catch {
        // ignore polling errors
      }
    }, 4000)
    return () => clearInterval(id)
  }

  async function handleStatusSubmit(e) {
    e.preventDefault()
    if (!event) return
    setStatusSaved(false)
    try {
      const me = await updateXmasParticipantStatus(event.id, statusMessage)
      setStatusMessage(me.status_message || '')
      const parts = await listXmasParticipants(event.id)
      setParticipants(parts)
    } catch (err) {
      setError(err.message)
    } finally {
      setStatusSaved(true)
    }
  }

  async function handleLeave() {
    if (!event || !window.confirm('leave this lobby?')) return
    try {
      await leaveXmasEvent(event.id)
      setJoined(false)
      setEvent(null)
      setParticipants([])
      setStatusMessage('')
      setRoomCode('')
    } catch (err) {
      setError(err.message)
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
      <>
        <NavHeader />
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
                    {p.status_message && <span style={styles.statusBubble}>{p.status_message}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div style={styles.lobby}>
            <h3 style={styles.lobbyTitle}>your status</h3>
            <form onSubmit={handleStatusSubmit} style={styles.statusForm}>
              <input
                type="text"
                value={statusMessage}
                onChange={(e) => setStatusMessage(e.target.value.slice(0, 40))}
                placeholder="merry xmas! 🎄"
                style={styles.statusInput}
                maxLength={40}
              />
              <button type="submit" disabled={!statusSaved}>
                {statusSaved ? 'update' : 'saving...'}
              </button>
            </form>
          </div>

          <div style={styles.leaveRow}>
            <button type="button" onClick={handleLeave} style={styles.leaveBtn}>
              leave lobby
            </button>
          </div>

          {user ? (
            <button onClick={() => navigate(`/xmas/events/${event.id}/gifts`)} style={styles.btn}>
              add your gifts
            </button>
          ) : (
            <p style={styles.muted}>log in to add gifts.</p>
          )}
        </div>
      </div>
      </>
    )
  }

  return (
    <>
      <NavHeader />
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
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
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
            {user ? (
              <p style={styles.muted}>
                joining as <strong>{user.display_name || user.username}</strong>
              </p>
            ) : (
              <div style={styles.field}>
                <label>your party nickname</label>
                <input
                  type="text"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  required
                />
              </div>
            )}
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
    </>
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
  statusBubble: {
    display: 'inline-block',
    marginTop: '4px',
    padding: '4px 10px',
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: '12px',
    fontSize: '13px',
    color: 'var(--text)',
  },
  statusForm: {
    display: 'flex',
    gap: '8px',
    justifyContent: 'center',
  },
  statusInput: {
    flex: 1,
    textAlign: 'center',
  },
  leaveRow: {
    marginTop: '8px',
    display: 'flex',
    justifyContent: 'center',
  },
  leaveBtn: {
    background: 'transparent',
    border: '1px solid var(--border)',
    color: 'var(--text-muted)',
    fontSize: '13px',
    padding: '6px 12px',
  },
}
