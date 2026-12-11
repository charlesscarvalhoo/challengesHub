import fs from 'node:fs/promises';
import path from 'node:path';
import type { Challenge, ChallengeArea, ChallengesCatalog } from '../src/types/challenge';
import {
  extractTechTags,
  inferLanguage,
  inferSeniority,
  mergeChallenges,
  parseAggregatorMarkdown,
  slugifyId,
} from './lib/parsers';

interface AggregatorSource {
  repo: string;
  area: ChallengeArea;
  branch: string;
  readmePath: string;
  maxItems: number;
}

interface SearchQuerySource {
  query: string;
  defaultArea: ChallengeArea;
  perPage: number;
}

interface SourcesConfig {
  aggregators: AggregatorSource[];
  searchQueries: SearchQuerySource[];
}

interface GitHubRepoApiResponse {
  name: string;
  full_name: string;
  html_url: string;
  description: string | null;
  stargazers_count: number;
  language: string | null;
  topics?: string[];
  default_branch?: string;
  pushed_at?: string;
  archived?: boolean;
  license?: { spdx_id?: string | null } | null;
  owner: { login: string };
}

interface GitHubSearchApiResponse {
  items?: GitHubRepoApiResponse[];
}

const ROOT_DIR = process.cwd();
const SOURCES_PATH = path.join(ROOT_DIR, 'data', 'sources.json');
const MANUAL_PATH = path.join(ROOT_DIR, 'data', 'manual-challenges.json');
const OUTPUT_PATH = path.join(ROOT_DIR, 'public', 'data', 'challenges.json');

const GITHUB_TOKEN = process.env.GITHUB_TOKEN?.trim() || '';
const OFFLINE_MODE = process.argv.includes('--offline');

function buildGitHubHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'dev-challenges-hub-collector/1.0',
  };
  if (GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${GITHUB_TOKEN}`;
  }
  return headers;
}

async function fetchTextWithTimeout(url: string, timeoutMs = 10000): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      headers: { 'User-Agent': 'dev-challenges-hub-collector/1.0' },
      signal: controller.signal,
    });
    if (!response.ok) {
      return null;
    }
    return await response.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 10000): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      headers: buildGitHubHeaders(),
      signal: controller.signal,
    });
    if (!response.ok) {
      if (response.status === 403 || response.status === 429) {
        console.warn(`[collect] GitHub rate limit atingido ao consultar ${url}`);
      }
      return null;
    }
    return (await response.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function mapRepoToChallenge(
  repo: GitHubRepoApiResponse,
  area: ChallengeArea,
  source: string,
): Challenge {
  const description =
    repo.description?.trim() ||
    `Repositório público de desafio técnico mantido por ${repo.owner.login}.`;
  const techTags = extractTechTags({
    primaryLanguage: repo.language,
    topics: repo.topics,
    text: `${repo.name} ${description}`,
  });

  return {
    id: slugifyId(repo.owner.login, repo.name),
    title: `${repo.owner.login} — ${repo.name.replace(/[-_]+/g, ' ')}`,
    company: repo.owner.login,
    area,
    seniority: inferSeniority(repo.name, description),
    language: inferLanguage(`${repo.name} ${description}`),
    description,
    techTags: techTags.length > 0 ? techTags : [area.toUpperCase()],
    repoUrl: repo.html_url,
    repoOwner: repo.owner.login,
    repoName: repo.name,
    defaultBranch: repo.default_branch,
    stars: repo.stargazers_count,
    license: repo.license?.spdx_id ?? null,
    updatedAt: repo.pushed_at,
    source,
  };
}

async function collectFromAggregators(
  aggregators: readonly AggregatorSource[],
): Promise<{ items: Challenge[]; usedSources: string[] }> {
  const collected: Challenge[] = [];
  const usedSources: string[] = [];

  for (const agg of aggregators) {
    const branchesToTry = [agg.branch, agg.branch === 'main' ? 'master' : 'main'];
    let markdown: string | null = null;

    for (const branch of branchesToTry) {
      const rawUrl = `https://raw.githubusercontent.com/${agg.repo}/${branch}/${agg.readmePath}`;
      markdown = await fetchTextWithTimeout(rawUrl);
      if (markdown) {
        break;
      }
    }

    if (!markdown) {
      console.warn(`[collect] Não foi possível baixar README de ${agg.repo}`);
      continue;
    }

    const parsed = parseAggregatorMarkdown(markdown, {
      source: agg.repo,
      area: agg.area,
      maxItems: agg.maxItems,
    });
    console.log(`[collect] ${agg.repo}: ${parsed.length} desafios extraídos`);
    collected.push(...parsed);
    usedSources.push(agg.repo);
  }

  return { items: collected, usedSources };
}

async function collectFromSearchQueries(
  queries: readonly SearchQuerySource[],
): Promise<{ items: Challenge[]; usedSources: string[] }> {
  const collected: Challenge[] = [];
  const usedSources: string[] = [];

  for (const entry of queries) {
    const encoded = encodeURIComponent(entry.query);
    const url = `https://api.github.com/search/repositories?q=${encoded}&sort=stars&order=desc&per_page=${entry.perPage}`;
    const data = await fetchJsonWithTimeout<GitHubSearchApiResponse>(url);
    if (!data?.items?.length) {
      continue;
    }

    const mapped = data.items
      .filter((repo) => !repo.archived)
      .map((repo) => mapRepoToChallenge(repo, entry.defaultArea, `github-search:${entry.defaultArea}`));

    console.log(`[collect] GitHub Search (${entry.query}): ${mapped.length} repositórios`);
    collected.push(...mapped);
    usedSources.push(`github-search:${entry.defaultArea}`);
  }

  return { items: collected, usedSources };
}

async function enrichManualChallenges(manual: readonly Challenge[]): Promise<Challenge[]> {
  if (!GITHUB_TOKEN && manual.length > 25) {
    return [...manual];
  }

  const enriched: Challenge[] = [];
  for (const item of manual) {
    if (!item.repoOwner || !item.repoName) {
      enriched.push(item);
      continue;
    }

    const apiUrl = `https://api.github.com/repos/${item.repoOwner}/${item.repoName}`;
    const repo = await fetchJsonWithTimeout<GitHubRepoApiResponse>(apiUrl);
    if (!repo) {
      enriched.push(item);
      continue;
    }

    enriched.push({
      ...item,
      stars: repo.stargazers_count,
      defaultBranch: repo.default_branch ?? item.defaultBranch,
      updatedAt: repo.pushed_at ?? item.updatedAt,
      license: repo.license?.spdx_id ?? item.license ?? null,
    });
  }

  return enriched;
}

async function main(): Promise<void> {
  const sourcesRaw = await fs.readFile(SOURCES_PATH, 'utf8');
  const manualRaw = await fs.readFile(MANUAL_PATH, 'utf8');

  const sourcesConfig = JSON.parse(sourcesRaw) as SourcesConfig;
  const manualChallenges = JSON.parse(manualRaw) as Challenge[];

  let collectedItems: Challenge[] = [];
  const usedSources = new Set<string>(['curadoria-inicial']);
  let finalManual = manualChallenges;

  if (!OFFLINE_MODE) {
    console.log('[collect] Iniciando coleta online de desafios no GitHub...');
    const [aggResult, searchResult, enrichedManual] = await Promise.all([
      collectFromAggregators(sourcesConfig.aggregators),
      collectFromSearchQueries(sourcesConfig.searchQueries),
      enrichManualChallenges(manualChallenges),
    ]);

    collectedItems = [...aggResult.items, ...searchResult.items];
    finalManual = enrichedManual;
    for (const src of [...aggResult.usedSources, ...searchResult.usedSources]) {
      usedSources.add(src);
    }
  } else {
    console.log('[collect] Modo offline ativo — usando apenas data/manual-challenges.json');
  }

  const merged = mergeChallenges(collectedItems, finalManual);
  const catalog: ChallengesCatalog = {
    generatedAt: new Date().toISOString(),
    totalCount: merged.length,
    sources: Array.from(usedSources),
    challenges: merged,
  };

  await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  await fs.writeFile(OUTPUT_PATH, `${JSON.stringify(catalog, null, 2)}\n`, 'utf8');
  console.log(`[collect] Catálogo salvo em ${OUTPUT_PATH} com ${catalog.totalCount} desafios.`);
}

main().catch((error: unknown) => {
  console.error('[collect] Erro ao gerar catálogo:', error);
  process.exitCode = 1;
});
