'use client';

import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { AIPlatform } from '@/types/search-visibility';

export type ClientProviderKeys = {
  googleApiKey?: string;
  openaiApiKey?: string;
  perplexityApiKey?: string;
  anthropicApiKey?: string;
  serperApiKey?: string;
  tavilyApiKey?: string;
};

type ServerProviderStatus = {
  engines: AIPlatform[];
  hasGoogle: boolean;
  hasOpenAI: boolean;
  hasPerplexity: boolean;
  hasAnthropic: boolean;
  hasWebGrounding: boolean;
};

const STORAGE_KEY = 'brandradar_byok_keys_v1';
const CHANGE_EVENT = 'brandradar:byok-keys-changed';

function subscribe(callback: () => void) {
  window.addEventListener('storage', callback);
  window.addEventListener(CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(CHANGE_EVENT, callback);
  };
}

function getSnapshot(): string {
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? '{}';
  } catch {
    return '{}';
  }
}

function getServerSnapshot(): string {
  return '{}';
}

export function useProviderKeys() {
  const rawJson = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const keys = useMemo<ClientProviderKeys>(() => {
    try {
      const parsed = JSON.parse(rawJson) as ClientProviderKeys;
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }, [rawJson]);

  const saveKeys = useCallback((next: ClientProviderKeys) => {
    const cleaned: ClientProviderKeys = {};
    for (const [k, v] of Object.entries(next) as Array<[keyof ClientProviderKeys, string | undefined]>) {
      const trimmed = v?.trim();
      if (trimmed) cleaned[k] = trimmed;
    }
    try {
      if (Object.keys(cleaned).length === 0) {
        window.localStorage.removeItem(STORAGE_KEY);
      } else {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned));
      }
      window.dispatchEvent(new Event(CHANGE_EVENT));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const clearKeys = useCallback(() => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.dispatchEvent(new Event(CHANGE_EVENT));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const serverStatus = useQuery<ServerProviderStatus>({
    queryKey: ['provider-status'],
    queryFn: async () => {
      const res = await fetch('/api/providers');
      if (!res.ok) throw new Error('Failed to load provider status');
      return res.json();
    },
    staleTime: 60_000,
  });

  const activeEngines: AIPlatform[] = Array.from(
    new Set<AIPlatform>([
      ...(serverStatus.data?.engines ?? (['ChatGPT', 'Gemini'] as AIPlatform[])),
      ...(keys.openaiApiKey ? (['ChatGPT'] as AIPlatform[]) : []),
      ...(keys.googleApiKey ? (['Gemini'] as AIPlatform[]) : []),
      ...(keys.perplexityApiKey ? (['Perplexity'] as AIPlatform[]) : []),
      ...(keys.anthropicApiKey ? (['Claude'] as AIPlatform[]) : []),
    ]),
  );

  const hasWebGrounding = Boolean(
    serverStatus.data?.hasWebGrounding || keys.serperApiKey || keys.tavilyApiKey,
  );

  const customKeyCount = Object.values(keys).filter(Boolean).length;

  return {
    keys,
    saveKeys,
    clearKeys,
    customKeyCount,
    activeEngines,
    hasWebGrounding,
  };
}
