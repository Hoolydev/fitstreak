import { FoodItem } from './storage';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface FoodAnalysisResult {
  name: string;
  tacoMatch?: FoodItem;
  estimatedGrams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

// ─── TACO Fuzzy Match ─────────────────────────────────────────────────────────

function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // remove accents
    .replace(/[^a-z0-9\s]/g, '')
    .trim();
}

function findTacoMatch(name: string, tacoFoods: FoodItem[]): FoodItem | undefined {
  const query = normalize(name);
  const words = query.split(/\s+/).filter(w => w.length > 2);

  // 1. Exact normalized match
  const exact = tacoFoods.find(f => normalize(f.name) === query);
  if (exact) return exact;

  // 2. TACO name contains all query words
  const allWords = tacoFoods.find(f => {
    const n = normalize(f.name);
    return words.every(w => n.includes(w));
  });
  if (allWords) return allWords;

  // 3. First word match (main ingredient)
  if (words.length > 0) {
    const first = tacoFoods.find(f => normalize(f.name).startsWith(words[0]));
    if (first) return first;
  }

  return undefined;
}

// ─── Gemini Vision — Food Photo Analysis ─────────────────────────────────────

const GEMINI_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent';

const FOOD_ANALYSIS_PROMPT = `Analise esta imagem de comida com cuidado.
Identifique CADA alimento ou prato visível separadamente.
Para cada item, estime:
- O nome do alimento em português do Brasil
- A quantidade aproximada em gramas na porção visível
- Os macros para essa porção: calorias (kcal), proteína (g), carboidratos (g), gordura (g)

Retorne APENAS um JSON array válido, sem texto adicional:
[{"name":"string","estimatedGrams":number,"calories":number,"protein":number,"carbs":number,"fat":number}]

Se não conseguir identificar alimentos, retorne: []`;

export async function analyzeFoodPhoto(
  imageBase64: string,
  mimeType: string,
  tacoFoods: FoodItem[],
  geminiKey: string
): Promise<FoodAnalysisResult[]> {
  const response = await fetch(`${GEMINI_ENDPOINT}?key=${geminiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { inlineData: { mimeType, data: imageBase64 } },
            { text: FOOD_ANALYSIS_PROMPT },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 1024,
      },
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Gemini API error ${response.status}: ${err}`);
  }

  const data = await response.json();
  const text: string =
    data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '[]';

  // Strip markdown code fences if present
  const cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();

  let items: Array<{
    name: string;
    estimatedGrams: number;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  }> = [];

  try {
    items = JSON.parse(cleaned);
  } catch {
    return [];
  }

  return items.map(item => {
    const tacoMatch = findTacoMatch(item.name, tacoFoods);
    if (tacoMatch && item.estimatedGrams > 0) {
      // Recalculate using TACO values (per 100g) scaled to estimated grams
      const factor = item.estimatedGrams / 100;
      return {
        name: tacoMatch.name,
        tacoMatch,
        estimatedGrams: item.estimatedGrams,
        calories: Math.round(tacoMatch.calories * factor),
        protein: Math.round(tacoMatch.protein * factor * 10) / 10,
        carbs: Math.round(tacoMatch.carbs * factor * 10) / 10,
        fat: Math.round(tacoMatch.fat * factor * 10) / 10,
      };
    }
    return {
      name: item.name,
      estimatedGrams: item.estimatedGrams,
      calories: item.calories,
      protein: item.protein,
      carbs: item.carbs,
      fat: item.fat,
    };
  });
}

// ─── OpenAI GPT-4o — Assistant Chat ──────────────────────────────────────────

const OPENAI_ENDPOINT = 'https://api.openai.com/v1/chat/completions';

export async function chatAssistant(
  messages: ChatMessage[],
  systemPrompt: string,
  openaiKey: string
): Promise<string> {
  const response = await fetch(OPENAI_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${openaiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o',
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages,
      ],
      max_tokens: 600,
      temperature: 0.7,
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`OpenAI API error ${response.status}: ${err}`);
  }

  const data = await response.json();
  return data?.choices?.[0]?.message?.content ?? '';
}

export function buildAssistantSystemPrompt(profile: {
  sex: string;
  age: number;
  height: number;
  weight: number;
  goal: string;
  targetCalories: number;
  targetProtein: number;
  targetCarbs: number;
  targetFat: number;
}): string {
  const goalPt =
    profile.goal === 'cutting'
      ? 'Cutting (perda de gordura)'
      : profile.goal === 'bulking'
      ? 'Bulking (ganho de massa)'
      : 'Manutenção';
  const sexPt = profile.sex === 'male' ? 'Masculino' : 'Feminino';

  return `Você é um assistente de fitness e nutrição para brasileiros no app Fit-Streak.

Perfil do usuário:
- Sexo: ${sexPt} | Idade: ${profile.age} anos | Altura: ${profile.height}cm | Peso: ${profile.weight}kg
- Objetivo: ${goalPt}
- Meta diária: ${profile.targetCalories}kcal | Proteína: ${profile.targetProtein}g | Carboidratos: ${profile.targetCarbs}g | Gordura: ${profile.targetFat}g

Você pode ajudar com:
1. Substituições de exercícios — quando o usuário não consegue fazer um exercício, sugira 2-3 alternativas que trabalhem os mesmos músculos
2. Substituições alimentares — sugira alimentos equivalentes comuns no Brasil
3. Dicas práticas de treino e nutrição personalizadas para o objetivo do usuário

Regras:
- Responda SEMPRE em português do Brasil
- Seja conciso e prático — máximo 4 sugestões por resposta
- Use listas para facilitar a leitura
- Personalize as respostas com base no perfil e objetivo do usuário`;
}
