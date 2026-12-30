import { TRIVIA, type Trivia } from '../data/quiz'

export interface Question { prompt: string; options: string[]; answer: number; after: string }
export const QUESTIONS = 5
const shuffle = <T,>(list: readonly T[], random: () => number): T[] => {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]] }
  return out
}
/** Questions draw from the SSN, Chennai, and engineering trivia bank. */
export function makeQuiz(random: () => number): Question[] {
  return shuffle(TRIVIA, random).slice(0, QUESTIONS).map((f: Trivia, i) => {
    const byYears = i % 5 === 3, others = shuffle(TRIVIA.filter((x) => x.name !== f.name), random).slice(0, 3), all = shuffle([f, ...others], random)
    return {
      prompt: byYears ? `When did ${f.name} arrive?` : f.note, options: all.map((x) => (byYears ? x.years : x.name)), answer: all.indexOf(f),
      after: byYears ? f.note : `${f.name}, ${f.years}.`,
    }
  })
}
