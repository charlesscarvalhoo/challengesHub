import { useState, useEffect } from 'react';
import type { Challenge, ChallengesCatalog } from '../types/challenge';
import { validateCatalogChallenges } from '../utils/validateChallenge';

export interface UseChallengesReturn {
  challenges: Challenge[];
  generatedAt: string | null;
  sources: string[];
  loading: boolean;
  error: string | null;
}

export function useChallenges(catalogUrl = './data/challenges.json'): UseChallengesReturn {
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [generatedAt, setGeneratedAt] = useState<string | null>(null);
  const [sources, setSources] = useState<string[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function loadCatalog(): Promise<void> {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(catalogUrl, { signal: controller.signal });
        if (!response.ok) {
          throw new Error(`Falha ao carregar catálogo (HTTP ${response.status}).`);
        }
        const payload = (await response.json()) as Partial<ChallengesCatalog>;
        if (!Array.isArray(payload.challenges)) {
          throw new Error('Formato inesperado no arquivo de catálogo.');
        }

        const validatedChallenges = validateCatalogChallenges(payload.challenges);
        const validatedSources = Array.isArray(payload.sources)
          ? payload.sources.filter((s): s is string => typeof s === 'string').slice(0, 50)
          : [];
        const validatedGeneratedAt =
          typeof payload.generatedAt === 'string' && !Number.isNaN(Date.parse(payload.generatedAt))
            ? payload.generatedAt
            : null;

        setChallenges(validatedChallenges);
        setGeneratedAt(validatedGeneratedAt);
        setSources(validatedSources);
      } catch (err: unknown) {
        if (controller.signal.aborted) {
          return;
        }
        const message =
          err instanceof Error ? err.message : 'Erro desconhecido ao carregar os desafios.';
        setError(message);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadCatalog();

    return () => {
      controller.abort();
    };
  }, [catalogUrl]);

  return { challenges, generatedAt, sources, loading, error };
}
