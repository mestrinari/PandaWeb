export interface ExercicioMochila {
  id: string;
  title: string;
  category: string;
  time: string;
  bpmSugerido: number;
  compassoSugerido: number;
  intro: string;
  example: string;
  steps: readonly string[];
}

export const EXERCICIOS_MOCHILA: readonly ExercicioMochila[] = [
  {
    id: "cromatico-1234",
    title: "Cromático 1–2–3–4",
    category: "Técnica",
    time: "8 min",
    bpmSugerido: 60,
    compassoSugerido: 4,
    intro: "Coordenação entre as duas mãos, com palhetada alternada.",
    example: "E grave: 5–6–7–8 | A: 5–6–7–8 | D: 5–6–7–8",
    steps: [
      "Comece a 60 BPM, com uma nota por pulso.",
      "Use um dedo por casa e alterne a palheta para baixo e para cima.",
      "Volte pelas mesmas cordas em ordem inversa. Suba 5 BPM após três voltas limpas.",
    ],
  },
  {
    id: "trocas-acordes",
    title: "Trocas de acordes",
    category: "Harmonia",
    time: "10 min",
    bpmSugerido: 72,
    compassoSugerido: 4,
    intro: "Troque acordes abertos sem deixar o pulso cair.",
    example: "| G | D | Em | C |",
    steps: [
      "Ajuste o metrônomo para 72 BPM em 4/4.",
      "Toque quatro batidas para baixo por acorde.",
      "Repita o ciclo quatro vezes, mantendo o tempo mesmo se uma nota abafar.",
    ],
  },
  {
    id: "batida-colcheias",
    title: "Batida em colcheias",
    category: "Ritmo",
    time: "7 min",
    bpmSugerido: 64,
    compassoSugerido: 4,
    intro: "Divida cada pulso em dois e mantenha a mão em movimento.",
    example: "1 e 2 e 3 e 4 e | ↓ ↑ ↓ ↑ ↓ ↑ ↓ ↑",
    steps: [
      "Abafe as cordas com a mão esquerda.",
      "Conte em voz alta a 64 BPM, tocando para baixo no número e para cima no 'e'.",
      "Acentue os tempos 2 e 4 sem acelerar.",
    ],
  },
  {
    id: "pentatonica-la-menor",
    title: "Pentatônica de Lá menor",
    category: "Escalas",
    time: "12 min",
    bpmSugerido: 60,
    compassoSugerido: 4,
    intro: "Explore a posição da quinta casa e crie frases curtas.",
    example: "E grave 5–8 | A 5–7 | D 5–7 | G 5–7 | B 5–8 | e 5–8",
    steps: [
      "Toque a sequência a 60 BPM, subindo e descendo.",
      "Identifique as notas Lá no padrão (E grave 5, D 7 e e 5).",
      "Improvise frases de quatro notas e termine em Lá.",
    ],
  },
  {
    id: "ouvido-terca-quinta",
    title: "Ouvido: terça e quinta",
    category: "Percepção",
    time: "6 min",
    bpmSugerido: 70,
    compassoSugerido: 4,
    intro: "Reconheça a distância entre duas notas antes de conferir no instrumento.",
    example: "Dó–Mi (terça maior) | Dó–Sol (quinta justa)",
    steps: [
      "Toque a casa 3 da corda Lá para ouvir Dó.",
      "Para Mi, toque a casa 2 da corda Ré. Para Sol, toque a casa 5 da mesma corda.",
      "Cante a segunda nota de cada par e depois confira no violão.",
    ],
  },
];
