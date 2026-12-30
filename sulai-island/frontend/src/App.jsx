import React, { Component, useCallback, useEffect, useState } from 'react'
import IslandCanvas from './Scene.jsx'
import { profile, projects, skillGroups, journey } from './data.js'
import { world } from './world.js'
import { unlock, setMusic, setSfx, blip } from './audio.js'

const API = (import.meta.env.VITE_API_URL || 'http://localhost:8080').replace(/\/$/, '')

const NAV = [
  { id: 'home', label: 'Home' },
  { id: 'about', label: 'About' },
  { id: 'skills', label: 'Skills' },
  { id: 'projects', label: 'Projects' },
  { id: 'journey', label: 'Experience' },
  { id: 'contact', label: 'Contact' },
]

const QUALITIES = [
  { id: 'high', label: 'Ultra' },
  { id: 'balanced', label: 'Bal' },
  { id: 'low', label: 'Eco' },
]

/* ---------- WebGL Fallback Boundary ---------- */
class SceneErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: false }
  }
  static getDerivedStateFromError() {
    return { error: true }
  }
  render() {
    if (this.state.error) {
      return (
        <div className="fallback">
          <h2>3D view unavailable</h2>
          <p>Your device or browser could not initialize WebGL. You can still browse all portfolio sections using the navigation bar above.</p>
        </div>
      )
    }
    return this.props.children
  }
}

/* ---------- Portfolio Panels ---------- */
function AboutPanel() {
  return (
    <>
      <div className="eyebrow">About · Cliffside Villa</div>
      <div className="profile-card">
        <div className="monogram" aria-hidden="true">SA</div>
        <div>
          <h2>{profile.name}</h2>
          <p className="muted">{profile.role}</p>
        </div>
      </div>

      <div className="edu-box">
        <span className="edu-label">Education</span>
        <p className="small">{profile.school}</p>
      </div>

      {profile.about.map((t, i) => (
        <p key={i}>{t}</p>
      ))}

      <h3>What I bring</h3>
      <ul className="plain">
        {profile.strengths.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>

      <div className="links">
        <a href={profile.github} target="_blank" rel="noreferrer">GitHub ↗</a>
        <a href={profile.linkedin} target="_blank" rel="noreferrer">LinkedIn ↗</a>
      </div>
    </>
  )
}

function ProjectDetail({ project, onBack }) {
  const landmarkName =
    project.id === 'travel'
      ? 'Cove Aviation Pavilion'
      : project.id === 'employee'
        ? 'Executive Atrium'
        : 'Botanical Conservatory'
  return (
    <>
      {onBack && (
        <button className="back" onClick={onBack}>← All projects</button>
      )}
      <div className="eyebrow">Project · {landmarkName}</div>
      <h2>{project.name}</h2>
      <p className="muted">{project.kind}</p>
      <p>{project.summary}</p>
      <h3>Technologies</h3>
      <div className="tags">
        {project.tech.map((t) => (
          <span key={t} className="tag-mono">{t}</span>
        ))}
      </div>
      {project.link && (
        <div className="links">
          <a href={project.link} target="_blank" rel="noreferrer">View project ↗</a>
        </div>
      )}
    </>
  )
}

function ProjectsPanel({ onPick }) {
  return (
    <>
      <div className="eyebrow">Projects · Island Pavilions</div>
      <h2>Projects</h2>
      <p className="muted">Each architectural pavilion across the island represents a build. Select one to fly closer.</p>
      <div className="stack">
        {projects.map((p) => (
          <button key={p.id} className="card-btn" onClick={() => onPick(p.id)}>
            <strong>{p.name}</strong>
            <span>{p.kind}</span>
            <span className="tags">
              {p.tech.slice(0, 4).map((t) => (
                <span key={t} className="tag-mono">{t}</span>
              ))}
            </span>
          </button>
        ))}
      </div>
    </>
  )
}

function SkillsPanel() {
  return (
    <>
      <div className="eyebrow">Skills · Ridge Tech Observatory</div>
      <h2>Skills</h2>
      <p className="muted">Core languages, frameworks, and tools powering the observatory.</p>
      {skillGroups.map((g) => (
        <div key={g.group} className="group">
          <h3>{g.group}</h3>
          <div className="tags">
            {g.items.map((s) => (
              <span key={s} className="tag-mono">{s}</span>
            ))}
          </div>
        </div>
      ))}
    </>
  )
}

function JourneyPanel({ focus }) {
  const internship = journey.filter((j) => j.id === 'thiranex')
  const certs = journey.filter((j) => j.id !== 'thiranex')
  return (
    <>
      <div className="eyebrow">Experience & Education · East Islet</div>
      <h2>Experience &amp; Education</h2>
      <p className="muted">Connected across the boardwalk bridge on the east coral islet.</p>

      <h3>Experience</h3>
      <div className="timeline">
        {internship.map((j) => (
          <div key={j.id} className={'t-item' + (focus === j.id ? ' focus' : '')}>
            <h4>{j.title}</h4>
            <p className="small">{j.org}</p>
            <p>{j.text}</p>
          </div>
        ))}
      </div>

      <h3>Education &amp; Certifications</h3>
      <div className="timeline">
        <div className="t-item">
          <h4>B.E. Computer Science &amp; Engineering</h4>
          <p className="small">Sri Krishna College of Engineering and Technology (SKCET) · Third year</p>
        </div>
        {certs.map((j) => (
          <div key={j.id} className={'t-item' + (focus === j.id ? ' focus' : '')}>
            <h4>{j.title}</h4>
            <p className="small">{j.org}</p>
            <p>{j.text}</p>
          </div>
        ))}
      </div>
    </>
  )
}

function ContactPanel() {
  const [f, setF] = useState({ name: '', email: '', message: '' })
  const [state, setState] = useState({ s: 'idle', msg: '' })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setState({ s: 'sending', msg: '' })
    try {
      const res = await fetch(`${API}/api/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(f),
      })
      if (res.ok) {
        setState({ s: 'sent', msg: '' })
        setF({ name: '', email: '', message: '' })
        blip('open')
      } else {
        const data = await res.json().catch(() => ({}))
        setState({ s: 'error', msg: data.error || 'Something went wrong. Please try again.' })
      }
    } catch {
      setState({
        s: 'error',
        msg: 'Couldn’t reach the server. Please try again in a moment, or message me on LinkedIn.',
      })
    }
  }

  return (
    <>
      <div className="eyebrow">Contact · Harbor Dock &amp; Yacht</div>
      <h2>Contact</h2>
      <p className="muted">Have an idea or an opportunity? Send a message and I’ll get back to you.</p>
      {state.s === 'sent' ? (
        <p className="ok" role="status">Message sent. Thank you, I’ll reply soon.</p>
      ) : (
        <form onSubmit={submit} className="form">
          <label>
            Your name
            <input value={f.name} onChange={set('name')} maxLength={80} required autoComplete="name" />
          </label>
          <label>
            Your email
            <input type="email" value={f.email} onChange={set('email')} maxLength={120} required autoComplete="email" />
          </label>
          <label>
            Message
            <textarea value={f.message} onChange={set('message')} maxLength={2000} rows={5} required />
          </label>
          {state.s === 'error' && <p className="err" role="alert">{state.msg}</p>}
          <button className="primary" disabled={state.s === 'sending'}>
            {state.s === 'sending' ? 'Sending…' : 'Send message'}
          </button>
        </form>
      )}
      <div className="links">
        <a href={profile.github} target="_blank" rel="noreferrer">GitHub ↗</a>
        <a href={profile.linkedin} target="_blank" rel="noreferrer">LinkedIn ↗</a>
      </div>
    </>
  )
}

/* ---------- Main Application ---------- */
export default function App() {
  const [view, setView] = useState('home')
  const [panel, setPanel] = useState(null)
  const [ready, setReady] = useState(false)
  const [introDone, setIntroDone] = useState(false)
  const [music, setMusicOn] = useState(true)
  const [sfx, setSfxOn] = useState(true)
  const [showLabels, setShowLabels] = useState(true)
  const [resetTick, setResetTick] = useState(0)
  const [time, setTime] = useState(0.22)
  const [quality, setQuality] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'balanced' : 'high',
  )

  useEffect(() => {
    const go = () => unlock()
    window.addEventListener('pointerdown', go, { once: true })
    return () => window.removeEventListener('pointerdown', go)
  }, [])

  // Escape key closes open panel and smoothly returns to the aerial Home overview
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && panel) {
        blip('close')
        setPanel(null)
        setView('home')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [panel])

  // Shift + Scroll adjusts time of day smoothly without interrupting camera zoom
  const onWheel = useCallback((e) => {
    if (!e.shiftKey) return
    world.target += e.deltaY * 0.0004
    setTime((((world.target % 1) + 1) % 1))
  }, [])

  const goNav = (id) => {
    if (!introDone) return
    blip('click')
    setView(id)
    if (id === 'home') {
      setPanel(null)
      setResetTick((t) => t + 1)
    } else {
      setPanel({ type: id, id: null })
    }
  }

  const onSelect = useCallback(
    (sel) => {
      if (!introDone) return
      blip('open')
      if (sel.type === 'project') {
        setView(sel.id)
        setPanel({ type: 'project', id: sel.id })
      } else {
        setView(sel.type)
        setPanel(sel)
      }
    },
    [introDone],
  )

  const close = () => {
    blip('close')
    setPanel(null)
    setView('home')
  }

  const pickProject = (id) => {
    blip('open')
    setView(id)
    setPanel({ type: 'project', id })
  }

  const setT = (v) => {
    world.target = v
    setTime(v)
  }

  const project = panel?.type === 'project' ? projects.find((p) => p.id === panel.id) : null
  const sunLabel =
    time < 0.08 || time > 0.92
      ? 'Sunrise'
      : time < 0.36
        ? 'Morning'
        : time < 0.48
          ? 'Afternoon'
          : time < 0.58
            ? 'Sunset'
            : 'Night'

  return (
    <div className="app">
      <div className="stage" onWheel={onWheel}>
        <SceneErrorBoundary>
          <IslandCanvas
            view={view}
            resetTick={resetTick}
            quality={quality}
            showLabels={introDone && showLabels}
            onSelect={onSelect}
            onReady={() => setReady(true)}
            onIntroDone={() => setIntroDone(true)}
          />
        </SceneErrorBoundary>
      </div>

      {/* Elegant Coastal Loading Overlay */}
      <div className={'loading' + (ready ? ' hide' : '')} role="status" aria-hidden={ready}>
        <div className="loader-card">
          <div className="loader-mark">S</div>
          <p className="loader-title">{profile.short}&rsquo;s Private Island</p>
          <div className="loader-bar"><span /></div>
          <p className="loader-sub">Rendering ocean, rainforest &amp; architecture</p>
        </div>
      </div>

      {/* Minimal Hero Title Overlay */}
      <header className={'hero' + (introDone && view === 'home' && !panel ? ' show' : '')}>
        <p className="hero-name">{profile.name}</p>
        <h1>{profile.tagline}</h1>
        <p className="hero-sub">
          {profile.role} · Drag to orbit, scroll to zoom, click any island landmark to explore.
        </p>
      </header>

      {/* Top Glass Navigation Pill */}
      <nav className={'pill' + (introDone ? ' show' : '')} aria-label="Island sections">
        {NAV.map((n) => (
          <button
            key={n.id}
            className={view === n.id || (n.id === 'projects' && projects.some((p) => p.id === view)) ? 'on' : ''}
            onClick={() => goNav(n.id)}
          >
            {n.label}
          </button>
        ))}
      </nav>

      {/* Slide-out Glassmorphism Portfolio Drawer */}
      <aside className={'panel' + (panel ? ' open' : '')} aria-hidden={!panel}>
        <button className="close" onClick={close} aria-label="Close panel">✕ Close</button>
        <div className="panel-body">
          {panel?.type === 'about' && <AboutPanel />}
          {panel?.type === 'skills' && <SkillsPanel />}
          {panel?.type === 'journey' && <JourneyPanel focus={panel.id} />}
          {panel?.type === 'contact' && <ContactPanel />}
          {panel?.type === 'projects' && <ProjectsPanel onPick={pickProject} />}
          {project && (
            <ProjectDetail
              project={project}
              onBack={() => {
                setView('projects')
                setPanel({ type: 'projects' })
              }}
            />
          )}
        </div>
      </aside>

      {/* Bottom Minimal HUD */}
      <div className={'hud' + (introDone ? ' show' : '')}>
        <label className="sun">
          <div className="sun-head">
            <span>Sun</span>
            <strong>{sunLabel}</strong>
          </div>
          <input
            type="range"
            min="0"
            max="1"
            step="0.005"
            value={((time % 1) + 1) % 1}
            onChange={(e) => setT(parseFloat(e.target.value))}
            aria-label="Time of day"
          />
        </label>

        <div className="toggles">
          <div className="qual" role="group" aria-label="Graphics quality">
            {QUALITIES.map((q) => (
              <button
                key={q.id}
                className={quality === q.id ? 'on' : ''}
                onClick={() => {
                  world.quality = q.id
                  setQuality(q.id)
                  blip('click')
                }}
              >
                {q.label}
              </button>
            ))}
          </div>

          <button
            onClick={() => {
              blip('click')
              setPanel(null)
              setView('home')
              setResetTick((t) => t + 1)
            }}
            title="Reset aerial view"
          >
            Reset
          </button>

          <button
            className={showLabels ? 'on' : ''}
            aria-pressed={showLabels}
            onClick={() => {
              setShowLabels(!showLabels)
              blip('click')
            }}
          >
            Pins
          </button>

          <button
            className={music ? 'on' : ''}
            aria-pressed={music}
            onClick={() => {
              setMusicOn(!music)
              setMusic(!music)
            }}
          >
            Music
          </button>

          <button
            className={sfx ? 'on' : ''}
            aria-pressed={sfx}
            onClick={() => {
              setSfxOn(!sfx)
              setSfx(!sfx)
            }}
          >
            SFX
          </button>
        </div>
      </div>
    </div>
  )
}
