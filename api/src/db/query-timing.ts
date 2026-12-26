import { performance } from 'node:perf_hooks';

export const timeOperation = async <T>(
  op: () => Promise<T>,
  emit: (result: 'success' | 'failure', durationMs: number) => void
): Promise<T> => {
  const start = performance.now();
  const emitSafely = (result: 'success' | 'failure') => {
    try {
      emit(result, performance.now() - start);
    } catch {
      return;
    }
  };

  try {
    const result = await op();
    emitSafely('success');
    return result;
  } catch (err) {
    emitSafely('failure');
    throw err;
  }
};
