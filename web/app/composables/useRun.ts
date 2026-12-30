import type { Action } from '~~/server/services/actions'
import type { SaveResult } from './useEditor'

type Run = (action: Action) => Promise<SaveResult>
const key = Symbol('run') as InjectionKey<Run>

// Die Protokollseite stellt bereit, wie Änderungen gespeichert werden
export const provideRun = (run: Run) => provide(key, run)
export const useRun = () => inject(key)!
