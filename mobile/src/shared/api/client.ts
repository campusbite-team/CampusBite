import { QueryClient } from '@tanstack/react-query';
import { create } from 'axios';
import { retryRead } from './retry';

export const api = create({ baseURL: process.env.EXPO_PUBLIC_API_URL, timeout: 10000 });
export const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: retryRead, staleTime: 30000 }, mutations: { retry: false } },
});
