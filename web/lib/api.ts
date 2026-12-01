import { getRuntime } from './runtime';

export async function api<T = any>(
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
  path: string,
  body?: any,
  query?: Record<string, string | undefined>,
): Promise<T> {
  const rt = await getRuntime();
  const cleanQuery: Record<string, string> = {};
  if (query) for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== '') cleanQuery[k] = v;
  const res = await rt.call<T>(method, path, body, cleanQuery);
  if (method !== 'GET') void rt.persist();
  return res;
}

export const q = (method: Parameters<typeof api>[0], path: string, body?: any, query?: Record<string, string | undefined>) =>
  () => api(method, path, body, query);
