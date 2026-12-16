import { useMemo, useState } from "react";

type GlyphName = "guitar" | "tuner" | "chord" | "rhythm" | "structure" | "notes" | "xml" | "panda" | "lab" | "stems" | "mic" | "folder" | "play" | "stop" | "leaf" | "search" | "save" | "refresh" | "close";

const glyphs: Record<GlyphName, React.ReactNode> = {
  guitar: <><path d="M15 4c2.7-1.6 4.7-1.5 5.5-.7.8.8.9 2.8-.7 5.5l-3.6 3.6-3.6-3.6L15 4Z"/><path d="m13.6 10.2-4.1 4.1M8.4 13.2c-2.2-1.1-4.6-.8-5.7.9-1.3 2 .3 5.1 2.5 6.3 2.3 1.2 5.4-.4 6-2.7.5-1.7-.2-3.1-1.2-4.1"/><circle cx="7" cy="17" r="1.4"/></>,
  tuner: <><path d="M4 18a8 8 0 0 1 16 0"/><path d="m12 18 4-7"/><path d="M7 15h.01M17 15h.01M12 11h.01"/></>,
  chord: <><path d="M5 3v18M9 3v18M13 3v18M17 3v18M21 3v18"/><path d="M3 7h20M3 12h20M3 17h20"/><circle cx="9" cy="7" r="2"/><circle cx="13" cy="12" r="2"/><circle cx="17" cy="17" r="2"/></>,
  rhythm: <><path d="M5 4v16M11 8v12M17 3v17"/><path d="M3 15h4M9 12h4M15 8h4"/></>,
  structure: <><rect x="3" y="4" width="7" height="6" rx="1"/><rect x="14" y="4" width="7" height="6" rx="1"/><rect x="3" y="14" width="7" height="6" rx="1"/><rect x="14" y="14" width="7" height="6" rx="1"/><path d="M10 7h4M7 10v4M17 10v4"/></>,
  notes: <><path d="M9 18V5l10-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="16" cy="16" r="3"/></>,
  xml: <><path d="m8 5-5 7 5 7M16 5l5 7-5 7M14 3l-4 18"/></>,
  panda: <><circle cx="12" cy="13" r="8"/><circle cx="6" cy="5" r="3"/><circle cx="18" cy="5" r="3"/><ellipse cx="9" cy="12" rx="2" ry="2.7"/><ellipse cx="15" cy="12" rx="2" ry="2.7"/><path d="M9 17c2 1.4 4 1.4 6 0"/></>,
  lab: <><path d="M9 3h6M10 3v6l-6 10c-.6 1 .1 2 1.3 2h13.4c1.2 0 1.9-1 1.3-2L14 9V3"/><path d="M7 16h10M9 13h6"/></>,
  stems: <><path d="M5 4v16M10 7v10M15 2v20M20 6v12"/><circle cx="5" cy="9" r="2"/><circle cx="10" cy="13" r="2"/><circle cx="15" cy="7" r="2"/><circle cx="20" cy="15" r="2"/></>,
  mic: <><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"/></>,
  folder: <path d="M3 6h7l2 2h9v11H3V6Z"/>,
  play: <path d="m8 5 11 7-11 7V5Z"/>,
  stop: <rect x="6" y="6" width="12" height="12" rx="2"/>,
  leaf: <><path d="M20 4C10 4 4 10 4 20c8 0 14-6 16-16Z"/><path d="M5 19 16 8"/></>,
  search: <><circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/></>,
  save: <><path d="M4 3h14l2 2v16H4V3Z"/><path d="M8 3v6h8V3M8 21v-7h8v7"/></>,
  refresh: <><path d="M20 6v5h-5"/><path d="M19 11a8 8 0 1 0 .1 5"/></>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
};

function G({ name, size = 18 }: { name: GlyphName; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{glyphs[name]}</svg>;
}

function B({ children, primary = false, icon, onClick, className = "" }: { children: React.ReactNode; primary?: boolean; icon?: GlyphName; onClick?: () => void; className?: string }) {
  return <button className={`t-btn ${primary ? "primary" : ""} ${className}`} onClick={onClick}>{icon && <G name={icon} />}{children}</button>;
}

function F({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="t-field"><span>{label}</span>{children}</label>;
}

function Section({ title, note, children, className = "" }: { title: string; note?: string; children: React.ReactNode; className?: string }) {
  return <section className={`t-card ${className}`}><header><div><h3>{title}</h3>{note && <p>{note}</p>}</div><i className="card-leaf" /></header>{children}</section>;
}

const tabs: Array<[string, GlyphName, string]> = [
  ["Afinador", "tuner", "SwiftF0 + PESTO"],
  ["Acordes & Harmonia", "chord", "Chordino + BTC"],
  ["Ritmo", "rhythm", "Loops e estudo"],
  ["Estrutura", "structure", "Seções da música"],
  ["Transcrição", "notes", "Notas e partitura"],
  ["MusicXML", "xml", "Editor de código"],
  ["Tutor Panda", "panda", "Ollama + Piper"],
  ["Laboratório IA", "lab", "Runs e fusão"],
  ["Stems", "stems", "Demucs e mixagem"],
];

export default function MusicTutor({ onClose, panda }: { onClose: () => void; panda: string }) {
  const [tab, setTab] = useState("Afinador");
  const [recording, setRecording] = useState(false);
  const [ragOpen, setRagOpen] = useState(false);
  const [stemsOpen, setStemsOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [status, setStatus] = useState("Violão no colo, microfone pronto. Manda o primeiro acorde!");

  return <main className="tutor-shell">
    <section className="tutor-window">
      <header className="tutor-titlebar">
        <span className="tutor-logo"><G name="guitar" /></span>
        <div><strong>Panda · Tutor de Violão</strong><small>MusicTutor · estúdio na clareira</small></div>
        <span className="title-leaves">⌁ 〰</span>
        <div className="tutor-system"><i /> Motores acordados</div>
        <button>—</button><button>□</button><button className="close-window" onClick={onClose} aria-label="Fechar Tutor"><G name="close" /></button>
      </header>
      <TutorGlobalHeader recording={recording} setRecording={setRecording} setStatus={setStatus} openRag={() => setRagOpen(true)} />
      <div className="tutor-main">
        <nav className="tutor-nav" aria-label="Áreas do Tutor">
          <div className="nav-panda"><img src={panda} alt="" /><span>ESTÚDIO DO PANDA</span></div>
          {tabs.map(([name, icon, meta], i) => <button key={name} className={tab === name ? "active" : ""} onClick={() => setTab(name)}>
            <span className="nav-number">{i + 1}</span><span className="nav-icon"><G name={icon} /></span><span><strong>{name}</strong><small>{meta}</small></span>
          </button>)}
        </nav>
        <section className="tutor-workspace">
          <div className="workspace-greeting"><div><span className="t-kicker">TRILHA {String(tabs.findIndex((x) => x[0] === tab) + 1).padStart(2, "0")}</span><h1>{tab}</h1></div><div className="wood-chip">Modo Completo · take_07.wav</div></div>
          {tab === "Afinador" && <TunerTab setStatus={setStatus} />}
          {tab === "Acordes & Harmonia" && <HarmonyTab />}
          {tab === "Ritmo" && <RhythmTab openRename={() => setRenameOpen(true)} />}
          {tab === "Estrutura" && <StructureTab />}
          {tab === "Transcrição" && <TranscriptionTab />}
          {tab === "MusicXML" && <XmlTab />}
          {tab === "Tutor Panda" && <PandaTutorTab panda={panda} />}
          {tab === "Laboratório IA" && <LabTab />}
          {tab === "Stems" && <StemsTab openMixer={() => setStemsOpen(true)} />}
        </section>
      </div>
      <footer className="tutor-status"><span className="status-leaf"><G name="leaf" size={14} /></span><strong>Status</strong><span>{status}</span><div><b>44.1 kHz</b> · mono</div><div>CPU 18%</div></footer>
    </section>
    {ragOpen && <RagModal onClose={() => setRagOpen(false)} />}
    {stemsOpen && <MixerModal onClose={() => setStemsOpen(false)} />}
    {renameOpen && <RenameModal onClose={() => setRenameOpen(false)} />}
  </main>;
}

function TutorGlobalHeader({ recording, setRecording, setStatus, openRag }: { recording: boolean; setRecording: (v: boolean) => void; setStatus: (v: string) => void; openRag: () => void }) {
  return <section className="tutor-global">
    <div className="global-block input-block"><div className="block-title"><G name="mic" /><span><strong>Entrada de áudio</strong><small>44.1 kHz · Mono</small></span></div><div className="global-row"><select><option>Microfone · Realtek Audio</option><option>Interface USB · Input 1</option></select><button className="mini-action"><G name="refresh" /></button></div><div className="bamboo-meter"><span>Nível de entrada</span><i><b style={{ width: recording ? "74%" : "32%" }} /></i><em>{recording ? "-8 dB" : "-24 dB"}</em></div></div>
    <div className="global-block capture-block"><div className="block-title"><G name="guitar" /><span><strong>Captura & análise</strong><small>O ouvido biônico da floresta</small></span></div><div className="global-actions"><B icon={recording ? "stop" : "mic"} primary onClick={() => { setRecording(!recording); setStatus(recording ? "Take guardado. As folhas aprovaram." : "Gravando violão… sem pressão, só tem um panda ouvindo."); }}>{recording ? "Parar" : "Gravar Violão"}</B><B icon="folder">Abrir WAV</B><select><option>Completo (Tudo)</option><option>Somente Afinação</option><option>Somente Acordes</option><option>Transcrição (Basic Pitch)</option><option>Transcrição (Piano)</option></select><select><option>Corda: Auto</option><option>E2</option><option>A2</option><option>D3</option><option>G3</option><option>B3</option><option>E4</option></select><B onClick={() => setStatus("Análise completa: 6 cordas, 4 acordes e um riff suspeitamente bonito.")}>Analisar</B></div><div className="sub-actions"><button>Cancelar</button><button>Verificar Motores</button></div></div>
    <div className="global-block systems-block"><div className="block-title"><G name="rhythm" /><span><strong>Quantização & sistemas</strong><small>Arrumando as notas na estante</small></span></div><div className="global-row"><F label="Quantização"><select><option>Auto · piano 1/16</option><option>Desativada</option>{["1/1","1/2","1/4","1/8","1/16","1/32","1/64"].map(x => <option key={x}>{x}</option>)}</select></F><F label="Total de sistemas"><input defaultValue="12" /></F></div></div>
    <div className="global-block profile-block"><div className="block-title"><G name="leaf" /><span><strong>Perfil IA & RAG</strong><small>Memória musical do Panda</small></span></div><div className="global-row"><select><option>Meu violão aço · Sala</option><option>Violão nylon · Quarto</option></select><input placeholder="Nome do novo perfil IA" /></div><div className="global-actions"><B icon="save">Salvar perfil</B><B>Padrões IA</B><B primary onClick={openRag}>Base de Conhecimento (RAG)…</B></div></div>
  </section>;
}

function TunerTab({ setStatus }: { setStatus: (s: string) => void }) {
  const [live, setLive] = useState(false);
  return <div className="tab-grid tuner-grid">
    <Section title="Afinador ao vivo" note="SwiftF0 e PESTO votando juntos" className="tuner-stage">
      <div className="live-actions"><B primary icon={live ? "stop" : "play"} onClick={() => { setLive(!live); setStatus(live ? "Afinador descansando." : "Afinador ao vivo: toque uma corda e deixe vibrar."); }}>{live ? "Parar Afinador" : "Iniciar Afinador Ao Vivo"}</B><F label="Sensibilidade"><select><option>Equilibrada</option><option>Alta</option><option>Baixa</option></select></F></div>
      <div className="note-orbit"><span className="note-string">CORDA</span><strong>E</strong><em>Mi grave · E2</em><i className="orbit-leaf left" /><i className="orbit-leaf right" /></div>
      <div className="pitch-reading"><strong>82.31 <small>Hz</small></strong><span className="cent-value">− 3 <small>cents</small></span></div>
      <div className="cent-meter"><div className="cent-labels"><span>−50</span><span>−25</span><b>AFINADO</b><span>+25</span><span>+50</span></div><div className="cent-track"><i className="flat-zone" /><i className="sweet-zone" /><i className="sharp-zone" /><b style={{ left: "47%" }} /></div><div className="bamboo-ticks">{Array.from({ length: 21 }).map((_,i)=><i key={i} />)}</div></div>
      <div className="tuning-advice"><G name="leaf" /><div><strong>Quase lá, samurai das seis cordas.</strong><p>Aperte só um tiquinho. A nota está 3 cents abaixo.</p></div></div>
    </Section>
    <div className="side-stack">
      <Section title="Comparativo dos ouvidos" note="Os dois motores concordam — milagre!"><div className="engine-result"><span>SwiftF0</span><strong>82.29 Hz</strong><em>Conf. 96%</em></div><div className="engine-result"><span>PESTO</span><strong>82.34 Hz</strong><em>Conf. 94%</em></div><div className="agreement"><span>Convergência</span><b>98%</b><i><em style={{ width: "98%" }} /></i></div></Section>
      <Section title="Ação recomendada"><div className="action-badge">APERTAR A CORDA</div><p className="friendly-copy">Gire a tarraxa bem devagar. Seu vizinho nem vai perceber.</p><div className="octave-note">Oitava correta · nenhum duende harmônico detectado</div></Section>
      <details className="t-accordion"><summary>Parâmetros IA <span>Padrão</span></summary><div className="accordion-body"><div className="preset-row"><button className="active">Padrão</button><button>Baixo</button><button>Ambiente ruidoso</button></div><F label="Janela de análise"><input type="range" defaultValue="54" /></F></div></details>
    </div>
  </div>;
}

function HarmonyTab() {
  return <div className="tab-stack"><div className="summary-strip"><div><small>TONALIDADE ESTIMADA</small><strong>Sol maior</strong><span>G · 86% de confiança</span></div><div><small>ACORDES ENCONTRADOS</small><strong>4</strong><span>em 8 compassos</span></div><div><small>CLIMA DO RIFF</small><strong>Ensolarado</strong><span>com uma nuvem em Em</span></div></div>
    <Section title="Sequência de acordes" note="A floresta ouviu isso aqui"><div className="chord-timeline">{["G","D","Em","C","G","D","C","G"].map((c,i)=><div key={i} className={i===2?"minor":""}><small>{i+1}</small><strong>{c}</strong><span>{i===2?"2.1 s":"1.8 s"}</span></div>)}</div></Section>
    <div className="two-cards"><Section title="Comparativo bruto"><table className="soft-table"><thead><tr><th>Trecho</th><th>Chordino</th><th>BTC-170</th><th>Acordo</th></tr></thead><tbody>{[["00:00–03","G","G","98%"],["00:03–06","D","D/F#","72%"],["00:06–09","Em","Em7","81%"],["00:09–12","C","C","96%"]].map(r=><tr key={r[0]}>{r.map(x=><td key={x}>{x}</td>)}</tr>)}</tbody></table></Section><details className="t-accordion harmony-params"><summary>Parâmetros IA <span>Equilibrado</span></summary><div className="accordion-body"><F label="Suavização temporal"><input type="range" defaultValue="62" /></F><F label="Vocabulário"><select><option>Maior + menor + tétrades</option></select></F></div></details></div>
  </div>;
}

function RhythmTab({ openRename }: { openRename: () => void }) {
  return <div className="tab-stack">
    <div className="rhythm-toolbar"><B primary>Analisar ritmo</B><div className="seg-control"><button className="active">Áudio direto</button><button>Percussão HPSS</button></div><B>Escolher checkpoint</B><B>Verificar</B><B>Verificar ambiente</B><span /><B>Guia de cliques</B><B>JSON</B></div>
    <div className="rhythm-layout"><Section title="Prévia & loop de estudo" note="O metrônomo agora é seu amigo. Mais ou menos."><div className="transport"><button className="big-play"><G name="play" /></button><div><strong>take_07.wav</strong><span>01:42 · 96 BPM · 4/4</span></div><B>Pausar</B><B icon="stop">Parar</B><button className="bookmark">Marcar início aqui</button><button className="bookmark">Marcar fim aqui</button></div><Waveform /><div className="loop-sliders"><F label="Início · 00:18"><input type="range" defaultValue="18" /></F><F label="Fim · 00:42"><input type="range" defaultValue="62" /></F></div><div className="study-controls"><label><input type="checkbox" defaultChecked /> Repetir trecho</label><F label="Contagem inicial"><select><option>4 tempos</option></select></F><F label="Velocidade"><input type="range" defaultValue="85" /></F><F label="Cliques"><input type="range" defaultValue="62" /></F></div></Section>
    <div className="side-stack"><Section title="Ajustes de estudo"><div className="study-preset active"><span>Refrão sem tropeçar</span><small>00:18–00:42 · 85%</small></div><div className="study-preset"><span>Troca G → D</span><small>00:06–00:12 · 70%</small></div><div className="compact-actions"><button>Listar</button><button>Salvar</button><button>Carregar</button><button onClick={openRename}>Renomear…</button><button>Excluir…</button><button>Exportar/Importar</button></div></Section><Section title="BPM & compasso"><div className="global-row"><F label="BPM manual"><input defaultValue="96" /></F><F label="Compasso"><select><option>4/4</option><option>3/4</option><option>6/8</option></select></F></div><B>Medir loudness</B></Section></div></div>
    <details className="t-accordion"><summary>Beat This! / Onsets / Ruptures <span>3 motores ativos</span></summary><div className="accordion-body parameter-grid"><F label="Threshold"><input type="range" defaultValue="48" /></F><F label="Hop length"><select><option>512</option></select></F><F label="Min. intervalo"><input defaultValue="0.18 s" /></F></div></details>
    <Section title="Resultado por trecho"><div className="result-chips"><span>Intro · 94 BPM</span><span>Verso · 96 BPM</span><span>Refrão · 97 BPM</span><span>Ponte · 95 BPM</span></div></Section>
  </div>;
}

function Waveform() {
  return <div className="forest-wave"><div>{Array.from({ length: 84 }).map((_,i)=><i key={i} style={{height:`${14 + ((i*17)%42)}px`}} />)}</div><span style={{left:"18%"}} /><span style={{left:"62%"}} /><b>Trecho de estudo · 00:24</b></div>;
}

function StructureTab() {
  const sections = [["Intro","00:00–00:12","A"],["Verso 1","00:12–00:36","B"],["Refrão","00:36–00:58","C"],["Verso 2","00:58–01:18","B"],["Final","01:18–01:42","D"]];
  return <div className="tab-stack"><div className="rhythm-toolbar"><B primary>Detectar seções</B><B>Exportar marcadores do Audacity…</B><B icon="play">Ouvir seção</B><B>Preparar loop</B><B>Praticar com cliques</B><B icon="stop">Parar seção</B></div><div className="structure-layout"><Section title="Seções estimadas do áudio" note="O mapa da trilha pela floresta">{sections.map((s,i)=><div className={`section-row ${i===2?"active":""}`} key={s[0]}><span className="section-color" /><b>{s[2]}</b><div><strong>{s[0]}</strong><small>{s[1]}</small></div><em>{i===2?"Tocando":"Ouvir"}</em></div>)}<div className="group-nav"><B>← Anterior</B><span>Grupo C · 1 de 1</span><B>Próxima →</B></div></Section><Section title="Mapa da música"><div className="song-map">{sections.map((s,i)=><div key={s[0]} style={{flex:i===2?1.4:1}}><span>{s[2]}</span><small>{s[0]}</small></div>)}</div><Waveform /></Section></div><details className="t-accordion"><summary>MSAF Foote <span>Configuração padrão</span></summary><div className="accordion-body parameter-grid"><F label="Kernel"><input defaultValue="64" /></F><F label="Métrica"><select><option>Cosine</option></select></F></div></details></div>;
}

function TranscriptionTab() {
  return <div className="tab-stack transcription-view"><div className="summary-strip compact"><div><small>NOTAS</small><strong>128</strong><span>4 vozes</span></div><div><small>DURAÇÃO</small><strong>01:42</strong><span>12 sistemas</span></div><div><small>QUANTIZAÇÃO</small><strong>1/16</strong><span>automática</span></div></div><div className="rhythm-toolbar wrap"><B>Adicionar nota</B><B>Adicionar pausa</B><B>Remover selecionadas</B><B>Desfazer</B><B>Selecionar todas</B><B primary>Aplicar edições</B><span/><B>JSON</B><B>MusicXML</B><B>Partitura .pdf</B></div><div className="score-config"><details className="t-accordion"><summary>Basic Pitch <span>Recolhido</span></summary></details><details className="t-accordion"><summary>Piano Note_pedal <span>Recolhido</span></summary></details><details className="t-accordion" open><summary>Configuração da partitura PDF <span>Pronta para imprimir</span></summary><div className="accordion-body score-fields"><F label="Título"><input defaultValue="Riff da Clareira" /></F><F label="Autor"><input defaultValue="Panda & Eu" /></F><F label="Instrumento"><select><option>Violão</option></select></F><label><input type="checkbox" defaultChecked /> Exibir acordes</label><F label="Início"><input defaultValue="1" /></F><F label="Compassos/sistema"><input defaultValue="4" /></F><F label="Sistemas/página"><input defaultValue="3" /></F></div></details></div><div className="transcription-split"><Section title="Tabela editável de notas"><div className="table-scroll"><table className="note-table"><thead><tr>{["","Início","Fim","Pausa","Nota","MIDI","Amplitude","Velocidade","Voz","Pauta","Figura","Haste","Sistema"].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{Array.from({length:8}).map((_,i)=><tr key={i}><td><input type="checkbox" /></td><td>{(i*.5).toFixed(2)}</td><td>{(i*.5+.46).toFixed(2)}</td><td>{i===5?"Sim":"Não"}</td><td>{["G3","B3","D4","G4","A3","—","C4","D4"][i]}</td><td>{[55,59,62,67,57,0,60,62][i]}</td><td>0.{72+i}</td><td>{70+i}</td><td>{i%2+1}</td><td>1</td><td>1/8</td><td>↑</td><td>{Math.floor(i/4)+1}</td></tr>)}</tbody></table></div></Section><Section title="Prévia da partitura PDF"><div className="score-paper"><h4>Riff da Clareira</h4><small>Panda & Eu · Violão</small>{Array.from({length:4}).map((_,i)=><div className="staff" key={i}><span>𝄞</span>{["●","♪","●","♫","●"].map((n,j)=><i key={j} style={{top:`${6+((i+j*3)%20)}px`}}>{n}</i>)}</div>)}</div></Section></div></div>;
}

function XmlTab() {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<score-partwise version="4.0">\n  <work><work-title>Riff da Clareira</work-title></work>\n  <part-list>\n    <score-part id="P1"><part-name>Violão</part-name></score-part>\n  </part-list>\n  <part id="P1">\n    <measure number="1">\n      <attributes><divisions>4</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>\n      <note><pitch><step>G</step><octave>3</octave></pitch><duration>2</duration><type>eighth</type></note>\n    </measure>\n  </part>\n</score-partwise>`;
  return <div className="tab-stack"><div className="rhythm-toolbar"><B primary>Gerar da tabela</B><B>Validar XML</B><B icon="save">Exportar XML editado</B><span/><div className="validation-pill">XML válido · MusicXML 4.0</div></div><Section title="Editor MusicXML" note="Pode mexer. O Panda guardou uma cópia."><div className="code-shell"><div className="line-numbers">{Array.from({length:15}).map((_,i)=><span key={i}>{i+1}</span>)}</div><textarea defaultValue={xml} spellCheck={false} /></div></Section></div>;
}

function PandaTutorTab({ panda }: { panda: string }) {
  return <div className="tutor-panda-layout"><div className="side-stack"><Section title="Tutor Panda" note="Feedback honesto, porém fofo"><div className="panda-coach"><img src={panda} alt="Panda tutor" /><div><strong>Ouvi seu take!</strong><p>Tem coisa boa brotando aí. Vamos lapidar?</p></div></div><B primary className="full">Pedir Feedback ao Panda</B><div className="global-row"><F label="Região Piper"><select><option>pt_BR</option></select></F><F label="Modelo"><select><option>faber-medium</option></select></F></div><div className="global-actions"><B icon="play">Ouvir Panda</B><B icon="stop">Parar Voz</B></div></Section><Section title="RAG Musical"><F label="Modelo LLM"><select><option>qwen3:4b</option></select></F><F label="Embedding"><select><option>nomic-embed-text</option></select></F><div className="global-actions"><B>Listar Ollama</B><B>Indexar Vetores</B></div><label className="check-line"><input type="checkbox" defaultChecked /> Isolar na música atual</label></Section></div><div className="side-stack"><Section title="Pergunte à base musical"><textarea className="rag-question" defaultValue="Como posso deixar a troca de G para D mais limpa sem perder o ritmo?" /><B primary>Perguntar à Base (RAG)</B></Section><Section title="Feedback / Resposta do Panda" className="feedback-card"><div className="coach-answer"><p><strong>Seu ritmo está firme em 92% do trecho.</strong> A troca de G para D atrasa cerca de 80 ms porque o dedo anelar chega por último.</p><p>Experimente praticar apenas esses dois acordes a 70% da velocidade, mantendo o dedo indicador próximo da terceira corda. Faça quatro repetições e volte ao trecho completo.</p></div></Section><Section title="Fontes RAG Recuperadas"><div className="source-row"><span>01</span><div><strong>Trocas econômicas entre acordes abertos</strong><small>Guia pessoal · chunk 12 · similaridade 0.89</small></div><B>Ir ao trecho</B></div><div className="source-row"><span>02</span><div><strong>Exercícios de precisão rítmica</strong><small>Rotina de estudo · chunk 04 · similaridade 0.81</small></div><B>Ir ao trecho</B></div></Section></div></div>;
}

function LabTab() {
  return <div className="lab-layout"><Section title="Catálogo de Parâmetros e Impacto"><div className="catalog-filter"><G name="search" /><input placeholder="Filtrar motor, parâmetro ou impacto…" /></div><table className="soft-table"><thead><tr><th>Motor</th><th>Parâmetro</th><th>Valor</th><th>Impacto esperado</th></tr></thead><tbody>{[["SwiftF0","threshold","0.42","Mais notas suaves"],["Chordino","whitening","1.0","Acordes mais estáveis"],["Beat This!","tempo_hint","96","Menos saltos de BPM"],["Basic Pitch","onset","0.55","Ataques mais limpos"],["MSAF","kernel","64","Seções mais longas"]].map(r=><tr key={r[1]}>{r.map(x=><td key={x}>{x}</td>)}</tr>)}</tbody></table></Section><div className="run-fusion"><Section title="Runs para fusão" note="Escolha os melhores ou some a bagunça toda">{["Afinação","Harmonia","Transcrição","Ritmo","Estrutura","Loudness"].map((x,i)=><F label={x} key={x}><select><option>Run #{12-i} · melhor score</option><option>Run #{5+i} · anterior</option></select></F>)}<label className="check-line"><input type="checkbox" /> Somar todos os ritmos</label><B primary className="full">Fundir Análises Selecionadas (Partitura + RAG)</B></Section></div><Section title="Execuções (Runs)" className="runs-list">{Array.from({length:5}).map((_,i)=><div className="run-row" key={i}><span>#{12-i}</span><div><strong>{["Completo · take_07","Ritmo · HPSS","Afinação · PESTO","Harmonia · BTC","Estrutura · Foote"][i]}</strong><small>Hoje · 14:{32-i*3} · {2+i},4 s</small></div><em>{["94%","91%","96%","87%","89%"][i]}</em></div>)}</Section></div>;
}

function StemsTab({ openMixer }: { openMixer: () => void }) {
  return <div className="tab-stack"><div className="rhythm-toolbar wrap"><B primary icon="folder">Escolher Música…</B><F label="Modelo Demucs"><select><option>6 Stems</option><option>4 Stems</option></select></F><B>Separar Instrumentos</B><B>Analisar Stem Selecionado</B><B>Separar guitarra…</B><B icon="play">Ouvir Stem</B><B icon="stop">Parar</B><B primary onClick={openMixer}>Mesa de stems…</B><B>Abrir sessão da mesa…</B><B>Abrir Pasta</B></div><Section title="Stems separados" note="Cada instrumento no seu galho"><F label="Posição · 00:24 / 03:18"><input type="range" defaultValue="13" /></F><div className="stem-list">{[["Voz","−2.4 dB","76%"],["Bateria","−4.0 dB","62%"],["Baixo","−3.1 dB","70%"],["Guitarra","0.0 dB","84%"],["Piano","−6.2 dB","51%"],["Outros","−8.0 dB","37%"]].map((s,i)=><div className={`stem-row ${i===3?"active":""}`} key={s[0]}><button><G name="play" /></button><span className="stem-color" /><div><strong>{s[0]}</strong><small>stem_{s[0].toLowerCase()}.wav</small></div><i><b style={{width:s[2]}} /></i><em>{s[1]}</em><button>•••</button></div>)}</div></Section><details className="t-accordion"><summary>Demucs v4 <span>htdemucs_6s · CUDA</span></summary><div className="accordion-body parameter-grid"><F label="Segmento"><input defaultValue="7.8 s" /></F><F label="Overlap"><input type="range" defaultValue="25" /></F></div></details><details className="t-accordion"><summary>Ajustes da separação de guitarra <span>Modo: Banda inteira</span></summary><div className="accordion-body"><div className="preset-row">{["Banda inteira","Centro","L/R","Harmônica","Ataque","Referência A","Referências A/B"].map(x=><button className={x==="Banda inteira"?"active":""} key={x}>{x}</button>)}</div></div></details></div>;
}

function TutorModal({ title, subtitle, onClose, children, footer, wide = false }: { title: string; subtitle: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; wide?: boolean }) {
  return <div className="t-modal-backdrop"><section className={`t-modal ${wide ? "wide" : ""}`}><header><span className="t-modal-icon"><G name="panda" /></span><div><h2>{title}</h2><p>{subtitle}</p></div><i className="modal-branch" /><button onClick={onClose}><G name="close" /></button></header><div className="t-modal-content">{children}</div>{footer && <footer>{footer}</footer>}</section></div>;
}

function RagModal({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState("Música & Experimentos");
  const songs = ["Riff da Clareira", "Estudo em Mi menor", "Balada do Bambu", "Take sem nome 04"];
  return <TutorModal wide title="Panda · Base de Conhecimento Musical" subtitle="RAG por música · memória de elefante, cara de panda" onClose={onClose} footer={<><B>Reindexar Chunks</B><F label="Modelo Embedding"><select><option>nomic-embed-text</option></select></F><B>Gerar Embeddings</B><span/><B>Exportar Música…</B><B>Excluir Música</B><B primary onClick={onClose}>Fechar</B></>}><div className="rag-modal-layout"><aside><div className="song-search"><G name="search" /><input placeholder="Buscar música…" /></div><small>4 MÚSICAS NA FLORESTA</small>{songs.map((s,i)=><button className={i===0?"active":""} key={s}><span className="song-thumb"><G name="notes" /></span><div><strong>{s}</strong><small>{[42,28,35,12][i]} chunks · {i===0?"agora":"ontem"}</small></div></button>)}</aside><section><nav>{["Música & Experimentos","Chunks & Vetores","Simulador de Busca RAG Top-K"].map(x=><button className={tab===x?"active":""} onClick={()=>setTab(x)} key={x}>{x}</button>)}</nav>{tab==="Música & Experimentos"&&<div className="rag-inner"><div className="music-hero"><span><G name="guitar" size={28}/></span><div><small>MÚSICA ATIVA</small><h3>Riff da Clareira</h3><p>take_07.wav · 01:42 · 96 BPM · Sol maior</p></div><B>Abrir no Tutor</B></div><div className="experiment-grid">{["Afinação · 96%","Harmonia · 87%","Ritmo · 94%","Transcrição · 91%"].map((x,i)=><div key={x}><span>RUN #{12-i}</span><strong>{x}</strong><small>{18+i*6} chunks vinculados</small></div>)}</div></div>}{tab==="Chunks & Vetores"&&<div className="chunk-list">{Array.from({length:6}).map((_,i)=><div key={i}><span>#{String(i+1).padStart(3,"0")}</span><div><strong>{["Resumo harmônico","Troca G para D","Desvio rítmico no refrão","Notas da transcrição","Feedback do Tutor","Configuração do take"][i]}</strong><p>Conteúdo musical indexado com metadados de trecho e execução...</p></div><em>0.{92-i*3}</em></div>)}</div>}{tab==="Simulador de Busca RAG Top-K"&&<div className="rag-simulator"><F label="Pergunta de teste"><textarea defaultValue="Como melhorar a troca de acordes no refrão?" /></F><div className="global-row"><F label="Top-K"><input defaultValue="5"/></F><F label="Limiar"><input defaultValue="0.72"/></F><B primary>Simular busca</B></div><div className="sim-result"><strong>5 folhas encontradas</strong><span>Melhor similaridade: 0.92</span></div></div>}</section></div></TutorModal>;
}

function MixerModal({ onClose }: { onClose: () => void }) {
  const tracks = ["Voz","Bateria","Baixo","Guitarra","Piano","Outros"];
  const [wave, setWave] = useState("Guitarra");
  return <TutorModal wide title="Panda · Mesa de stems" subtitle="Misture sem derrubar os bambus" onClose={onClose} footer={<><span className="mixer-safe">Pico −1.2 dB · sem saturação</span><B>Medir pico</B><B primary>Exportar WAV…</B><B onClick={onClose}>Fechar</B></>}><div className="mixer"><div className="mixer-toolbar"><B icon="play" primary>Ouvir mixagem</B><B icon="stop">Parar</B><B icon="save">Salvar sessão…</B><B>Desfazer</B><B>Refazer</B><span/><F label="Saída"><select><option>Speakers · Realtek</option></select></F><F label="Reserva"><select><option>512 samples</option></select></F><F label="Latência"><input defaultValue="24 ms"/></F></div><div className="master-strip"><div><span>VOLUME MASTER</span><input type="range" defaultValue="82"/><strong>−1.4 dB</strong></div><div className="peak-meter"><i><b style={{width:"78%"}}/></i><span>Pico −1.2 dB</span></div><label><input type="checkbox" defaultChecked/> Normalizar</label><select><option>WAV · 24 bits</option><option>32 bits</option><option>16 bits</option></select></div><div className="mixer-timeline"><span>00:00</span><Waveform/><span>03:18</span></div>{wave&&<div className="interactive-wave"><header><strong>Forma de onda · {wave}</strong><span>Arraste para selecionar, cortar ou aplicar fade</span><button onClick={()=>setWave("")}>×</button></header><Waveform/><div><B>Cortar início</B><B>Cortar fim</B><B>Fade in</B><B>Fade out</B></div></div>}<div className="tracks">{tracks.map((t,i)=><div className="track" key={t}><label><input type="checkbox" defaultChecked/> Ativar</label><span className="track-color"/><div className="track-name"><strong>{t}</strong><small>stem_{t.toLowerCase()}.wav</small></div><button>M</button><button>S</button><F label="Volume dB"><input type="range" defaultValue={80-i*5}/></F><em>{-i}.0</em><F label="Pan"><input type="range" defaultValue="50"/></F><div className="vertical-peak"><i style={{height:`${72-i*6}%`}}/></div><details><summary>Posição, cortes e fades</summary></details><B onClick={()=>setWave(t)}>Forma de onda…</B></div>)}</div></div></TutorModal>;
}

function RenameModal({ onClose }: { onClose: () => void }) {
  return <TutorModal title="Renomear ajuste de estudo" subtitle="Dê um nome que seu eu de amanhã entenda" onClose={onClose} footer={<><B onClick={onClose}>Cancelar</B><B primary onClick={onClose}>Renomear</B></>}><div className="rename-body"><F label="Novo nome do ajuste"><input autoFocus defaultValue="Refrão sem tropeçar"/></F><p>O trecho, a velocidade e os cliques continuam exatamente como estão.</p></div></TutorModal>;
}
