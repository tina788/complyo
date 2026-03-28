'use client'

import { createContext, useContext, useState, useCallback, useMemo } from 'react'
import { computeScore } from '@/lib/scores'
import type { DiagAnswers, ScoreResult } from '@/lib/scores'

interface DiagCtx {
  sr: ScoreResult
  syncAnswers: (a: DiagAnswers) => void
}

const DEFAULT_SR: ScoreResult = computeScore(Array(10).fill(null))

const DiagContext = createContext<DiagCtx>({
  sr: DEFAULT_SR,
  syncAnswers: () => undefined,
})

export function DiagProvider({ children }: { children: React.ReactNode }) {
  const [answers, setAnswers] = useState<DiagAnswers>(Array(10).fill(null))

  // syncAnswers is stable — empty deps
  const syncAnswers = useCallback((a: DiagAnswers) => {
    setAnswers([...a])
  }, [])

  // Memoize value so consumers only re-render when answers change
  const value = useMemo<DiagCtx>(() => ({
    sr: computeScore(answers),
    syncAnswers,
  }), [answers, syncAnswers])

  return (
    <DiagContext.Provider value={value}>
      {children}
    </DiagContext.Provider>
  )
}

export function useDiag() {
  return useContext(DiagContext)
}
