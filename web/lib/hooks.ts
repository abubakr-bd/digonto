import { useMutation, useQuery, useQueryClient, type UseQueryOptions } from '@tanstack/react-query';
import { api } from './api';

export function useApiQuery<T = any>(
  key: unknown[],
  path: string,
  query?: Record<string, string | undefined>,
  options?: Omit<UseQueryOptions<T>, 'queryKey' | 'queryFn'>,
) {
  return useQuery<T>({
    queryKey: key,
    queryFn: () => api<T>('GET', path, undefined, query),
    ...options,
  });
}

export function useApiMutation<T = any, V = any>(
  method: 'POST' | 'PATCH' | 'PUT' | 'DELETE',
  path: (vars: V) => string,
  invalidate: unknown[][] = [],
) {
  const qc = useQueryClient();
  return useMutation<T, Error, V>({
    mutationFn: (vars: V) => api<T>(method, path(vars), vars),
    onSuccess: () => {
      for (const key of invalidate) void qc.invalidateQueries({ queryKey: key });
    },
  });
}

export function useInvalidate() {
  const qc = useQueryClient();
  return (keys: unknown[][]) => {
    for (const key of keys) void qc.invalidateQueries({ queryKey: key });
  };
}

export function askDigonto(prompt: string, send = false) {
  window.dispatchEvent(new CustomEvent('digonto:ask', { detail: { prompt, send } }));
}
