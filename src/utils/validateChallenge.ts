import {
  AREAS,
  type Challenge,
  type ChallengeArea,
  type ChallengeLanguage,
  type ChallengeSeniority,
} from '../types/challenge';
import { isSafeGitHubBranch, isSafeGitHubSegment, safeUrl } from './safeUrl';

const VALID_AREAS = new Set<string>(AREAS.map((a) => a.id));
const VALID_SENIORITIES = new Set<string>(['junior', 'pleno', 'senior', 'nao-especificado']);
const VALID_LANGUAGES = new Set<string>(['pt-BR', 'en']);
const SAFE_ID_PATTERN = /^[a-z0-9][a-z0-9_-]{0,120}$/i;

function readTrimmedString(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') {
    return '';
  }
  return value.trim().slice(0, maxLength);
}

export function validateChallenge(raw: unknown): Challenge | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  const obj = raw as Record<string, unknown>;

  const id = readTrimmedString(obj.id, 120);
  const title = readTrimmedString(obj.title, 200);
  const company = readTrimmedString(obj.company, 120);
  const area = readTrimmedString(obj.area, 30);
  const repoUrl = safeUrl(typeof obj.repoUrl === 'string' ? obj.repoUrl : undefined);

  if (!id || !SAFE_ID_PATTERN.test(id) || !title || !company || !VALID_AREAS.has(area) || !repoUrl) {
    return null;
  }

  const rawSeniority = readTrimmedString(obj.seniority, 30);
  const seniority: ChallengeSeniority = VALID_SENIORITIES.has(rawSeniority)
    ? (rawSeniority as ChallengeSeniority)
    : 'nao-especificado';

  const rawLanguage = readTrimmedString(obj.language, 10);
  const language: ChallengeLanguage = VALID_LANGUAGES.has(rawLanguage)
    ? (rawLanguage as ChallengeLanguage)
    : 'pt-BR';

  const description = readTrimmedString(obj.description, 600);
  const source = readTrimmedString(obj.source, 120) || 'comunidade';

  const techTags = Array.isArray(obj.techTags)
    ? obj.techTags
        .filter((item): item is string => typeof item === 'string')
        .map((tag) => tag.trim().slice(0, 40))
        .filter(Boolean)
        .slice(0, 12)
    : [];

  const rawOwner = typeof obj.repoOwner === 'string' ? obj.repoOwner.trim() : undefined;
  const rawName = typeof obj.repoName === 'string' ? obj.repoName.trim() : undefined;
  const rawBranch = typeof obj.defaultBranch === 'string' ? obj.defaultBranch.trim() : undefined;

  const repoOwner = isSafeGitHubSegment(rawOwner) ? rawOwner : undefined;
  const repoName = isSafeGitHubSegment(rawName) ? rawName : undefined;
  const defaultBranch = isSafeGitHubBranch(rawBranch) ? rawBranch : undefined;

  const stars =
    typeof obj.stars === 'number' && Number.isFinite(obj.stars) && obj.stars >= 0
      ? Math.floor(obj.stars)
      : undefined;

  const license =
    typeof obj.license === 'string'
      ? obj.license.trim().slice(0, 40)
      : obj.license === null
        ? null
        : undefined;

  const updatedAt =
    typeof obj.updatedAt === 'string' && !Number.isNaN(Date.parse(obj.updatedAt))
      ? obj.updatedAt
      : undefined;

  return {
    id,
    title,
    company,
    area: area as ChallengeArea,
    seniority,
    language,
    description,
    techTags,
    repoUrl,
    repoOwner,
    repoName,
    defaultBranch,
    stars,
    license,
    source,
    updatedAt,
    featured: Boolean(obj.featured),
  };
}

export function validateCatalogChallenges(rawItems: readonly unknown[]): Challenge[] {
  const seen = new Set<string>();
  const valid: Challenge[] = [];

  for (const item of rawItems) {
    const validated = validateChallenge(item);
    if (!validated || seen.has(validated.id)) {
      continue;
    }
    seen.add(validated.id);
    valid.push(validated);
  }

  return valid;
}
