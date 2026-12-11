import { useState, useCallback, useMemo, useEffect } from 'react';
import type {
  ProgressStatus,
  UserChallengeProgress,
  UserProgressMap,
} from '../types/challenge';
import { safeUrl } from '../utils/safeUrl';

const STORAGE_KEY = 'dev-challenges-hub:progress:v1';
const VALID_STATUSES = new Set<ProgressStatus>(['todo', 'in_progress', 'done']);
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const SAFE_CHALLENGE_ID = /^[a-z0-9][a-z0-9_-]{0,120}$/i;

export const MAX_IMPORT_FILE_BYTES = 512 * 1024;
export const MAX_PROGRESS_ENTRIES = 1000;

const EMPTY_PROGRESS: UserChallengeProgress = {
  status: 'todo',
  favorite: false,
  notes: '',
  solutionUrl: '',
  updatedAt: '',
};

export interface ProgressSummary {
  totalTracked: number;
  inProgress: number;
  done: number;
  favorites: number;
}

export interface ImportResult {
  ok: boolean;
  importedCount?: number;
  error?: string;
}

export function isSafeProgressKey(key: string): boolean {
  return !FORBIDDEN_KEYS.has(key) && SAFE_CHALLENGE_ID.test(key);
}

export function validateImportFile(file: File): { ok: boolean; error?: string } {
  const lowerName = file.name.toLowerCase();
  const hasJsonExtension = lowerName.endsWith('.json');
  const allowedMime =
    file.type === '' || file.type === 'application/json' || file.type === 'text/plain';

  if (!hasJsonExtension || !allowedMime) {
    return { ok: false, error: 'Selecione um arquivo .json válido.' };
  }
  if (file.size === 0) {
    return { ok: false, error: 'O arquivo JSON selecionado está vazio.' };
  }
  if (file.size > MAX_IMPORT_FILE_BYTES) {
    return { ok: false, error: 'O arquivo excede o limite de 512 KB.' };
  }
  return { ok: true };
}

function sanitizeProgressEntry(raw: unknown): UserChallengeProgress | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  const status =
    typeof obj.status === 'string' && VALID_STATUSES.has(obj.status as ProgressStatus)
      ? (obj.status as ProgressStatus)
      : 'todo';
  const favorite = Boolean(obj.favorite);
  const notes = typeof obj.notes === 'string' ? obj.notes.slice(0, 2000) : '';
  const solutionUrl =
    typeof obj.solutionUrl === 'string' ? (safeUrl(obj.solutionUrl) ?? '') : '';
  const updatedAt =
    typeof obj.updatedAt === 'string' && !Number.isNaN(Date.parse(obj.updatedAt))
      ? obj.updatedAt
      : new Date().toISOString();

  return { status, favorite, notes, solutionUrl, updatedAt };
}

function extractSafeProgressMap(source: Record<string, unknown>): UserProgressMap {
  const safeMap: UserProgressMap = Object.create(null) as UserProgressMap;
  let count = 0;

  for (const key of Object.keys(source)) {
    if (count >= MAX_PROGRESS_ENTRIES) {
      break;
    }
    if (!isSafeProgressKey(key)) {
      continue;
    }
    const sanitized = sanitizeProgressEntry(source[key]);
    if (sanitized) {
      safeMap[key] = sanitized;
      count += 1;
    }
  }

  return Object.assign({}, safeMap);
}

function loadInitialProgress(): UserProgressMap {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw || raw.length > MAX_IMPORT_FILE_BYTES) {
      return {};
    }
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    return extractSafeProgressMap(parsed as Record<string, unknown>);
  } catch {
    return {};
  }
}

export interface UseUserProgressReturn {
  progressMap: UserProgressMap;
  summary: ProgressSummary;
  getProgress: (challengeId: string) => UserChallengeProgress;
  setStatus: (challengeId: string, status: ProgressStatus) => void;
  toggleFavorite: (challengeId: string) => void;
  updateNotes: (challengeId: string, notes: string, solutionUrl: string) => void;
  exportProgressJson: () => string;
  importProgressJson: (jsonText: string) => ImportResult;
}

export function useUserProgress(): UseUserProgressReturn {
  const [progressMap, setProgressMap] = useState<UserProgressMap>(loadInitialProgress);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progressMap));
    } catch {
      // Ignore quota errors in private browsing modes
    }
  }, [progressMap]);

  const getProgress = useCallback(
    (challengeId: string): UserChallengeProgress => {
      if (!isSafeProgressKey(challengeId)) {
        return EMPTY_PROGRESS;
      }
      return Object.prototype.hasOwnProperty.call(progressMap, challengeId)
        ? (progressMap[challengeId] ?? EMPTY_PROGRESS)
        : EMPTY_PROGRESS;
    },
    [progressMap],
  );

  const setStatus = useCallback((challengeId: string, status: ProgressStatus): void => {
    if (!isSafeProgressKey(challengeId)) {
      return;
    }
    setProgressMap((prev) => {
      const current = prev[challengeId] ?? EMPTY_PROGRESS;
      return {
        ...prev,
        [challengeId]: {
          ...current,
          status,
          updatedAt: new Date().toISOString(),
        },
      };
    });
  }, []);

  const toggleFavorite = useCallback((challengeId: string): void => {
    if (!isSafeProgressKey(challengeId)) {
      return;
    }
    setProgressMap((prev) => {
      const current = prev[challengeId] ?? EMPTY_PROGRESS;
      return {
        ...prev,
        [challengeId]: {
          ...current,
          favorite: !current.favorite,
          updatedAt: new Date().toISOString(),
        },
      };
    });
  }, []);

  const updateNotes = useCallback(
    (challengeId: string, notes: string, solutionUrl: string): void => {
      if (!isSafeProgressKey(challengeId)) {
        return;
      }
      const validatedSolution = safeUrl(solutionUrl) ?? '';
      setProgressMap((prev) => {
        const current = prev[challengeId] ?? EMPTY_PROGRESS;
        return {
          ...prev,
          [challengeId]: {
            ...current,
            notes: notes.slice(0, 2000),
            solutionUrl: validatedSolution,
            updatedAt: new Date().toISOString(),
          },
        };
      });
    },
    [],
  );

  const exportProgressJson = useCallback((): string => {
    return JSON.stringify(
      {
        version: 1,
        exportedAt: new Date().toISOString(),
        progress: progressMap,
      },
      null,
      2,
    );
  }, [progressMap]);

  const importProgressJson = useCallback((jsonText: string): ImportResult => {
    if (jsonText.length > MAX_IMPORT_FILE_BYTES) {
      return { ok: false, error: 'O conteúdo JSON excede o limite de 512 KB.' };
    }

    try {
      const parsed: unknown = JSON.parse(jsonText);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return { ok: false, error: 'Formato JSON inválido.' };
      }
      const root = parsed as Record<string, unknown>;
      const hasProgressEnvelope =
        Object.prototype.hasOwnProperty.call(root, 'progress') &&
        root.progress &&
        typeof root.progress === 'object' &&
        !Array.isArray(root.progress);

      const sourceObj = hasProgressEnvelope
        ? (root.progress as Record<string, unknown>)
        : root;

      const imported = extractSafeProgressMap(sourceObj);
      const count = Object.keys(imported).length;
      if (count === 0) {
        return { ok: false, error: 'Nenhum registro de progresso válido encontrado no arquivo.' };
      }

      setProgressMap((prev) => {
        const mergedEntries = Object.entries({ ...prev, ...imported }).slice(0, MAX_PROGRESS_ENTRIES);
        return Object.fromEntries(mergedEntries);
      });
      return { ok: true, importedCount: count };
    } catch {
      return { ok: false, error: 'Não foi possível ler o arquivo JSON. Verifique a sintaxe.' };
    }
  }, []);

  const summary = useMemo<ProgressSummary>(() => {
    let inProgress = 0;
    let done = 0;
    let favorites = 0;

    for (const entry of Object.values(progressMap)) {
      if (entry.status === 'in_progress') {
        inProgress += 1;
      } else if (entry.status === 'done') {
        done += 1;
      }
      if (entry.favorite) {
        favorites += 1;
      }
    }

    return {
      totalTracked: inProgress + done,
      inProgress,
      done,
      favorites,
    };
  }, [progressMap]);

  return {
    progressMap,
    summary,
    getProgress,
    setStatus,
    toggleFavorite,
    updateNotes,
    exportProgressJson,
    importProgressJson,
  };
}
