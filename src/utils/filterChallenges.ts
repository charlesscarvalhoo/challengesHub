import {
  AREAS,
  DEFAULT_FILTERS,
  type Challenge,
  type ChallengeArea,
  type ChallengeLanguage,
  type ChallengeSeniority,
  type FilterState,
  type ProgressFilter,
  type SortOption,
  type UserProgressMap,
} from '../types/challenge';

export interface TagCount {
  tag: string;
  count: number;
}

export type AreaCounts = Record<ChallengeArea | 'all', number>;

const VALID_AREAS = new Set<string>(['all', ...AREAS.map((a) => a.id)]);
const VALID_SENIORITIES = new Set<string>(['all', 'junior', 'pleno', 'senior', 'nao-especificado']);
const VALID_LANGUAGES = new Set<string>(['all', 'pt-BR', 'en']);
const VALID_PROGRESS = new Set<string>(['all', 'favorites', 'todo', 'in_progress', 'done']);
const VALID_SORTS = new Set<string>(['featured', 'stars', 'recent', 'alpha']);

export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function matchesQuery(challenge: Challenge, normalizedQuery: string): boolean {
  if (!normalizedQuery) {
    return true;
  }
  const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
  const haystack = normalizeSearchText(
    [
      challenge.title,
      challenge.company,
      challenge.description,
      challenge.area,
      ...challenge.techTags,
    ].join(' '),
  );
  return tokens.every((token) => haystack.includes(token));
}

function matchesProgress(
  challengeId: string,
  filter: ProgressFilter,
  progressMap: UserProgressMap,
): boolean {
  if (filter === 'all') {
    return true;
  }
  const entry = progressMap[challengeId];
  if (filter === 'favorites') {
    return Boolean(entry?.favorite);
  }
  const status = entry?.status ?? 'todo';
  return status === filter;
}

export function filterAndSortChallenges(
  challenges: readonly Challenge[],
  filters: FilterState,
  progressMap: UserProgressMap,
): Challenge[] {
  const normalizedQuery = normalizeSearchText(filters.query);
  const normalizedTag = normalizeSearchText(filters.tag);

  const filtered = challenges.filter((challenge) => {
    if (filters.area !== 'all' && challenge.area !== filters.area) {
      return false;
    }
    if (filters.seniority !== 'all' && challenge.seniority !== filters.seniority) {
      return false;
    }
    if (filters.language !== 'all' && challenge.language !== filters.language) {
      return false;
    }
    if (
      normalizedTag &&
      !challenge.techTags.some((tag) => normalizeSearchText(tag) === normalizedTag)
    ) {
      return false;
    }
    if (!matchesProgress(challenge.id, filters.progress, progressMap)) {
      return false;
    }
    return matchesQuery(challenge, normalizedQuery);
  });

  return [...filtered].sort((a, b) => {
    switch (filters.sort) {
      case 'stars':
        return (b.stars ?? 0) - (a.stars ?? 0) || a.title.localeCompare(b.title, 'pt-BR');
      case 'recent': {
        const timeA = a.updatedAt ? Date.parse(a.updatedAt) : 0;
        const timeB = b.updatedAt ? Date.parse(b.updatedAt) : 0;
        return timeB - timeA || (b.stars ?? 0) - (a.stars ?? 0);
      }
      case 'alpha':
        return a.title.localeCompare(b.title, 'pt-BR');
      case 'featured':
      default: {
        const featDiff = Number(Boolean(b.featured)) - Number(Boolean(a.featured));
        if (featDiff !== 0) {
          return featDiff;
        }
        return (b.stars ?? 0) - (a.stars ?? 0) || a.title.localeCompare(b.title, 'pt-BR');
      }
    }
  });
}

export function countByArea(challenges: readonly Challenge[]): AreaCounts {
  const counts: AreaCounts = {
    all: challenges.length,
    frontend: 0,
    backend: 0,
    fullstack: 0,
    mobile: 0,
    qa: 0,
    devops: 0,
    data: 0,
  };

  for (const challenge of challenges) {
    counts[challenge.area] += 1;
  }

  return counts;
}

export function getPopularTags(challenges: readonly Challenge[], limit = 12): TagCount[] {
  const tally = new Map<string, number>();

  for (const challenge of challenges) {
    for (const rawTag of challenge.techTags) {
      const tag = rawTag.trim();
      if (!tag) {
        continue;
      }
      tally.set(tag, (tally.get(tag) ?? 0) + 1);
    }
  }

  return Array.from(tally.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'pt-BR'))
    .slice(0, limit);
}

export function parseFiltersFromSearch(search: string): FilterState {
  const params = new URLSearchParams(search);
  const query = (params.get('q') ?? '').slice(0, 120);
  const area = params.get('area') ?? 'all';
  const seniority = params.get('seniority') ?? 'all';
  const language = params.get('lang') ?? 'all';
  const tag = (params.get('tag') ?? '').slice(0, 50);
  const progress = params.get('progress') ?? 'all';
  const sort = params.get('sort') ?? 'featured';

  return {
    query,
    area: VALID_AREAS.has(area) ? (area as ChallengeArea | 'all') : DEFAULT_FILTERS.area,
    seniority: VALID_SENIORITIES.has(seniority)
      ? (seniority as ChallengeSeniority | 'all')
      : DEFAULT_FILTERS.seniority,
    language: VALID_LANGUAGES.has(language)
      ? (language as ChallengeLanguage | 'all')
      : DEFAULT_FILTERS.language,
    tag,
    progress: VALID_PROGRESS.has(progress)
      ? (progress as ProgressFilter)
      : DEFAULT_FILTERS.progress,
    sort: VALID_SORTS.has(sort) ? (sort as SortOption) : DEFAULT_FILTERS.sort,
  };
}

export function serializeFiltersToSearch(filters: FilterState): string {
  const params = new URLSearchParams();
  if (filters.query.trim()) {
    params.set('q', filters.query.trim());
  }
  if (filters.area !== 'all') {
    params.set('area', filters.area);
  }
  if (filters.seniority !== 'all') {
    params.set('seniority', filters.seniority);
  }
  if (filters.language !== 'all') {
    params.set('lang', filters.language);
  }
  if (filters.tag.trim()) {
    params.set('tag', filters.tag.trim());
  }
  if (filters.progress !== 'all') {
    params.set('progress', filters.progress);
  }
  if (filters.sort !== 'featured') {
    params.set('sort', filters.sort);
  }
  return params.toString();
}

export function hasActiveFilters(filters: FilterState): boolean {
  return (
    filters.query.trim() !== '' ||
    filters.area !== 'all' ||
    filters.seniority !== 'all' ||
    filters.language !== 'all' ||
    filters.tag.trim() !== '' ||
    filters.progress !== 'all'
  );
}

export function pickRandomChallenge(
  challenges: readonly Challenge[],
  currentId?: string,
  rng: () => number = Math.random,
): Challenge | null {
  if (challenges.length === 0) {
    return null;
  }
  if (challenges.length === 1) {
    return challenges[0] ?? null;
  }
  const pool = currentId ? challenges.filter((c) => c.id !== currentId) : challenges;
  const effectivePool = pool.length > 0 ? pool : challenges;
  const index = Math.floor(rng() * effectivePool.length);
  return effectivePool[index] ?? effectivePool[0] ?? null;
}
