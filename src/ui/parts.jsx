import { useKeys } from './hooks'

const PATHS = {
  play: 'M8 5.5v13l10.5-6.5z',
  pause: 'M8 5.5h3v13H8zM13.5 5.5h3v13h-3z',
  next: 'M7 6v12l8-6zM16 6h2v12h-2z',
  prev: 'M17 6v12l-8-6zM6 6h2v12H6z',
}
const LINES = {
  restart: 'M5 5v5h5M5.6 10A7 7 0 1 1 5 14',
  shuffle: 'M4 7h3c5 0 5 10 10 10h3M17 14l3 3-3 3M4 17h3c1.7 0 2.8-1.1 3.7-2.7M13.5 9.5C14.4 8 15.5 7 17 7h3M17 4l3 3-3 3',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  help: 'M9 9a3 3 0 1 1 4.2 2.7c-.8.4-1.2 1-1.2 2M12 17.5v.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  close: 'M6 6l12 12M18 6L6 18',
  minus: 'M6 12h12',
  plus: 'M6 12h12M12 6v12',
  machine: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1',
  attack: 'M7 11V8a5 5 0 0 1 9.6-2M5 11h14v10H5zM12 15v2',
}

export function Icon({ name, size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="icon">
      {PATHS[name] ? (
        <path d={PATHS[name]} fill="currentColor" />
      ) : (
        <path d={LINES[name]} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  )
}

export const IconButton = ({ icon, label, className = '', ...props }) => (
  <button type="button" className={`ibtn ${className}`} aria-label={label} title={label} {...props}>
    <Icon name={icon} />
  </button>
)

/** Small exclusive choice, exposed as toggle buttons. */
export function Segmented({ label, value, options, onChange, className = '' }) {
  return (
    <div className={`seg ${className}`} role="group" aria-label={label}>
      {options.map(([id, text, icon]) => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}>
          {icon ? <Icon name={icon} size={16} /> : null}
          <span>{text}</span>
        </button>
      ))}
    </div>
  )
}

export function Stepper({ label, value, onStep, disabled }) {
  return (
    <div className="stepper" role="group" aria-label={label}>
      <IconButton icon="minus" label={`${label} down`} onClick={() => onStep(-1)} disabled={disabled} />
      <span className="stepper__value">
        <small>{label}</small>
        <b>{value}</b>
      </span>
      <IconButton icon="plus" label={`${label} up`} onClick={() => onStep(1)} disabled={disabled} />
    </div>
  )
}

export const Range = ({ label, value, display, ...props }) => (
  <label className="range">
    <span>
      {label} <b>{display ?? value}</b>
    </span>
    <input type="range" value={value} {...props} />
  </label>
)

const SPEEDS = [0.5, 1, 2, 4]

export function Transport({ player, label = 'Step' }) {
  useKeys((e) => {
    if (e.key === ' ') player.toggle()
    else if (e.key === 'ArrowRight') player.next()
    else if (e.key === 'ArrowLeft') player.prev()
    else if (e.key.toLowerCase() === 'r') player.restart()
    else return
    e.preventDefault()
  })
  const { i, last, playing, speed } = player
  return (
    <div className="transport" role="group" aria-label="Playback">
      <IconButton icon="restart" label="Restart (R)" onClick={player.restart} className="transport__restart" />
      <IconButton icon="prev" label="Step back (left arrow)" onClick={player.prev} disabled={i === 0} />
      <IconButton
        icon={playing ? 'pause' : 'play'}
        label={playing ? 'Pause (space)' : 'Play (space)'}
        className="ibtn--main"
        onClick={player.toggle}
      />
      <IconButton icon="next" label="Step forward (right arrow)" onClick={player.next} disabled={i === last} />
      <input
        type="range"
        className="scrub"
        aria-label={label}
        aria-valuetext={`${label} ${i} of ${last}`}
        min={0}
        max={last}
        value={i}
        style={{ '--p': `${last ? (i / last) * 100 : 0}%` }}
        onChange={(e) => player.go(Number(e.target.value))}
      />
      <button
        type="button"
        className="speed"
        aria-label={`Speed ${speed} times. Change speed`}
        onClick={() => player.setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length])}
      >
        {speed}×
      </button>
    </div>
  )
}

/** One line saying what the machine is doing. Announced only when the visitor steps by hand. */
export const Caption = ({ live = true, children }) => (
  <p className="caption" aria-live={live ? 'polite' : 'off'}>
    {children}
  </p>
)

export function MessageField({ label, value, onChange, max = 28, ...props }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input
        value={value}
        maxLength={max}
        spellCheck="false"
        autoComplete="off"
        autoCapitalize="characters"
        onChange={(e) => onChange(e.target.value.toUpperCase())}
        {...props}
      />
    </label>
  )
}

/** Bold markers (**text**) in the lesson copy. */
export const Rich = ({ text }) =>
  String(text)
    .split(/\*\*([^*]+)\*\*/)
    .map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part))
