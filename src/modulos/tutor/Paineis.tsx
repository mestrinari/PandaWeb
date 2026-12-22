export function Section({
  title,
  note,
  children,
  className = "",
}: {
  title: string
  note?: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <section className={`t-card ${className}`}>
      <header>
        <div>
          <h3>{title}</h3>
          {note && <p>{note}</p>}
        </div>
        <i className="card-leaf" />
      </header>
      {children}
    </section>
  )
}

export function Waveform() {
  return (
    <div className="forest-wave">
      <div>
        {Array.from({ length: 84 }).map((_, i) => (
          <i
            key={i}
            style={{ height: `${14 + ((i * 17) % 42)}px` }}
          />
        ))}
      </div>
      <span style={{ left: "18%" }} />
      <span style={{ left: "62%" }} />
      <b>Trecho de estudo · 00:24</b>
    </div>
  )
}
