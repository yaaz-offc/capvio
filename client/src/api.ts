import axios from 'axios';
import { useQuery } from '@tanstack/react-query';

export const api = axios.create({ baseURL: import.meta.env.VITE_API_BASE || '/api', withCredentials: true });
export const get = async <T = any>(url: string): Promise<T> => (await api.get(url)).data;
export const errMsg = (e: any, fallback: string) => e?.response?.data?.error || fallback;
export const coords = (i: any): [number, number] => [i.location?.coordinates?.[1] ?? 13.0827, i.location?.coordinates?.[0] ?? 80.2707];

export type Role = 'citizen' | 'operator' | 'verifier' | 'admin';
export type User = { id: string; name: string; email: string; phone: string; role: Role; city?: string };
export type Meta = { categories: string[]; statuses: string[]; cities: string[]; localities: Record<string, string[]> };

export function useMe() {
  return useQuery<User | null>({
    queryKey: ['me'],
    queryFn: async () => ((await get<{ user: User | null }>('/auth/me')).user ?? null),
    retry: false,
  });
}
export function useMeta() {
  return useQuery<Meta>({ queryKey: ['meta'], queryFn: () => get<Meta>('/meta'), staleTime: 300000 });
}
