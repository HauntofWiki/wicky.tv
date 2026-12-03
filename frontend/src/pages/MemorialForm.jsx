import { useState } from 'react'
import { Link } from 'react-router-dom'
import { submitMemorialMessage } from '../api'

export default function MemorialForm() {
  const [message, setMessage] = useState('')
  const [fromName, setFromName] = useState('')
  const [toName, setToName] = useState('')
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)

  function handleFile(e) {
    const f = e.target.files[0]
    if (!f) return
    setFile(f)
    if (f.type.startsWith('image/')) {
      setPreview({ type: 'image', url: URL.createObjectURL(f) })
    } else if (f.type.startsWith('video/')) {
      setPreview({ type: 'video', url: URL.createObjectURL(f) })
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const fd = new FormData()
      fd.append('message', message.trim())
      fd.append('from_name', fromName.trim())
      if (toName.trim()) fd.append('to_name', toName.trim())
      if (file) fd.append('file', file)
      await submitMemorialMessage(fd)
      setSubmitted(true)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  if (submitted) {
    return (
      <div style={styles.page}>
        <div style={styles.card}>
          <div style={styles.icon}>✦</div>
          <h2 style={styles.successTitle}>Your message has been shared</h2>
          <p style={styles.successSub}>Thank you — it will appear on the screen soon.</p>
          <button style={styles.btn} onClick={() => { setSubmitted(false); setMessage(''); setFromName(''); setToName(''); setFile(null); setPreview(null) }}>
            Share another memory
          </button>
          <Link to="/memorial/home" style={styles.secondaryLink}>Back to home</Link>
        </div>
      </div>
    )
  }

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <Link to="/memorial/home" style={styles.backLink}>← Back</Link>
        <div style={styles.icon}>✦</div>
        <h1 style={styles.title}>Brett Alan Dobie</h1>
        <p style={styles.sub}>Share a memory, prayer, or message — it will appear on the screen.</p>

        <form onSubmit={handleSubmit} style={styles.form}>
          <label style={styles.label}>Your message *</label>
          <textarea
            style={styles.textarea}
            value={message}
            onChange={e => setMessage(e.target.value)}
            placeholder="Write a memory, prayer, or thought..."
            rows={4}
            required
            maxLength={500}
          />
          <div style={styles.charCount}>{message.length}/500</div>

          <label style={styles.label}>From *</label>
          <input
            style={styles.input}
            value={fromName}
            onChange={e => setFromName(e.target.value)}
            placeholder="Your name"
            required
            maxLength={100}
          />

          <label style={styles.label}>To <span style={styles.optional}>(optional)</span></label>
          <input
            style={styles.input}
            value={toName}
            onChange={e => setToName(e.target.value)}
            placeholder="e.g. The Dobie family, Brett's friends..."
            maxLength={100}
          />

          <label style={styles.label}>Photo or video <span style={styles.optional}>(optional)</span></label>
          <input
            type="file"
            accept="image/*,video/*"
            onChange={handleFile}
            style={styles.fileInput}
          />

          {preview && (
            <div style={styles.previewWrap}>
              {preview.type === 'image'
                ? <img src={preview.url} style={styles.previewImg} alt="preview" />
                : <video src={preview.url} style={styles.previewImg} muted playsInline />
              }
              <button type="button" style={styles.removeFile} onClick={() => { setFile(null); setPreview(null) }}>
                Remove
              </button>
            </div>
          )}

          {error && <p style={styles.error}>{error}</p>}

          <button type="submit" style={styles.btn} disabled={loading}>
            {loading ? 'Sharing...' : 'Share message ✦'}
          </button>
        </form>
      </div>
    </div>
  )
}

const ORANGE = '#e87722'
const ORANGE_DIM = 'rgba(232, 119, 34, 0.25)'
const CREAM = '#f0e6d8'
const MUTED = '#a89a88'

const styles = {
  page: {
    minHeight: '100vh',
    background: 'linear-gradient(135deg, #0f0f0f 0%, #1a1512 50%, #0f0f0f 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '20px',
    fontFamily: 'Georgia, serif',
  },
  card: {
    background: '#111111',
    border: `1px solid ${ORANGE_DIM}`,
    borderTop: `4px solid ${ORANGE}`,
    borderRadius: '16px',
    padding: '40px 32px',
    maxWidth: '480px',
    width: '100%',
    color: CREAM,
    boxShadow: '0 12px 40px rgba(0,0,0,0.5)',
  },
  icon: {
    textAlign: 'center',
    fontSize: '32px',
    marginBottom: '8px',
    color: ORANGE,
  },
  title: {
    textAlign: 'center',
    fontSize: '28px',
    fontWeight: 'normal',
    margin: '0 0 8px',
    color: CREAM,
  },
  sub: {
    textAlign: 'center',
    fontSize: '14px',
    color: MUTED,
    margin: '0 0 28px',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  label: {
    fontSize: '13px',
    color: MUTED,
    marginTop: '8px',
  },
  optional: {
    opacity: 0.6,
    fontStyle: 'italic',
  },
  input: {
    background: 'rgba(255,255,255,0.05)',
    border: `1px solid ${ORANGE_DIM}`,
    borderRadius: '8px',
    padding: '10px 14px',
    color: CREAM,
    fontSize: '16px',
    outline: 'none',
    width: '100%',
    boxSizing: 'border-box',
  },
  textarea: {
    background: 'rgba(255,255,255,0.05)',
    border: `1px solid ${ORANGE_DIM}`,
    borderRadius: '8px',
    padding: '10px 14px',
    color: CREAM,
    fontSize: '16px',
    outline: 'none',
    width: '100%',
    boxSizing: 'border-box',
    resize: 'vertical',
    fontFamily: 'Georgia, serif',
  },
  charCount: {
    textAlign: 'right',
    fontSize: '11px',
    color: '#6a5e4f',
    marginTop: '2px',
  },
  fileInput: {
    color: MUTED,
    fontSize: '14px',
  },
  previewWrap: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '12px',
    marginTop: '4px',
  },
  previewImg: {
    maxWidth: '120px',
    maxHeight: '90px',
    borderRadius: '6px',
    objectFit: 'cover',
  },
  removeFile: {
    background: 'none',
    border: 'none',
    color: MUTED,
    cursor: 'pointer',
    fontSize: '12px',
    textDecoration: 'underline',
    padding: '0',
  },
  error: {
    color: '#e87070',
    fontSize: '13px',
    margin: '4px 0',
  },
  backLink: {
    display: 'inline-block',
    fontSize: '14px',
    color: MUTED,
    textDecoration: 'none',
    marginBottom: '12px',
  },
  secondaryLink: {
    display: 'block',
    textAlign: 'center',
    marginTop: '16px',
    fontSize: '14px',
    color: MUTED,
    textDecoration: 'none',
  },
  btn: {
    marginTop: '16px',
    background: ORANGE,
    border: 'none',
    borderRadius: '8px',
    padding: '14px',
    color: '#0f0f0f',
    fontSize: '16px',
    cursor: 'pointer',
    fontFamily: 'Georgia, serif',
    letterSpacing: '0.5px',
    fontWeight: 'bold',
  },
  successTitle: {
    textAlign: 'center',
    fontSize: '26px',
    fontWeight: 'normal',
    color: CREAM,
    margin: '0 0 8px',
  },
  successSub: {
    textAlign: 'center',
    color: MUTED,
    margin: '0 0 24px',
  },
}
