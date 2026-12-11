import type {
  Challenge,
  ChallengeArea,
  ChallengeLanguage,
  ChallengeSeniority,
} from '../../src/types/challenge';

export interface ParsedGitHubRepo {
  owner: string;
  repo: string;
  canonicalUrl: string;
}

export interface ParseMarkdownOptions {
  source: string;
  area: ChallengeArea;
  maxItems: number;
}

export interface TechTagInput {
  primaryLanguage?: string | null;
  topics?: readonly string[];
  text?: string;
}

const RESERVED_GITHUB_OWNERS = new Set([
  'topics',
  'orgs',
  'users',
  'search',
  'marketplace',
  'explore',
  'features',
  'sponsors',
  'pricing',
  'about',
  'settings',
  'login',
  'join',
  'issues',
  'pulls',
  'collections',
]);

const RESERVED_SUBPATHS = new Set([
  'issues',
  'pulls',
  'actions',
  'wiki',
  'releases',
  'discussions',
  'projects',
  'security',
  'stargazers',
  'forks',
  'commit',
  'commits',
  'compare',
]);

const TECH_PATTERNS: ReadonlyArray<{ label: string; regex: RegExp }> = [
  { label: 'TypeScript', regex: /\btypescript\b|\bts\b/i },
  { label: 'JavaScript', regex: /\bjavascript\b|\bjs\b/i },
  { label: 'React', regex: /\breact(?:\.?js)?\b(?!\s*native)/i },
  { label: 'React Native', regex: /\breact[\s-]?native\b/i },
  { label: 'Vue', regex: /\bvue(?:\.?js)?\b/i },
  { label: 'Angular', regex: /\bangular\b/i },
  { label: 'Next.js', regex: /\bnext(?:\.?js)?\b/i },
  { label: 'Node.js', regex: /\bnode(?:\.?js)?\b/i },
  { label: 'Python', regex: /\bpython\b/i },
  { label: 'Java', regex: /\bjava\b(?!script)/i },
  { label: 'Spring Boot', regex: /\bspring(?:\s*boot)?\b/i },
  { label: 'Go', regex: /\bgolang\b|\bgo\b/i },
  { label: 'Ruby', regex: /\bruby\b|\brails\b/i },
  { label: 'PHP', regex: /\bphp\b|\blaravel\b/i },
  { label: 'C#', regex: /\bc#|csharp|\.net|dotnet\b/i },
  { label: 'Rust', regex: /\brust\b/i },
  { label: 'Elixir', regex: /\belixir\b|\bphoenix\b/i },
  { label: 'Kotlin', regex: /\bkotlin\b/i },
  { label: 'Swift', regex: /\bswift\b/i },
  { label: 'Flutter', regex: /\bflutter\b|\bdart\b/i },
  { label: 'Android', regex: /\bandroid\b/i },
  { label: 'iOS', regex: /\bios\b/i },
  { label: 'HTML', regex: /\bhtml5?\b/i },
  { label: 'CSS', regex: /\bcss3?\b|\bsass\b|\bscss\b|\btailwind\b/i },
  { label: 'GraphQL', regex: /\bgraphql\b/i },
  { label: 'REST API', regex: /\brest(?:ful)?\b|\bapi\b/i },
  { label: 'PostgreSQL', regex: /\bpostgres(?:ql)?\b/i },
  { label: 'MongoDB', regex: /\bmongo(?:db)?\b/i },
  { label: 'Redis', regex: /\bredis\b/i },
  { label: 'SQL', regex: /\bsql\b|\bmysql\b|\bsqlite\b/i },
  { label: 'Docker', regex: /\bdocker\b/i },
  { label: 'Kubernetes', regex: /\bkubernetes\b|\bk8s\b/i },
  { label: 'Terraform', regex: /\bterraform\b|\biac\b/i },
  { label: 'AWS', regex: /\baws\b|\bamazon web services\b/i },
  { label: 'CI/CD', regex: /\bci\/?cd\b|\bgithub actions\b/i },
  { label: 'Cypress', regex: /\bcypress\b/i },
  { label: 'Playwright', regex: /\bplaywright\b/i },
  { label: 'Selenium', regex: /\bselenium\b/i },
  { label: 'Machine Learning', regex: /\bmachine[\s-]?learning\b|\bdata[\s-]?science\b/i },
  { label: 'Pandas', regex: /\bpandas\b|\bjupyter\b/i },
];

const PT_BR_INDICATOR =
  /[ãõçáéíóúâêôà]|(?:\b(?:desafio|teste|vaga|vagas|empresa|desenvolvedor|aplicacao|aplicação|sistema|para|com|pagamentos|dados|pratico|prático|tecnico|técnico|solucao|solução|avaliacao|avaliação|processo|seletivo)\b)/i;

export function slugifyId(owner: string, repo: string): string {
  return `${owner}-${repo}`
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function extractGitHubRepo(rawUrl: string): ParsedGitHubRepo | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    const host = parsed.hostname.toLowerCase();
    if (host !== 'github.com' && host !== 'www.github.com') {
      return null;
    }

    const segments = parsed.pathname
      .split('/')
      .map((part) => part.trim())
      .filter(Boolean);

    if (segments.length < 2) {
      return null;
    }

    const owner = segments[0];
    const rawRepo = segments[1];
    const extraSegment = segments[2];

    if (!owner || !rawRepo) {
      return null;
    }

    if (RESERVED_GITHUB_OWNERS.has(owner.toLowerCase())) {
      return null;
    }

    if (extraSegment && RESERVED_SUBPATHS.has(extraSegment.toLowerCase())) {
      return null;
    }

    if (segments.length > 2) {
      return null;
    }

    const repo = rawRepo.replace(/\.git$/i, '');
    if (!repo || repo.startsWith('.')) {
      return null;
    }

    return {
      owner,
      repo,
      canonicalUrl: `https://github.com/${owner}/${repo}`,
    };
  } catch {
    return null;
  }
}

export function inferLanguage(text: string): ChallengeLanguage {
  const normalized = text.trim();
  if (!normalized) {
    return 'pt-BR';
  }
  return PT_BR_INDICATOR.test(normalized) ? 'pt-BR' : 'en';
}

export function inferSeniority(name: string, description = ''): ChallengeSeniority {
  const combined = `${name} ${description}`;
  if (/\b(?:senior|sênior|sr\.?|staff|principal|lead|advanced|avançado)\b/i.test(combined)) {
    return 'senior';
  }
  if (/\b(?:pleno|mid[\s-]?level|intermediário|intermediate)\b/i.test(combined)) {
    return 'pleno';
  }
  if (/\b(?:junior|júnior|jr\.?|estágio|estagio|intern|entry[\s-]?level|iniciante)\b/i.test(combined)) {
    return 'junior';
  }
  return 'nao-especificado';
}

export function extractTechTags(input: TechTagInput): string[] {
  const combined = [
    input.primaryLanguage ?? '',
    ...(input.topics ?? []),
    input.text ?? '',
  ].join(' ');

  const found = new Set<string>();

  if (input.primaryLanguage) {
    const cleanPrimary = input.primaryLanguage.trim();
    if (cleanPrimary) {
      found.add(cleanPrimary);
    }
  }

  for (const { label, regex } of TECH_PATTERNS) {
    if (regex.test(combined)) {
      found.add(label);
    }
  }

  return Array.from(found).slice(0, 8);
}

function cleanMarkdownText(raw: string): string {
  return raw
    .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[`*_~]/g, '')
    .replace(/^[\s\-—–:|]+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseAggregatorMarkdown(
  markdown: string,
  options: ParseMarkdownOptions,
): Challenge[] {
  const results: Challenge[] = [];
  const seen = new Set<string>();
  const sourceSlug = options.source.toLowerCase();

  const lines = markdown.split(/\r?\n/);
  const linkRegex = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/;

  for (const line of lines) {
    if (results.length >= options.maxItems) {
      break;
    }

    const trimmed = line.trim();
    if (!trimmed || (!trimmed.startsWith('-') && !trimmed.startsWith('*') && !trimmed.startsWith('|'))) {
      continue;
    }

    const match = trimmed.match(linkRegex);
    if (!match) {
      continue;
    }

    const rawLabel = match[1] ?? '';
    const rawUrl = match[2] ?? '';
    const parsedRepo = extractGitHubRepo(rawUrl);

    if (!parsedRepo) {
      continue;
    }

    const fullNameLower = `${parsedRepo.owner}/${parsedRepo.repo}`.toLowerCase();
    if (fullNameLower === sourceSlug) {
      continue;
    }

    const id = slugifyId(parsedRepo.owner, parsedRepo.repo);
    if (seen.has(id)) {
      continue;
    }
    seen.add(id);

    const company = cleanMarkdownText(rawLabel) || parsedRepo.owner;
    const afterLink = trimmed.slice((match.index ?? 0) + match[0].length);
    const cleanedDescription = cleanMarkdownText(afterLink);
    const fallbackTitle = `${company} — ${parsedRepo.repo.replace(/[-_]+/g, ' ')}`;
    const description =
      cleanedDescription.length >= 12
        ? cleanedDescription
        : `Desafio técnico real da ${company} (${parsedRepo.owner}/${parsedRepo.repo}) indexado a partir de ${options.source}.`;

    const language = inferLanguage(`${company} ${parsedRepo.repo} ${description}`);
    const seniority = inferSeniority(parsedRepo.repo, description);
    const techTags = extractTechTags({
      text: `${parsedRepo.repo} ${description}`,
    });

    results.push({
      id,
      title: fallbackTitle,
      company,
      area: options.area,
      seniority,
      language,
      description,
      techTags: techTags.length > 0 ? techTags : [options.area.toUpperCase()],
      repoUrl: parsedRepo.canonicalUrl,
      repoOwner: parsedRepo.owner,
      repoName: parsedRepo.repo,
      source: options.source,
    });
  }

  return results;
}

export function mergeChallenges(
  collected: readonly Challenge[],
  manual: readonly Challenge[],
): Challenge[] {
  const byId = new Map<string, Challenge>();

  for (const item of collected) {
    byId.set(item.id, item);
  }

  for (const curated of manual) {
    const existing = byId.get(curated.id);
    if (existing) {
      byId.set(curated.id, {
        ...existing,
        ...curated,
        stars: curated.stars ?? existing.stars,
        updatedAt: curated.updatedAt ?? existing.updatedAt,
        license: curated.license ?? existing.license,
        defaultBranch: curated.defaultBranch ?? existing.defaultBranch,
        techTags: curated.techTags.length > 0 ? curated.techTags : existing.techTags,
      });
    } else {
      byId.set(curated.id, curated);
    }
  }

  return Array.from(byId.values()).sort((a, b) => {
    const featuredDiff = Number(Boolean(b.featured)) - Number(Boolean(a.featured));
    if (featuredDiff !== 0) {
      return featuredDiff;
    }
    const starsDiff = (b.stars ?? 0) - (a.stars ?? 0);
    if (starsDiff !== 0) {
      return starsDiff;
    }
    return a.title.localeCompare(b.title, 'pt-BR');
  });
}
