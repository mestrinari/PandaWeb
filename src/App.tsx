import { useEffect, useMemo, useState } from "react";
import pandaFeliz from "./assets/panda-feliz.png";
import pandaMetal from "./assets/panda-metal.png";
import MusicTutor from "./MusicTutor";

type IconName =
  | "mic"
  | "wave"
  | "spark"
  | "layers"
  | "settings"
  | "activity"
  | "refresh"
  | "folder"
  | "play"
  | "stop"
  | "send"
  | "volume"
  | "copy"
  | "trash"
  | "plus"
  | "undo"
  | "redo"
  | "chevron"
  | "check"
  | "x"
  | "eye"
  | "key"
  | "database"
  | "cpu"
  | "file"
  | "list";

const iconPaths: Record<IconName, React.ReactNode> = {
  mic: <><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8"/></>,
  wave: <path d="M3 12h2l2-7 4 14 3-10 3 6h4"/>,
  spark: <><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"/><path d="m19 17 .8 2.2L22 20l-2.2.8L19 23l-.8-2.2L16 20l2.2-.8L19 17Z"/></>,
  layers: <><path d="m12 2 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 17l9 5 9-5"/></>,
  settings: <><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-4V21a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14H2.8v-4H3a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1a1.7 1.7 0 0 0 1.9.3A1.7 1.7 0 0 0 10 3V2.8h4V3a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4H21a1.7 1.7 0 0 0-1.6 1Z"/></>,
  activity: <path d="M3 12h4l2-7 4 14 2-7h6"/>,
  refresh: <><path d="M20 6v5h-5"/><path d="M19 11a8 8 0 1 0 .1 5"/></>,
  folder: <path d="M3 6h7l2 2h9v11H3V6Z"/>,
  play: <path d="m8 5 11 7-11 7V5Z"/>,
  stop: <rect x="6" y="6" width="12" height="12" rx="2"/>,
  send: <><path d="m22 2-7 20-4-9-9-4 20-7Z"/><path d="m22 2-11 11"/></>,
  volume: <><path d="M5 9H2v6h3l5 4V5L5 9Z"/><path d="M14 9a4 4 0 0 1 0 6M17 6a8 8 0 0 1 0 12"/></>,
  copy: <><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/></>,
  trash: <><path d="M4 7h16M9 7V4h6v3M7 7l1 14h8l1-14M10 11v6M14 11v6"/></>,
  plus: <path d="M12 5v14M5 12h14"/>,
  undo: <><path d="m9 7-5 5 5 5"/><path d="M4 12h9a7 7 0 0 1 7 7"/></>,
  redo: <><path d="m15 7 5 5-5 5"/><path d="M20 12h-9a7 7 0 0 0-7 7"/></>,
  chevron: <path d="m7 10 5 5 5-5"/>,
  check: <path d="m5 12 4 4L19 6"/>,
  x: <path d="M6 6l12 12M18 6 6 18"/>,
  eye: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></>,
  key: <><circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M14 9l3 3"/></>,
  database: <><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v7c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12v7c0 1.7 3.6 3 8 3s8-1.3 8-3v-7"/></>,
  cpu: <><rect x="7" y="7" width="10" height="10" rx="2"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 15h3M1 9h3M1 15h3"/><rect x="10" y="10" width="4" height="4"/></>,
  file: <><path d="M6 2h8l4 4v16H6V2Z"/><path d="M14 2v5h5M9 12h6M9 16h6"/></>,
  list: <><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/></>,
};

function Icon({ name, size = 17 }: { name: IconName; size?: number }) {
  return <svg aria-hidden="true" className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{iconPaths[name]}</svg>;
}

function Button({ children, kind = "secondary", icon, onClick, disabled = false, className = "" }: {
  children: React.ReactNode; kind?: "primary" | "secondary" | "ghost" | "danger"; icon?: IconName;
  onClick?: () => void; disabled?: boolean; className?: string;
}) {
  return <button className={`btn ${kind} ${className}`} onClick={onClick} disabled={disabled}>{icon && <Icon name={icon} />}{children}</button>;
}

function StatusDot({ tone = "cyan" }: { tone?: "cyan" | "green" | "red" | "amber" }) {
  return <span className={`status-dot ${tone}`} />;
}

function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return <label className="field"><span className="field-label">{label}</span>{children}{hint && <span className="field-hint">{hint}</span>}</label>;
}

const transcriptText = `Hoje pela manhã o usuário relatou lentidão ao abrir o sistema de chamados. O problema ocorre apenas ao acessar a fila de atendimento e começou após a atualização de ontem.

Foi realizada a limpeza do cache local e a reinicialização do serviço. O acesso voltou ao normal, mas precisamos monitorar o ambiente nas próximas vinte e quatro horas.`;

const petResponse = `Entendido. Organizei o relato e identifiquei um possível impacto da atualização na fila de atendimento.

Sugestão: registrar o horário da ocorrência, monitorar o tempo de resposta por 24 horas e, se a lentidão voltar, coletar os logs do serviço antes de uma nova reinicialização.`;

const modes = ["Chamado", "Tarefa", "Texto"];

function PetAIWindow({ onClose }: { onClose: () => void }) {
  const [activeTab, setActiveTab] = useState("Transcrever");
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [taskOpen, setTaskOpen] = useState(false);
  const [recording, setRecording] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [reviewed, setReviewed] = useState(true);
  const [autoReview, setAutoReview] = useState(true);
  const [wsl, setWsl] = useState(true);
  const [status, setStatus] = useState("Pronto para gravar. Pode mandar o vocal.");
  const [mode, setMode] = useState("Tarefa");
  const [fields, setFields] = useState([
    { id: 1, title: "Objetivo", required: true, guide: "O que precisa ser feito?", value: "Monitorar o desempenho da fila de atendimento após a atualização." },
    { id: 2, title: "Contexto", required: true, guide: "Qual cenário motivou esta tarefa?", value: "Usuário relatou lentidão ao abrir o sistema de chamados pela manhã." },
    { id: 3, title: "Critérios de conclusão", required: false, guide: "Como saberemos que o riff terminou bem?", value: "Tempo de resposta estável durante 24 horas e logs coletados em caso de recorrência." },
  ]);
  const [recordSeconds, setRecordSeconds] = useState(0);

  useEffect(() => {
    if (!recording) return;
    const timer = window.setInterval(() => setRecordSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [recording]);

  const toggleRecord = () => {
    if (recording) {
      setRecording(false);
      setStatus("Áudio capturado · 00:12 · pronto para transcrever");
    } else {
      setRecordSeconds(0);
      setRecording(true);
      setStatus("Gravando… o Panda está ouvindo.");
    }
  };

  const consolidated = useMemo(() => fields.filter((f) => f.value).map((f) => `${f.title}\n${f.value}`).join("\n\n"), [fields]);

  return (
    <main className="desktop-shell">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />
      <section className={`app-window ${diagnosticsOpen ? "with-inspector" : ""}`} aria-label="Pet AI · Voz e transcrição">
        <header className="titlebar">
          <div className="brand-mark"><span className="brand-ear left" /><span className="brand-ear right" /><span>PA</span></div>
          <div className="window-title"><strong>Pet AI</strong><span>Voz e transcrição</span></div>
          <div className="title-spacer" />
          <div className="system-health"><StatusDot tone={recording ? "red" : "green"} />{recording ? "Gravando" : "Sistema pronto"}</div>
          <div className="window-controls" aria-label="Controles da janela">
            <button aria-label="Minimizar">—</button><button aria-label="Maximizar">□</button><button aria-label="Fechar" onClick={onClose}>×</button>
          </div>
        </header>

        <div className="command-strip">
          <div className="device-summary"><span className="device-icon"><Icon name="mic" /></span><div><span>Entrada ativa</span><strong>Microfone (Realtek Audio)</strong></div></div>
          <div className="strip-divider" />
          <div className="compact-status"><StatusDot tone="cyan" /><div><span>Transcrição</span><strong>faster-whisper · Small</strong></div></div>
          <div className="compact-status"><StatusDot tone="green" /><div><span>Voz</span><strong>Microsoft Francisca</strong></div></div>
          <button className={`diagnostic-toggle ${diagnosticsOpen ? "active" : ""}`} onClick={() => setDiagnosticsOpen(!diagnosticsOpen)}>
            <Icon name="activity" /><span>Diagnóstico</span><span className="key-hint">F12</span>
          </button>
        </div>

        <nav className="workspace-tabs" aria-label="Espaços de trabalho">
          {[
            { name: "Transcrever", icon: "wave" as IconName, meta: "Áudio e texto" },
            { name: "Voz & Pet", icon: "spark" as IconName, meta: "Ollama e síntese" },
            { name: "Campo Vivo", icon: "layers" as IconName, meta: "Estruturar e exportar" },
          ].map((tab, i) => <button key={tab.name} className={activeTab === tab.name ? "active" : ""} onClick={() => setActiveTab(tab.name)}>
            <span className="tab-index">0{i + 1}</span><span className="tab-icon"><Icon name={tab.icon} /></span><span><strong>{tab.name}</strong><small>{tab.meta}</small></span>
          </button>)}
        </nav>

        <div className="window-content">
          <section className="workspace">
            {activeTab === "Transcrever" && (
              <div className="two-column transcribe-layout">
                <aside className="control-column">
                  <section className="panel">
                    <div className="panel-heading"><div><span className="eyebrow">ENTRADA</span><h2>Áudio e captura</h2></div><span className="availability"><StatusDot tone="green" />Disponível</span></div>
                    <Field label="Microfone">
                      <div className="inline-control"><select><option>Microfone (Realtek Audio)</option><option>Headset USB</option></select><button className="square-btn" title="Atualizar"><Icon name="refresh" /></button></div>
                    </Field>
                    <div className={`audio-capture ${recording ? "is-recording" : ""}`}>
                      <button className="record-button" onClick={toggleRecord}><span className="record-core">{recording ? <Icon name="stop" size={18} /> : <Icon name="mic" size={19} />}</span><span><strong>{recording ? "Parar gravação" : "Gravar áudio"}</strong><small>{recording ? `00:${String(recordSeconds).padStart(2, "0")} · mandando ver no vocal` : "Clique para iniciar a captura"}</small></span></button>
                      <div className="mini-wave" aria-hidden="true">{[7, 13, 20, 11, 26, 16, 21, 9, 17, 12, 23, 8].map((h, i) => <i key={i} style={{ height: `${h}px` }} />)}</div>
                    </div>
                    <div className="button-row"><Button icon="folder" className="grow">Abrir WAV</Button><span className="file-status"><Icon name="check" size={14} /> reunião_suporte.wav</span></div>
                  </section>

                  <section className="panel">
                    <div className="panel-heading"><div><span className="eyebrow">MOTOR</span><h2>Modelo de transcrição</h2></div></div>
                    <label className="switch-row"><span><strong>faster-whisper no WSL</strong><small>Execução local acelerada</small></span><input type="checkbox" checked={wsl} onChange={(e) => setWsl(e.target.checked)} /><i /></label>
                    {wsl ? <Field label="Modelo WSL"><select defaultValue="Small"><option>Tiny · mais rápido</option><option>Base</option><option>Small</option><option>Medium · mais preciso</option></select></Field>
                      : <Field label="Modelo GGML"><Button icon="folder" className="full">Selecionar GGML</Button></Field>}
                    <div className="model-ready"><Icon name="check" /><span><strong>small.pt carregado</strong><small>Pronto · 2,4 GB VRAM</small></span></div>
                  </section>

                  <section className="panel action-panel">
                    <Button kind="primary" icon="spark" className="full" onClick={() => setStatus("Transcrição concluída em 4,2 s.")}>Transcrever áudio</Button>
                    <div className="button-row"><Button icon="spark" className="grow" onClick={() => { setReviewed(true); setStatus("Revisão PT-BR concluída."); }}>Revisar PT-BR</Button>{reviewed && <Button kind="ghost" icon="undo" onClick={() => setReviewed(false)}>Restaurar bruto</Button>}</div>
                    <label className="check-row"><input type="checkbox" checked={autoReview} onChange={(e) => setAutoReview(e.target.checked)} /><span>Revisar PT-BR após transcrever</span></label>
                    <div className="panel-footer-action"><button className="text-button" onClick={() => setSettingsOpen(true)}><Icon name="settings" />Configurar IAs…</button><span>Ollama conectado</span></div>
                  </section>
                </aside>

                <section className="editor-panel">
                  <div className="editor-heading">
                    <div><span className="eyebrow">RESULTADO</span><div className="heading-line"><h1>Transcrição editável</h1><span className={`tag ${reviewed ? "success" : ""}`}>{reviewed ? "REVISADA" : "BRUTA"}</span></div></div>
                    <div className="editor-actions"><Button kind="ghost" icon="copy">Copiar</Button><Button kind="ghost" icon="volume" onClick={() => setPlaying(!playing)}>{playing ? "Parar voz" : "Ler transcrição"}</Button><button className="more-btn">•••</button></div>
                  </div>
                  <div className="editor-meta"><span>Português (Brasil)</span><span>·</span><span>68 palavras</span><span>·</span><span>00:32 de áudio</span><span className="saved"><Icon name="check" size={13} /> Alterações salvas</span></div>
                  <div className="text-editor-wrap">
                    <textarea defaultValue={transcriptText} aria-label="Transcrição editável" />
                    <div className="selection-toolbar"><button><Icon name="send" />Enviar trecho</button><button><Icon name="volume" />Ouvir</button><button><Icon name="copy" /></button></div>
                  </div>
                  <div className="audio-timeline">
                    <button className="round-play" onClick={() => setPlaying(!playing)}>{playing ? <Icon name="stop" /> : <Icon name="play" />}</button>
                    <span className="time">00:00</span>
                    <div className="timeline-track"><span style={{ width: playing ? "42%" : "8%" }} />{Array.from({ length: 48 }).map((_, i) => <i key={i} style={{ height: `${6 + ((i * 7) % 18)}px` }} />)}</div>
                    <span className="time">00:32</span><button className="square-btn"><Icon name="volume" /></button>
                  </div>
                  <div className="next-step-card">
                    <img src={pandaMetal} alt="Panda Metaleiro fazendo gesto de metal" />
                    <div><span className="eyebrow">PRÓXIMO PASSO</span><strong>O texto está afinado.</strong><p>Envie ao Pet para gerar uma resposta ou transforme o conteúdo em uma tarefa estruturada.</p></div>
                    <Button kind="primary" icon="send" onClick={() => setActiveTab("Voz & Pet")}>Conversar com o Pet</Button>
                  </div>
                </section>
              </div>
            )}

            {activeTab === "Voz & Pet" && <VoiceWorkspace settings={() => setSettingsOpen(true)} status={setStatus} />}
            {activeTab === "Campo Vivo" && <FieldWorkspace mode={mode} setMode={setMode} fields={fields} setFields={setFields} consolidated={consolidated} openTask={() => setTaskOpen(true)} status={setStatus} />}
          </section>

          {diagnosticsOpen && <Diagnostics onClose={() => setDiagnosticsOpen(false)} />}
        </div>

        <footer className="statusbar">
          <div className="main-status"><StatusDot tone={recording ? "red" : "green"} /><span>{status}</span></div>
          <div className="status-stats"><span><strong>WSL</strong> conectado</span><span><strong>GPU</strong> 2,4 / 8 GB</span><span><strong>CPU</strong> 12%</span><span>14:32</span></div>
        </footer>
      </section>
      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} onSave={() => { setSettingsOpen(false); setStatus("Configurações salvas. Tudo afinado."); }} />}
      {taskOpen && <TaskModal onClose={() => setTaskOpen(false)} onCreate={() => { setTaskOpen(false); setStatus("Tarefa criada e aberta na Lista de Tarefas."); }} content={consolidated} />}
    </main>
  );
}

function VoiceWorkspace({ settings, status }: { settings: () => void; status: (s: string) => void }) {
  const [engine, setEngine] = useState("Windows");
  const [speaking, setSpeaking] = useState(false);
  const [sending, setSending] = useState(false);
  const fishLocal = engine.includes("local");
  const send = () => {
    setSending(true); status("O Panda está pensando no próximo riff…");
    window.setTimeout(() => { setSending(false); status("Resposta do Pet concluída."); }, 900);
  };
  return <div className="two-column voice-layout">
    <aside className="control-column">
      <section className="panel">
        <div className="panel-heading"><div><span className="eyebrow">SÍNTESE</span><h2>Motor e voz</h2></div><span className="availability"><StatusDot tone="green" />Disponível</span></div>
        <Field label="Motor de voz"><select value={engine} onChange={(e) => setEngine(e.target.value)}><option>Windows</option><option>WSL</option><option>Fish Audio API</option><option>Fish Speech 1.5 local</option><option>Fish S2 Pro local / Vulkan</option></select></Field>
        <div className="split-fields"><Field label="Região da voz"><select><option>Português (Brasil)</option></select></Field><Field label="Modelo de voz"><select><option>Microsoft Francisca</option><option>Microsoft Antonio</option></select></Field></div>
        <div className="panel-footer-action"><button className="text-button"><Icon name="refresh" />Atualizar vozes</button><button className="text-button" onClick={settings}><Icon name="settings" />Configurar</button></div>
      </section>
      {fishLocal && <section className="panel conditional-panel">
        <div className="panel-heading"><div><span className="eyebrow">FISH LOCAL</span><h2>Referência e hardware</h2></div></div>
        <Field label="Nome da referência"><input defaultValue="Voz principal do Panda" /></Field>
        <Button icon="wave" className="full">Salvar WAV e transcrição</Button>
        <div className="split-fields"><Button icon="folder">Salvar áudio…</Button><Button icon="file">Salvar prompt…</Button></div>
        <label className="check-row"><input type="checkbox" defaultChecked /><span>GPU no codec S2</span></label>
      </section>}
      <section className="panel">
        <div className="panel-heading"><div><span className="eyebrow">CONVERSA</span><h2>Enviar e reproduzir</h2></div></div>
        <Button kind="primary" icon="send" className="full" onClick={send}>{sending ? "Gerando resposta…" : "Enviar transcrição ao Pet"}</Button>
        <label className="check-row"><input type="checkbox" defaultChecked /><span>Falar a resposta automaticamente</span></label>
        <div className="voice-button-grid"><Button icon="volume" onClick={() => setSpeaking(!speaking)}>{speaking ? "Parar voz" : "Ouvir resposta"}</Button><Button icon="wave">Ler transcrição</Button><Button icon="play">Último áudio</Button><Button kind="ghost" icon="stop">Parar voz</Button></div>
        <span className="shortcut-note">Ctrl + Enter para enviar</span>
      </section>
    </aside>
    <section className="editor-panel response-panel">
      <div className="context-preview"><span><Icon name="wave" />Transcrição de contexto</span><p>Hoje pela manhã o usuário relatou lentidão ao abrir o sistema de chamados…</p><button>Ver texto completo</button></div>
      <div className="editor-heading">
        <div><span className="eyebrow">OLLAMA · LLAMA 3.2</span><div className="heading-line"><h1>Resposta do Pet</h1><span className="tag success">PRONTA</span></div></div>
        <div className="editor-actions"><Button kind="ghost" icon="copy">Copiar</Button><button className="more-btn">•••</button></div>
      </div>
      <div className="pet-response-area">
        <div className="pet-avatar"><img src={pandaFeliz} alt="Panda Metaleiro feliz" /></div>
        <textarea defaultValue={petResponse} aria-label="Resposta do Pet editável" />
      </div>
      <div className="fish-actions"><div><span className="eyebrow">AÇÕES DE VOZ</span><p>Prepare a resposta para síntese com Fish.</p></div><Button icon="spark">Formatar p/ Fish</Button><Button icon="send">Direcionar IA (Fish)</Button></div>
      <div className="audio-timeline response-audio"><button className="round-play"><Icon name="play" /></button><span className="time">00:00</span><div className="timeline-track">{Array.from({ length: 48 }).map((_, i) => <i key={i} style={{ height: `${7 + ((i * 5) % 17)}px` }} />)}</div><span className="time">00:24</span><button className="square-btn"><Icon name="volume" /></button></div>
    </section>
  </div>;
}

function FieldWorkspace({ mode, setMode, fields, setFields, consolidated, openTask, status }: {
  mode: string; setMode: (s: string) => void; fields: Array<{ id: number; title: string; required: boolean; guide: string; value: string }>;
  setFields: React.Dispatch<React.SetStateAction<Array<{ id: number; title: string; required: boolean; guide: string; value: string }>>>;
  consolidated: string; openTask: () => void; status: (s: string) => void;
}) {
  const addField = () => setFields((f) => [...f, { id: Date.now(), title: `Novo passo ${f.length + 1}`, required: false, guide: "Adicione o conteúdo deste passo.", value: "" }]);
  return <div className="field-workspace">
    <div className="field-toolbar">
      <div><span className="eyebrow">ESTRUTURA ATIVA</span><h1>Campo Vivo</h1></div>
      <div className="segmented">{modes.map((m) => <button className={mode === m ? "active" : ""} onClick={() => setMode(m)} key={m}>{m}</button>)}</div>
      <div className="toolbar-spacer" />
      {(mode === "Tarefa" || mode === "Texto") && <Button icon="plus" onClick={addField}>Campo</Button>}
      <button className="square-btn"><Icon name="undo" /></button><button className="square-btn"><Icon name="redo" /></button>
      <Button kind="primary" icon="layers" onClick={() => status("Campos consolidados na estrutura ativa.")}>Juntar tudo</Button>
    </div>
    <div className="field-columns">
      <div className="dynamic-fields">
        <div className="section-caption"><span>{fields.length} CAMPOS NA ESTRUTURA</span><span>Rascunho de {mode} salvo</span></div>
        {fields.map((field, index) => <article className="dynamic-card" key={field.id}>
          <div className="drag-handle">⠿</div>
          <div className="field-number">{String(index + 1).padStart(2, "0")}</div>
          <div className="dynamic-body">
            <div className="dynamic-heading"><div><h3>{field.title}</h3><span className={field.required ? "required-tag" : "optional-tag"}>{field.required ? "OBRIGATÓRIO" : "OPCIONAL"}</span></div>{!field.required && <button title="Remover campo extra" onClick={() => setFields((all) => all.filter((f) => f.id !== field.id))}><Icon name="trash" /></button>}</div>
            <p>{field.guide}</p>
            <textarea value={field.value} onChange={(e) => setFields((all) => all.map((f) => f.id === field.id ? { ...f, value: e.target.value } : f))} />
          </div>
          <button className="field-record" title="Gravar este campo"><Icon name="mic" /></button>
        </article>)}
      </div>
      <aside className="consolidated-panel">
        <div className="panel-heading"><div><span className="eyebrow">PRÉVIA</span><h2>Resultado consolidado</h2></div><span className="tag">SOMENTE LEITURA</span></div>
        <div className="consolidated-content">{consolidated.split("\n").map((line, i) => line && (i % 3 === 0 ? <h4 key={i}>{line}</h4> : <p key={i}>{line}</p>))}</div>
        <div className="consolidated-info"><Icon name="check" /><span>Estrutura atualizada com os campos preenchidos.</span></div>
        <div className="final-actions"><Button icon="copy">Copiar</Button><Button icon="file">Abrir no Editor</Button><Button kind="primary" icon="list" onClick={openTask}>Abrir na Lista de Tarefas</Button><Button kind="ghost" icon="trash">Limpar</Button></div>
      </aside>
    </div>
  </div>;
}

function Diagnostics({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState("Pipeline");
  return <aside className="diagnostics">
    <div className="diagnostics-heading"><div><span className="eyebrow">TEMPO REAL</span><h2>Diagnóstico</h2></div><button onClick={onClose}><Icon name="x" /></button></div>
    <div className="diagnostic-tabs"><button className={tab === "Pipeline" ? "active" : ""} onClick={() => setTab("Pipeline")}>Pipeline</button><button className={tab === "Hardware" ? "active" : ""} onClick={() => setTab("Hardware")}>IA e hardware</button></div>
    {tab === "Pipeline" ? <div className="pipeline-list">
      {[
        ["01", "Áudio bruto", "32,4 s · WAV 16 kHz", "done"],
        ["02", "Transcrição", "faster-whisper · 4,2 s", "done"],
        ["03", "Revisão PT-BR", "llama3.2:3b · 2,8 s", "done"],
        ["04", "Gatilhos", "Modo Tarefa detectado", "done"],
        ["05", "RAG", "Ignorado nesta execução", "skip"],
        ["06", "Patches", "2 ajustes aplicados", "done"],
      ].map(([n, title, meta, state]) => <div className={`pipeline-item ${state}`} key={n}><span>{n}</span><div><strong>{title}</strong><small>{meta}</small></div><Icon name={state === "done" ? "check" : "chevron"} /></div>)}
      <section className="trace-box"><div><span>SAÍDA DA REVISÃO</span><button><Icon name="copy" /></button></div><p>Hoje pela manhã, o usuário relatou lentidão ao abrir o sistema de chamados…</p></section>
    </div> : <div className="hardware-view">
      <div className="metric"><span>GPU · RTX 4060</span><strong>30%</strong><i><b style={{ width: "30%" }} /></i><small>2,4 de 8 GB VRAM</small></div>
      <div className="metric"><span>CPU · 12 threads</span><strong>12%</strong><i><b style={{ width: "12%" }} /></i><small>3,8 GHz · 54 °C</small></div>
      <div className="metric"><span>RAM</span><strong>42%</strong><i><b style={{ width: "42%" }} /></i><small>13,4 de 32 GB</small></div>
      <div className="worker-card"><Icon name="cpu" /><div><strong>Worker de voz</strong><small>Ativo · Vulkan · 24 ms</small></div><StatusDot tone="green" /></div>
    </div>}
    <div className="logs-section"><div className="logs-heading"><span>LOGS</span><select><option>Todos</option><option>IA de Voz</option><option>Ollama / ASR</option></select></div><pre><i>14:31:48</i> ASR model ready{"\n"}<i>14:31:52</i> audio decoded · 32.4s{"\n"}<i>14:31:56</i> transcription complete{"\n"}<i>14:31:59</i> review patches applied: 2</pre><div><button>Copiar log</button><button>Limpar</button></div></div>
  </aside>;
}

function ModalShell({ title, subtitle, children, footer, onClose, wide = false }: { title: string; subtitle: string; children: React.ReactNode; footer: React.ReactNode; onClose: () => void; wide?: boolean }) {
  return <div className="modal-backdrop" role="presentation"><section className={`modal-window ${wide ? "wide" : ""}`} role="dialog" aria-modal="true" aria-label={title}>
    <header className="modal-titlebar"><div className="modal-icon"><Icon name={wide ? "settings" : "list"} /></div><div><h2>{title}</h2><p>{subtitle}</p></div><button onClick={onClose} aria-label="Fechar"><Icon name="x" /></button></header>
    {children}<footer className="modal-footer">{footer}</footer>
  </section></div>;
}

function SettingsModal({ onClose, onSave }: { onClose: () => void; onSave: () => void }) {
  const [section, setSection] = useState("Carga de Modelos");
  const [showKey, setShowKey] = useState(false);
  const sections: Array<[string, IconName, string]> = [
    ["Carga de Modelos", "cpu", "Ollama e keep_alive"],
    ["IA Revisora PT-BR", "spark", "Modelo e estilo"],
    ["Base de Conhecimento", "database", "RAG e chunks"],
    ["Gatilhos", "layers", "Estruturas personalizadas"],
    ["Formatação por Voz", "wave", "Regras automáticas"],
    ["Voz Fish Audio", "volume", "API e referências"],
  ];
  return <ModalShell wide title="Configurar IAs — Pet AI" subtitle="Modelos, conhecimento, automações e voz" onClose={onClose} footer={<><div className="save-feedback"><StatusDot tone="green" />Todas as configurações são válidas</div><Button onClick={onClose}>Fechar</Button><Button kind="primary" icon="check" onClick={onSave}>Salvar configurações</Button></>}>
    <div className="settings-layout">
      <nav className="settings-nav">{sections.map(([name, icon, meta], i) => <button className={section === name ? "active" : ""} onClick={() => setSection(name)} key={name}><span className="settings-index">{String(i + 1).padStart(2, "0")}</span><Icon name={icon} /><span><strong>{name}</strong><small>{meta}</small></span>{i < 2 || i === 5 ? <StatusDot tone="green" /> : null}</button>)}</nav>
      <div className="settings-content">
        {section === "Carga de Modelos" && <SettingsModels />}
        {section === "IA Revisora PT-BR" && <SettingsReviewer />}
        {section === "Base de Conhecimento" && <SettingsRag />}
        {section === "Gatilhos" && <SettingsTriggers />}
        {section === "Formatação por Voz" && <SettingsFormatting />}
        {section === "Voz Fish Audio" && <SettingsFish showKey={showKey} setShowKey={setShowKey} />}
      </div>
    </div>
  </ModalShell>;
}

function SettingsHeader({ eyebrow, title, copy }: { eyebrow: string; title: string; copy: string }) {
  return <div className="settings-header"><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{copy}</p></div>;
}

function SettingsModels() {
  return <><SettingsHeader eyebrow="OLLAMA" title="Carga de Modelos" copy="Defina o modelo principal e por quanto tempo ele permanece carregado na memória." />
    <div className="connection-banner"><span className="connection-icon"><Icon name="check" /></span><div><strong>Ollama conectado</strong><p>Servidor local respondendo em 18 ms</p></div><Button icon="refresh">Testar conexão</Button></div>
    <section className="settings-card"><div className="settings-card-title"><Icon name="cpu" /><div><h3>Modelo principal</h3><p>Usado para conversar com o Pet e estruturar conteúdos.</p></div></div><Field label="Modelo Ollama"><select><option>llama3.2:3b · 2.0 GB</option><option>qwen2.5:7b · 4.7 GB</option></select></Field><Field label="keep_alive"><div className="input-suffix"><input defaultValue="15" /><span>minutos</span></div></Field></section>
    <div className="info-callout"><Icon name="activity" /><p>O modelo permanecerá na memória entre operações para reduzir o tempo de resposta. Com a configuração atual, o consumo estimado é de <strong>2,4 GB de VRAM</strong>.</p></div>
  </>;
}

function SettingsReviewer() {
  return <><SettingsHeader eyebrow="REVISÃO" title="IA Revisora PT-BR" copy="Ajuste clareza e gramática sem perder o sentido da transcrição original." />
    <section className="settings-card"><label className="switch-row"><span><strong>Habilitar revisora PT-BR</strong><small>Disponibiliza a revisão após transcrever</small></span><input type="checkbox" defaultChecked /><i /></label><label className="switch-row"><span><strong>Revisar automaticamente</strong><small>Executa a revisão ao concluir a transcrição</small></span><input type="checkbox" defaultChecked /><i /></label></section>
    <section className="settings-card"><div className="split-fields"><Field label="Modelo"><select><option>llama3.2:3b</option></select></Field><Field label="Estilo"><div className="segmented full"><button className="active">Fluente</button><button>Conservador</button></div></Field></div><Field label="Temperatura"><input type="range" defaultValue="30" /></Field><Field label="System Prompt customizado"><textarea defaultValue="Revise a transcrição em português brasileiro, preservando o sentido original, termos técnicos e nomes próprios." /></Field><div className="align-right"><Button kind="ghost" icon="undo">Restaurar padrão</Button></div></section>
  </>;
}

function SettingsRag() {
  return <><SettingsHeader eyebrow="CONHECIMENTO" title="Base RAG & Chunks" copy="Gerencie documentos locais usados para contextualizar respostas e estruturas." />
    <div className="stats-grid"><div><span>DOCUMENTOS</span><strong>24</strong><small>3 atualizados hoje</small></div><div><span>CHUNKS</span><strong>1.842</strong><small>Índice saudável</small></div><div><span>TAMANHO</span><strong>18,6 MB</strong><small>Última sync 14:08</small></div></div>
    <section className="settings-card"><div className="settings-card-title"><Icon name="database" /><div><h3>Base local</h3><p>Formatos aceitos: .md, .txt e .manote</p></div></div><div className="rag-actions"><Button kind="primary" icon="plus">Importar documento</Button><Button icon="refresh">Sincronizar Glossário no RAG</Button></div><div className="danger-zone"><div><strong>Limpar Base RAG</strong><p>Remove documentos, chunks e o índice vetorial.</p></div><Button kind="danger" icon="trash">Limpar base</Button></div></section>
  </>;
}

function SettingsTriggers() {
  return <><SettingsHeader eyebrow="AUTOMAÇÕES" title="Gatilhos e Estruturas" copy="Detecte intenções faladas e aplique automaticamente a estrutura correta." />
    <div className="trigger-editor"><aside><div className="trigger-list-heading"><span>REGRAS</span><button><Icon name="plus" /></button></div>{["Criar tarefa", "Abrir chamado", "Texto livre", "Resumo técnico"].map((x, i) => <button className={i === 0 ? "active" : ""} key={x}><span>{x}</span><small>{i === 0 ? "3 gatilhos" : "2 gatilhos"}</small></button>)}<div className="trigger-actions"><button>Remover</button><button>Restaurar padrões</button></div></aside><section><Field label="Nome da regra"><input defaultValue="Criar tarefa" /></Field><Field label="Modo"><select><option>Tarefa</option><option>Chamado</option><option>Texto</option></select></Field><Field label="Gatilhos separados por |"><input defaultValue="criar tarefa | nova tarefa | anotar tarefa" /></Field><Field label="Estrutura de saída"><textarea defaultValue={"Objetivo: {objetivo}\nContexto: {contexto}\nCritérios: {criterios}"} /></Field></section></div>
  </>;
}

function SettingsFormatting() {
  return <><SettingsHeader eyebrow="VOZ" title="Formatação Automática" copy="Transforme comandos de voz em quebras, listas e marcações durante a captura." />
    <section className="settings-card"><label className="switch-row"><span><strong>Habilitar formatação por gatilho</strong><small>Aplica regras durante a transcrição</small></span><input type="checkbox" defaultChecked /><i /></label></section>
    <section className="settings-card"><div className="code-header"><span>REGRAS EM LINHA</span><Button kind="ghost" icon="undo">Restaurar exemplos</Button></div><textarea className="code-editor" defaultValue={'"novo parágrafo" => \\n\\n\n"nova linha" => \\n\n"abrir lista" => [lista]\n"próximo item" => [item]\n"fim da lista" => [/lista]'} /><div className="validation-ok"><Icon name="check" />5 regras válidas. Nenhum conflito encontrado.</div></section>
  </>;
}

function SettingsFish({ showKey, setShowKey }: { showKey: boolean; setShowKey: (x: boolean) => void }) {
  return <><SettingsHeader eyebrow="FISH AUDIO API" title="Voz Fish Audio" copy="Configure conexão, referências de voz e expressividade da síntese." />
    <div className="connection-banner"><span className="connection-icon"><Icon name="check" /></span><div><strong>API configurada</strong><p>Último teste concluído agora</p></div><Button icon="refresh">Testar conexão</Button></div>
    <section className="settings-card"><div className="settings-card-title"><Icon name="key" /><div><h3>Conexão</h3><p>A chave nunca será exibida em logs ou diagnósticos.</p></div></div><Field label="API Key"><div className="password-field"><input type={showKey ? "text" : "password"} defaultValue="fish_sk_1234567890" /><button onClick={() => setShowKey(!showKey)}><Icon name="eye" /></button></div></Field><div className="split-fields"><Field label="Modelo"><select><option>s1</option><option>speech-1.5</option></select></Field><Field label="Reference ID"><input defaultValue="panda-voice-br-01" /></Field></div><Field label="Pasta de áudios"><div className="inline-control"><input defaultValue="C:\\PetAI\\Fish\\Audios" /><Button icon="folder">Abrir</Button></div></Field></section>
    <section className="settings-card compact"><label className="check-row"><input type="checkbox" defaultChecked /><span>Formatação emocional</span></label><label className="check-row"><input type="checkbox" defaultChecked /><span>Normalizar intensidade em listas</span></label><Field label="Tags personalizadas"><input defaultValue="[happy], [serious], [whisper]" /></Field></section>
  </>;
}

function TaskModal({ onClose, onCreate, content }: { onClose: () => void; onCreate: () => void; content: string }) {
  return <ModalShell title="Confirmar tarefa" subtitle="Revise o conteúdo antes de criar" onClose={onClose} footer={<><div className="save-feedback"><Icon name="check" />Tudo pronto para salvar</div><Button onClick={onClose}>Cancelar</Button><Button kind="primary" icon="check" onClick={onCreate}>Criar e abrir tarefa</Button></>}>
    <div className="task-modal-body">
      <div className="task-summary"><div className="task-summary-icon"><Icon name="list" /></div><div><span className="eyebrow">NOVA TAREFA</span><h2>Monitorar fila de atendimento</h2><p>3 itens · Lista de Tarefas · criada pelo Campo Vivo</p></div><span className="tag success">PRONTA</span></div>
      <section className="preview-block"><div className="preview-title"><span>TAREFA E CHECKLIST</span><span>Somente leitura</span></div><div className="task-preview"><strong>Monitorar o desempenho da fila de atendimento</strong><label><input type="checkbox" disabled /> Acompanhar tempo de resposta por 24 horas</label><label><input type="checkbox" disabled /> Coletar logs caso a lentidão retorne</label><label><input type="checkbox" disabled /> Registrar o resultado do monitoramento</label></div></section>
      <section className="preview-block notes"><div className="preview-title"><span>TEXTO PARA AS ANOTAÇÕES</span><span>{content.length} caracteres</span></div><p>{content}</p></section>
      <div className="modal-note"><Icon name="activity" /><span>Se precisar alterar algo, cancele e edite os campos no Campo Vivo.</span></div>
    </div>
  </ModalShell>;
}

function BambooSprig({ side = "left" }: { side?: "left" | "right" }) {
  return <div className={`bamboo-sprig ${side}`} aria-hidden="true">
    <i /><i /><i /><span /><span /><span />
  </div>;
}

function Home({ openModule }: { openModule: (module: "pet" | "tutor") => void }) {
  return <main className="forest-home">
    <div className="mist mist-one" /><div className="mist mist-two" />
    <div className="mountains back" /><div className="mountains front" />
    <BambooSprig /><BambooSprig side="right" />
    <header className="home-topbar">
      <div className="home-brand"><span className="panda-face"><i /><i /><b>PA</b></span><div><strong>Pet AI</strong><small>Minha clareira de utilidades</small></div></div>
      <div className="home-weather"><span className="leaf-mark">⌁</span><div><strong>Tudo tranquilo na floresta</strong><small>2 módulos prontos para o próximo riff</small></div></div>
    </header>
    <section className="home-stage">
      <div className="home-panda">
        <div className="speech-leaf"><strong>E aí, chefe!</strong><span>Qual vai ser a aventura de hoje?</span></div>
        <img src={pandaMetal} alt="Panda Metaleiro na floresta de bambu" />
        <div className="panda-shadow" />
      </div>
      <div className="launcher-panel">
        <span className="kicker">CLAREIRA PRINCIPAL</span>
        <h1>Escolha seu próximo riff</h1>
        <p>Ferramentas locais, bambu fresquinho e nenhum botão engravatado.</p>
        <div className="module-list">
          <button className="module-card voice-module" onClick={() => openModule("pet")}>
            <span className="module-illustration"><Icon name="wave" size={28} /><i className="paw one" /><i className="paw two" /></span>
            <span className="module-copy"><small>VOZ, TEXTO & OLLAMA</small><strong>Pet AI · Voz e transcrição</strong><em>Grave ideias, revise textos e converse com o Panda.</em><b>Abrir clareira <span>→</span></b></span>
            <span className="module-status"><StatusDot tone="green" /> PRONTO</span>
          </button>
          <button className="module-card guitar-module" onClick={() => openModule("tutor")}>
            <span className="module-illustration guitar-glyph"><span>♩</span><i className="string s1" /><i className="string s2" /><i className="string s3" /></span>
            <span className="module-copy"><small>OUVIDO MUSICAL & PRÁTICA</small><strong>Panda · Tutor de Violão</strong><em>Afinação, acordes, ritmo, partitura e umas broncas carinhosas.</em><b>Abrir o estúdio <span>→</span></b></span>
            <span className="module-status new">NOVO BROTO</span>
          </button>
          <button className="module-card placeholder-module" disabled>
            <span className="module-illustration bamboo-plus"><Icon name="plus" size={24} /></span>
            <span className="module-copy"><small>ESPAÇO PARA CRESCER</small><strong>Próxima utilidade</strong><em>Um novo broto vai aparecer por aqui.</em></span>
          </button>
        </div>
      </div>
    </section>
    <footer className="home-footer"><span><i className="tiny-paw" /> Duplo clique na cabeça abre o Tutor de Violão</span><span>Pet AI · uso pessoal · floresta local</span></footer>
  </main>;
}

function App() {
  const [module, setModule] = useState<"home" | "pet" | "tutor">("home");
  if (module === "pet") return <PetAIWindow onClose={() => setModule("home")} />;
  if (module === "tutor") return <MusicTutor onClose={() => setModule("home")} panda={pandaFeliz} />;
  return <Home openModule={setModule} />;
}

export default App;
