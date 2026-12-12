import { useEffect } from 'react';
import { markExerciseInProgress } from '../lib/exitGuard.js';

// An exercise calls this with true once the child has started and until
// she sees her result; leaving then asks first (see exitGuard.js). A game
// passes kind 'game': the question is then « Quitter le jeu ? ».
export function useExerciseInProgress(active, kind = 'exercise') {
  useEffect(() => (active ? markExerciseInProgress(kind) : undefined), [active, kind]);
}
