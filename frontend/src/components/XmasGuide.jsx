import { useState } from 'react'

const SECTIONS = [
  {
    title: 'What is it?',
    body: (
      <>
        Dobie's Xmas Proggy is the digital version of the family gift-exchange board. It keeps
        track of who brought what gift, who it is for, and helps run the drawing with a little
        extra chaos (in a good way).
      </>
    ),
  },
  {
    title: 'Create an event',
    body: (
      <>
        Go to <strong>Admin</strong>, click <strong>Create Event</strong>, and give it a name and a
        room code. Save it, then use the same page to set the number of lottery tickets and upload
        an optional reveal sound.
      </>
    ),
  },
  {
    title: 'Add gifts',
    body: (
      <>
        From the admin page choose <strong>Gift Entry</strong>. For each gift add the recipient,
        giver, description, and optional photo. Turn on <strong>Secret Santa</strong> to hide the
        giver during the reveal.
      </>
    ),
  },
  {
    title: 'Host on the TV',
    body: (
      <>
        Open <strong>proggy.wicky.tv/display</strong> on the big screen, pick the event, and click
        <strong>START PARTY</strong> if the event is still in draft. The display will show the
        current gift details after each roll.
      </>
    ),
  },
  {
    title: 'Guests join',
    body: (
      <>
        Guests visit <strong>proggy.wicky.tv</strong> on their phones and enter the room code shown
        on the TV. They can watch the draw happen in real time.
      </>
    ),
  },
  {
    title: 'Running the party',
    body: (
      <>
        Click <strong>ROLL</strong>. The recipient name flies across the screen in Dad Mode, then the
        gift details appear. Repeat until every gift is opened.
      </>
    ),
  },
  {
    title: 'Lottery tickets',
    body: (
      <>
        Admin can seed a set number of lottery tickets before the party. As gifts are opened, some
        draws will also award a ticket. The host screen shows how many tickets remain.
      </>
    ),
  },
  {
    title: 'Dad Mode toggles',
    body: (
      <>
        <strong>Dad Roll</strong> (default on) uses the retro ASCII animation as the roll itself.{' '}
        <strong>Auto Dad</strong> plays the animation after the regular roll. Use the buttons in the
        top-right to switch them on or off.
      </>
    ),
  },
  {
    title: 'Reset an event',
    body: (
      <>
        In the admin panel, <strong>Reset Event</strong> clears all draws and lottery tickets and
        returns the event to Draft. Use it to practice or start over.
      </>
    ),
  },
  {
    title: 'Tips',
    body: (
      <ul style={{ margin: 0, paddingLeft: '1.2rem' }}>
        <li>Test the host display before the party starts.</li>
        <li>Set the event to running or open before guests join.</li>
        <li>Hard refresh (Ctrl+Shift+R / Cmd+Shift+R) if something looks stale.</li>
      </ul>
    ),
  },
]

export default function XmasGuide() {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        style={styles.btn}
        title="Open guide"
        aria-label="Open guide"
      >
        ?
      </button>
      {open && (
        <div style={styles.overlay} onClick={() => setOpen(false)}>
          <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div style={styles.header}>
              <h2 style={styles.title}>How to use the Proggy</h2>
              <button type="button" onClick={() => setOpen(false)} style={styles.close}>
                ×
              </button>
            </div>
            <div style={styles.body}>
              {SECTIONS.map((section) => (
                <div key={section.title} style={styles.section}>
                  <h3 style={styles.sectionTitle}>{section.title}</h3>
                  <p style={styles.text}>{section.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  )
}

const styles = {
  btn: {
    width: '36px',
    height: '36px',
    borderRadius: '50%',
    border: '1px solid rgba(255,255,255,0.3)',
    background: 'rgba(255,255,255,0.1)',
    color: '#fff',
    fontSize: '20px',
    fontWeight: 700,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    lineHeight: 1,
  },
  overlay: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(0,0,0,0.7)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
    padding: '16px',
  },
  modal: {
    background: '#1a1a2e',
    color: '#fff',
    borderRadius: '12px',
    maxWidth: '640px',
    width: '100%',
    maxHeight: '80vh',
    display: 'flex',
    flexDirection: 'column',
    boxShadow: '0 20px 60px rgba(0,0,0,0.5)',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '16px 20px',
    borderBottom: '1px solid rgba(255,255,255,0.1)',
  },
  title: {
    margin: 0,
    fontSize: '1.25rem',
  },
  close: {
    background: 'transparent',
    border: 'none',
    color: '#fff',
    fontSize: '28px',
    cursor: 'pointer',
    lineHeight: 1,
  },
  body: {
    overflowY: 'auto',
    padding: '20px',
  },
  section: {
    marginBottom: '18px',
  },
  sectionTitle: {
    margin: '0 0 8px',
    fontSize: '1rem',
    color: '#66ff99',
  },
  text: {
    margin: 0,
    fontSize: '0.95rem',
    lineHeight: 1.5,
    color: 'rgba(255,255,255,0.9)',
  },
}
