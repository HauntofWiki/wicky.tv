import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../App'
import { getMe } from '../api'
import { getXmasEvent, getXmasEventByRoomCode, getMyXmasParticipant, getMyAnyXmasParticipant, joinXmasEvent, leaveXmasEvent, listXmasParticipants, listXmasReactions, createXmasReaction } from '../api'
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
  const [reactions, setReactions] = useState([])
  const [customEmoji, setCustomEmoji] = useState('')
  const [lastEmoji, setLastEmoji] = useState(() => {
    try {
      return localStorage.getItem('xmasLastEmoji') || ''
    } catch {
      return ''
    }
  })

  const EMOJIS = ['🎄', '🎁', '🎅', '🤶', '☃️', '❄️', '🔔', '🦌', '🍪', '🕯️']

  useEffect(() => {
    const room = searchParams.get('room')
    if (room) {
      setRoomCode(room.toUpperCase())
      handleLookup({ preventDefault: () => {} }, room.toUpperCase())
      return
    }
    restoreLobby()
  }, [searchParams])

  async function restoreLobby() {
    try {
      setLoading(true)
      const me = await getMyAnyXmasParticipant()
      if (!me?.event_id) return
      const [ev, parts, rxns] = await Promise.all([
        getXmasEvent(me.event_id),
        listXmasParticipants(me.event_id),
        listXmasReactions(me.event_id),
      ])
      setEvent(ev)
      setParticipants(parts)
      setReactions(rxns)
      setJoined(true)
      startReactionPoll(me.event_id)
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
        await getMyXmasParticipant(ev.id)
        const [parts, rxns] = await Promise.all([
          listXmasParticipants(ev.id),
          listXmasReactions(ev.id),
        ])
        setParticipants(parts)
        setReactions(rxns)
        setJoined(true)
        startReactionPoll(ev.id)
      } catch {
        // not already a participant, show join form
      }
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
      const [parts, rxns] = await Promise.all([
        listXmasParticipants(event.id),
        listXmasReactions(event.id),
      ])
      setParticipants(parts)
      setReactions(rxns)
      setJoined(true)
      startReactionPoll(event.id)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  function startReactionPoll(eventId) {
    const id = setInterval(async () => {
      try {
        const rxns = await listXmasReactions(eventId)
        setReactions(rxns)
      } catch {
        // ignore polling errors
      }
    }, 3000)
    return () => clearInterval(id)
  }

  async function sendReaction(emoji) {
    if (!event || !emoji) return
    try {
      await createXmasReaction(event.id, emoji)
      if (!EMOJIS.includes(emoji)) {
        setLastEmoji(emoji)
        try {
          localStorage.setItem('xmasLastEmoji', emoji)
        } catch {
          // ignore
        }
      }
      const rxns = await listXmasReactions(event.id)
      setReactions(rxns)
    } catch (err) {
      setError(err.message)
    }
  }

  async function sendCustomEmoji(e) {
    e.preventDefault()
    const emoji = customEmoji.trim()
    if (!emoji) return
    await sendReaction(emoji)
    setCustomEmoji('')
  }

  async function handleLeave() {
    if (!event || !window.confirm('leave this lobby?')) return
    try {
      await leaveXmasEvent(event.id)
      setJoined(false)
      setEvent(null)
      setParticipants([])
      setReactions([])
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
                  </li>
                ))}
              </ul>
            </div>
          )}

          {reactions.length > 0 && (
            <div style={styles.lobby}>
              <h3 style={styles.lobbyTitle}>cheer</h3>
              <div style={styles.reactionCloud}>
                {reactions.slice(-30).map((r, i) => (
                  <span key={`${r.id}-${i}`} style={styles.reaction}>{r.emoji}</span>
                ))}
              </div>
            </div>
          )}

          <div style={styles.lobby}>
            <h3 style={styles.lobbyTitle}>spam an emoji</h3>
            <div style={styles.emojiRow}>
              {EMOJIS.map((e) => (
                <button key={e} type="button" style={styles.emojiBtn} onClick={() => sendReaction(e)}>
                  {e}
                </button>
              ))}
              {lastEmoji && !EMOJIS.includes(lastEmoji) && (
                <button type="button" style={styles.emojiBtn} onClick={() => sendReaction(lastEmoji)}>
                  {lastEmoji}
                </button>
              )}
            </div>
            <form onSubmit={sendCustomEmoji} style={styles.customEmojiForm}>
              <input
                type="text"
                value={customEmoji}
                onChange={(e) => setCustomEmoji(e.target.value.slice(0, 2))}
                placeholder="custom emoji"
                style={styles.customEmojiInput}
              />
              <button type="submit" disabled={!customEmoji.trim()}>
                send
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
  reactionCloud: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '8px',
    fontSize: '24px',
  },
  reaction: {
    animation: 'pop 0.3s ease-out',
  },
  emojiRow: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '8px',
    justifyContent: 'center',
  },
  emojiBtn: {
    fontSize: '22px',
    padding: '8px 10px',
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: '6px',
    cursor: 'pointer',
  },
  customEmojiForm: {
    display: 'flex',
    gap: '8px',
    marginTop: '12px',
    justifyContent: 'center',
  },
  customEmojiInput: {
    width: '120px',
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
