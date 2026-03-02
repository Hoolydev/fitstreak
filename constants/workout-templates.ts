// ─── Workout Templates ────────────────────────────────────────────────────────
// All exercise names must match exactly what's in constants/exercises.ts

export interface TemplateExercise {
  name: string;
  sets: number;
  reps: number;
}

export interface TemplateDay {
  letter: string;        // "A", "B", "C" …
  label: string;         // "Peito + Tríceps"
  exercises: TemplateExercise[];
}

export interface WorkoutModality {
  id: string;
  name: string;          // "Treino ABCD"
  subtitle: string;      // "4 dias · Hipertrofia"
  icon: string;          // Ionicons name
  description: string;   // short paragraph
  days: TemplateDay[];   // empty = "Treino Livre"
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const ex = (name: string, sets: number, reps: number): TemplateExercise => ({ name, sets, reps });

// ─── Templates ────────────────────────────────────────────────────────────────

export const WORKOUT_MODALITIES: WorkoutModality[] = [
  // ── 0. Treino Livre ─────────────────────────────────────────────────────────
  {
    id: 'free',
    name: 'Treino Livre',
    subtitle: 'Sem template',
    icon: 'create-outline',
    description: 'Monte do zero escolhendo qualquer exercício do banco de dados.',
    days: [],
  },

  // ── 1. Full Body ─────────────────────────────────────────────────────────────
  {
    id: 'fullbody',
    name: 'Full Body',
    subtitle: '1 dia · 2-3×/semana',
    icon: 'body-outline',
    description: 'Treina todos os grupos musculares em cada sessão. Ideal para iniciantes ou quem treina 2-3 vezes por semana.',
    days: [
      {
        letter: 'A',
        label: 'Corpo Completo',
        exercises: [
          ex('Agachamento', 4, 10),
          ex('Supino com Halteres', 4, 10),
          ex('Remada Curvada com Barra', 4, 10),
          ex('Desenvolvimento militar com barra', 3, 12),
          ex('Rosca Direta com Barra', 3, 12),
          ex('Tríceps pulley corda', 3, 12),
          ex('Elevação de Panturrilhas', 3, 15),
        ],
      },
    ],
  },

  // ── 2. AB — Superior / Inferior ──────────────────────────────────────────────
  {
    id: 'ab',
    name: 'Treino AB',
    subtitle: '2 dias · 4×/semana',
    icon: 'bar-chart-outline',
    description: 'Alterna superior e inferior. Permite maior volume por grupo muscular. Ótimo para intermediários.',
    days: [
      {
        letter: 'A',
        label: 'Superior',
        exercises: [
          ex('Supino com Halteres', 4, 10),
          ex('Supino Inclinado com Halteres', 3, 12),
          ex('Puxada Alta', 4, 10),
          ex('Remada Curvada com Barra', 3, 12),
          ex('Desenvolvimento militar com barra', 3, 12),
          ex('Elevação lateral de braços com halteres', 3, 15),
          ex('Rosca Direta com Barra', 3, 12),
          ex('Tríceps pulley corda', 3, 12),
        ],
      },
      {
        letter: 'B',
        label: 'Inferior',
        exercises: [
          ex('Agachamento', 4, 10),
          ex('Leg Press', 4, 12),
          ex('Cadeira extensora', 3, 15),
          ex('Mesa flexora', 3, 15),
          ex('Stiff com barra', 3, 12),
          ex('Elevação Pélvica Com Barra', 3, 15),
          ex('Elevação de Panturrilhas', 4, 20),
        ],
      },
    ],
  },

  // ── 3. ABC — Push / Pull / Pernas ─────────────────────────────────────────────
  {
    id: 'abc',
    name: 'Treino ABC',
    subtitle: '3 dias · Push · Pull · Legs',
    icon: 'git-branch-outline',
    description: 'Divide em empurrar, puxar e pernas. Excelente equilíbrio entre volume e recuperação para intermediários.',
    days: [
      {
        letter: 'A',
        label: 'Push — Empurrar',
        exercises: [
          ex('Supino com Halteres', 4, 10),
          ex('Supino Inclinado com Halteres', 3, 12),
          ex('Voador na Máquina', 3, 12),
          ex('Desenvolvimento militar com barra', 4, 10),
          ex('Elevação lateral de braços com halteres', 4, 15),
          ex('Tríceps pulley corda', 3, 12),
          ex('Tríceps Francês com Halteres', 3, 12),
        ],
      },
      {
        letter: 'B',
        label: 'Pull — Puxar',
        exercises: [
          ex('Puxada Alta', 4, 10),
          ex('Remada Curvada com Barra', 4, 10),
          ex('Serrote', 3, 12),
          ex('Voador invertido', 3, 15),
          ex('Rosca Direta com Barra', 3, 12),
          ex('Rosca martelo', 3, 12),
          ex('Rosca concentrada', 3, 12),
        ],
      },
      {
        letter: 'C',
        label: 'Legs — Pernas',
        exercises: [
          ex('Agachamento', 4, 10),
          ex('Leg Press', 4, 12),
          ex('Cadeira extensora', 3, 15),
          ex('Mesa flexora', 3, 15),
          ex('Stiff com barra', 3, 12),
          ex('Elevação Pélvica Com Barra', 3, 15),
          ex('Elevação de Panturrilhas', 4, 20),
        ],
      },
    ],
  },

  // ── 4. ABCD — 4 Dias ─────────────────────────────────────────────────────────
  {
    id: 'abcd',
    name: 'Treino ABCD',
    subtitle: '4 dias · Hipertrofia',
    icon: 'albums-outline',
    description: 'Split de 4 dias com alto volume por grupo muscular. Ideal para intermediários e avançados que treinam 4-5 vezes por semana.',
    days: [
      {
        letter: 'A',
        label: 'Peito + Tríceps',
        exercises: [
          ex('Supino', 4, 10),
          ex('Supino Inclinado com Halteres', 4, 10),
          ex('Crucifixo com halteres', 3, 12),
          ex('Voador na Máquina', 3, 12),
          ex('Paralelas', 3, 12),
          ex('Tríceps pulley corda', 4, 12),
          ex('Tríceps testa com barra', 3, 10),
          ex('Tríceps Francês com Halteres', 3, 12),
        ],
      },
      {
        letter: 'B',
        label: 'Costas + Bíceps',
        exercises: [
          ex('Puxada Alta', 4, 10),
          ex('Barra fixa', 3, 8),
          ex('Remada Curvada com Barra', 4, 10),
          ex('Serrote', 3, 12),
          ex('Pullover com haltere', 3, 12),
          ex('Rosca Direta com Barra', 4, 12),
          ex('Rosca martelo', 3, 12),
          ex('Rosca concentrada', 3, 12),
        ],
      },
      {
        letter: 'C',
        label: 'Pernas',
        exercises: [
          ex('Agachamento', 4, 10),
          ex('Leg Press', 4, 12),
          ex('Agachamento na Máquina Hack', 3, 12),
          ex('Cadeira extensora', 3, 15),
          ex('Mesa flexora', 3, 15),
          ex('Stiff com barra', 3, 12),
          ex('Elevação Pélvica Com Barra', 3, 15),
          ex('Elevação de Panturrilhas', 4, 20),
        ],
      },
      {
        letter: 'D',
        label: 'Ombros + Trapézio',
        exercises: [
          ex('Desenvolvimento Arnold', 4, 10),
          ex('Desenvolvimento militar com barra', 3, 10),
          ex('Elevação lateral de braços com halteres', 4, 15),
          ex('Elevação frontal com halteres', 3, 12),
          ex('Voador invertido', 3, 15),
          ex('Face Pull', 3, 15),
          ex('Encolhimento com Halteres', 3, 15),
        ],
      },
    ],
  },

  // ── 5. PPL — Push Pull Legs (6 dias) ─────────────────────────────────────────
  {
    id: 'ppl',
    name: 'Push Pull Legs',
    subtitle: '3 dias · Repete 2×/semana',
    icon: 'repeat-outline',
    description: 'O PPL é ciclo de 3 dias que se repete: Push → Pull → Legs → descanso → repetir. Alto volume, ideal para avançados.',
    days: [
      {
        letter: 'Push',
        label: 'Empurrar — Peito · Ombro · Tríceps',
        exercises: [
          ex('Supino com Halteres', 4, 10),
          ex('Supino Inclinado com Halteres', 4, 10),
          ex('Crucifixo com halteres', 3, 12),
          ex('Desenvolvimento Arnold', 4, 12),
          ex('Elevação lateral de braços com halteres', 4, 15),
          ex('Elevação frontal com halteres', 3, 12),
          ex('Tríceps pulley corda', 4, 12),
          ex('Tríceps testa com barra', 3, 10),
        ],
      },
      {
        letter: 'Pull',
        label: 'Puxar — Costas · Bíceps · Trapézio',
        exercises: [
          ex('Barra fixa', 4, 8),
          ex('Remada Curvada com Barra', 4, 10),
          ex('Puxada Alta', 3, 12),
          ex('Serrote', 3, 12),
          ex('Face Pull', 3, 15),
          ex('Rosca Direta com Barra', 4, 12),
          ex('Rosca martelo', 3, 12),
          ex('Rosca concentrada', 3, 12),
        ],
      },
      {
        letter: 'Legs',
        label: 'Pernas — Quad · Posterior · Glúteos · Panturrilha',
        exercises: [
          ex('Agachamento', 4, 8),
          ex('Leg Press', 4, 10),
          ex('Cadeira extensora', 3, 15),
          ex('Mesa flexora', 3, 15),
          ex('Stiff com barra', 4, 10),
          ex('Elevação Pélvica Com Barra', 3, 12),
          ex('Elevação de Panturrilhas', 4, 20),
        ],
      },
    ],
  },

  // ── 6. Bro Split — 5 Dias ─────────────────────────────────────────────────────
  {
    id: 'bro',
    name: 'Bro Split',
    subtitle: '5 dias · 1 músculo/dia',
    icon: 'flame-outline',
    description: 'Um grupo muscular por sessão com altíssimo volume. Clássico de fisiculturismo, ideal para avançados com 5 dias na semana.',
    days: [
      {
        letter: 'A',
        label: 'Peito',
        exercises: [
          ex('Supino', 4, 10),
          ex('Supino Inclinado com Halteres', 4, 10),
          ex('Supino com Halteres', 3, 12),
          ex('Crucifixo com halteres', 3, 12),
          ex('Voador na Máquina', 3, 12),
          ex('Cross over polia Alta', 3, 15),
          ex('Paralelas', 3, 10),
        ],
      },
      {
        letter: 'B',
        label: 'Costas',
        exercises: [
          ex('Barra fixa', 4, 8),
          ex('Puxada Alta', 4, 10),
          ex('Remada Curvada com Barra', 4, 10),
          ex('Serrote', 3, 12),
          ex('Remada Sentada com Cabo', 3, 12),
          ex('Pullover com haltere', 3, 12),
        ],
      },
      {
        letter: 'C',
        label: 'Pernas',
        exercises: [
          ex('Agachamento', 4, 10),
          ex('Leg Press', 4, 12),
          ex('Cadeira extensora', 3, 15),
          ex('Mesa flexora', 3, 15),
          ex('Stiff com barra', 3, 12),
          ex('Elevação Pélvica Com Barra', 3, 15),
          ex('Elevação de Panturrilhas', 4, 20),
        ],
      },
      {
        letter: 'D',
        label: 'Ombros',
        exercises: [
          ex('Desenvolvimento Arnold', 4, 10),
          ex('Desenvolvimento militar com barra', 3, 12),
          ex('Elevação lateral de braços com halteres', 4, 15),
          ex('Elevação frontal com halteres', 3, 12),
          ex('Voador invertido', 3, 15),
          ex('Face Pull', 3, 15),
          ex('Encolhimento com Halteres', 4, 15),
        ],
      },
      {
        letter: 'E',
        label: 'Braços',
        exercises: [
          ex('Rosca Direta com Barra', 4, 12),
          ex('Rosca Scott com Barra W', 3, 12),
          ex('Rosca martelo', 3, 12),
          ex('Rosca concentrada', 3, 12),
          ex('Tríceps pulley corda', 4, 12),
          ex('Tríceps testa com barra', 3, 10),
          ex('Tríceps Francês com Halteres', 3, 12),
        ],
      },
    ],
  },
];
