import { useEffect } from 'react';
import { markExerciseInProgress } from '../lib/exitGuard.js';

// An exercise calls this with true once the child has started and until
// she sees her result; leaving then asks first (see exitGuard.js).
export function useExerciseInProgress(active) {
  useEffect(() => (active ? markExerciseInProgress() : undefined), [active]);
}
