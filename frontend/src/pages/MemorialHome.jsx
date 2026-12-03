import { Link } from 'react-router-dom'

const GALLERY_URL = 'https://photos.wicky.tv/share/hgq1yl0psvP6t5Uw1hd1Fn9k1b3IYLmilSJxBZlCZVbX_9drvVnWlaO5Iv_-weRA8tE'

export default function MemorialHome() {
  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <div style={styles.icon}>✦</div>
        <h1 style={styles.title}>Brett Alan Dobie</h1>
        <p style={styles.nickname}>“Waybad”</p>
        <p style={styles.sub}>
          A place to remember Brett, share memories, and celebrate his life.
        </p>

        <div style={styles.links}>
          <Link to="/memorial" style={styles.linkCard}>
            <span style={styles.linkIcon}>✎</span>
            <span style={styles.linkTitle}>Share a memory</span>
            <span style={styles.linkSub}>Write a message or upload a photo</span>
          </Link>

          <a href={GALLERY_URL} target="_blank" rel="noreferrer" style={styles.linkCard}>
            <span style={styles.linkIcon}>🖼</span>
            <span style={styles.linkTitle}>Photo gallery</span>
            <span style={styles.linkSub}>View photos on Immich</span>
          </a>

          <Link to="/memorial/display" style={styles.linkCard}>
            <span style={styles.linkIcon}>▶</span>
            <span style={styles.linkTitle}>Message display</span>
            <span style={styles.linkSub}>Open the fullscreen message loop</span>
          </Link>
        </div>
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
    padding: '48px 32px',
    maxWidth: '520px',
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
    margin: '0 0 16px',
  },
  sub: {
    fontSize: '15px',
    color: MUTED,
    margin: '0 0 32px',
    lineHeight: '1.5',
  },
  links: {
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
  },
  linkCard: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '20px',
    border: `1px solid ${ORANGE_DIM}`,
    borderRadius: '12px',
    background: 'rgba(255,255,255,0.03)',
    textDecoration: 'none',
    color: CREAM,
    transition: 'background 0.2s, border-color 0.2s',
  },
  linkIcon: {
    fontSize: '24px',
    marginBottom: '6px',
  },
  linkTitle: {
    fontSize: '18px',
    fontWeight: 'bold',
    marginBottom: '4px',
  },
  linkSub: {
    fontSize: '13px',
    color: MUTED,
  },
}
