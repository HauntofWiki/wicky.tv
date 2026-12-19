const QR_URL = 'https://waybad.wicky.tv'

export default function MemorialPrintQR() {
  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <div style={styles.icon}>✦</div>
        <h1 style={styles.title}>Brett Alan Dobie</h1>
        <p style={styles.nickname}>“Waybad”</p>
        <p style={styles.sub}>Scan to share a memory, prayer, or photo</p>

        <img
          src={`https://api.qrserver.com/v1/create-qr-code/?size=512x512&color=e87722&bgcolor=0f0f0f&margin=12&data=${encodeURIComponent(QR_URL)}`}
          style={styles.qr}
          alt="QR code"
        />

        <p style={styles.url}>{QR_URL}</p>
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
    background: 'radial-gradient(ellipse at center, #1a1512 0%, #0a0909 70%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '40px',
    fontFamily: 'Georgia, serif',
  },
  card: {
    background: '#111111',
    border: `1px solid ${ORANGE_DIM}`,
    borderTop: `4px solid ${ORANGE}`,
    borderRadius: '16px',
    padding: '48px',
    maxWidth: '560px',
    width: '100%',
    color: CREAM,
    boxShadow: '0 12px 40px rgba(0,0,0,0.5)',
    textAlign: 'center',
  },
  icon: {
    fontSize: '40px',
    marginBottom: '12px',
    color: ORANGE,
  },
  title: {
    fontSize: '32px',
    fontWeight: 'normal',
    margin: '0 0 4px',
    color: CREAM,
  },
  nickname: {
    fontSize: '18px',
    color: ORANGE,
    fontStyle: 'italic',
    margin: '0 0 20px',
  },
  sub: {
    fontSize: '18px',
    color: MUTED,
    margin: '0 0 32px',
  },
  qr: {
    width: '100%',
    maxWidth: '400px',
    height: 'auto',
    borderRadius: '8px',
    display: 'block',
    margin: '0 auto 24px',
  },
  url: {
    fontSize: '22px',
    fontFamily: 'monospace',
    letterSpacing: '1px',
    color: CREAM,
    wordBreak: 'break-all',
  },
}
