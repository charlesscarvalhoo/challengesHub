import MarkdownIt from 'markdown-it';
import DOMPurify from 'dompurify';
import type { Config as DOMPurifyConfig } from 'dompurify';
import { isSafeGitHubBranch, isSafeGitHubSegment, safeUrl } from '../utils/safeUrl';

export interface ReadmeRepoContext {
  owner: string;
  repo: string;
  branch: string;
}

export interface FetchReadmeParams {
  owner: string;
  repo: string;
  defaultBranch?: string;
  signal?: AbortSignal;
}

export interface FetchedReadme {
  branch: string;
  html: string;
  rawUrl: string;
}

export const MAX_README_BYTES = 512 * 1024;
const README_TIMEOUT_MS = 12_000;

export const README_PURIFY_CONFIG: DOMPurifyConfig = {
  ALLOWED_TAGS: [
    'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
    'p', 'br', 'hr', 'blockquote', 'pre', 'code',
    'ul', 'ol', 'li', 'strong', 'em', 'del', 's',
    'a', 'img', 'table', 'thead', 'tbody', 'tr', 'th', 'td',
    'details', 'summary', 'kbd', 'sup', 'sub',
  ],
  ALLOWED_ATTR: [
    'href', 'title', 'alt', 'src', 'target', 'rel',
    'align', 'colspan', 'rowspan', 'loading', 'referrerpolicy',
  ],
  FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'textarea', 'select'],
  ALLOW_DATA_ATTR: false,
};

const md = new MarkdownIt({
  html: true,
  linkify: true,
  typographer: false,
});

const readmeCache = new Map<string, FetchedReadme>();

export function clearReadmeCache(): void {
  readmeCache.clear();
}

function isRelativeUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.startsWith('#')) {
    return false;
  }
  return !/^[a-z][a-z0-9+.-]*:/i.test(trimmed) && !trimmed.startsWith('//');
}

function resolveSafeRelativePath(relativePath: string, baseUrl: string): string | null {
  const cleanedSegments = relativePath
    .split('/')
    .map((part) => part.trim())
    .filter((part) => part !== '' && part !== '.' && part !== '..');

  if (cleanedSegments.length === 0) {
    return null;
  }
  return safeUrl(`${baseUrl}/${cleanedSegments.join('/')}`) ?? null;
}

export function renderSafeMarkdown(markdown: string, context: ReadmeRepoContext): string {
  const boundedMarkdown = markdown.slice(0, MAX_README_BYTES);
  const rawHtml = md.render(boundedMarkdown);
  const sanitized = DOMPurify.sanitize(rawHtml, README_PURIFY_CONFIG);

  if (typeof document === 'undefined') {
    return sanitized;
  }

  const template = document.createElement('template');
  template.innerHTML = sanitized;

  const hasSafeContext =
    isSafeGitHubSegment(context.owner) &&
    isSafeGitHubSegment(context.repo) &&
    isSafeGitHubBranch(context.branch);

  const blobBase = hasSafeContext
    ? `https://github.com/${context.owner}/${context.repo}/blob/${context.branch}`
    : null;
  const rawBase = hasSafeContext
    ? `https://raw.githubusercontent.com/${context.owner}/${context.repo}/${context.branch}`
    : null;

  const anchors = template.content.querySelectorAll('a');
  for (const anchor of anchors) {
    const href = anchor.getAttribute('href') ?? '';
    if (isRelativeUrl(href)) {
      const resolved = blobBase ? resolveSafeRelativePath(href, blobBase) : null;
      if (resolved) {
        anchor.setAttribute('href', resolved);
        anchor.setAttribute('target', '_blank');
        anchor.setAttribute('rel', 'noopener noreferrer');
      } else {
        anchor.removeAttribute('href');
      }
      continue;
    }

    if (href.startsWith('#')) {
      continue;
    }

    const validated = safeUrl(href);
    if (!validated) {
      anchor.removeAttribute('href');
      continue;
    }

    anchor.setAttribute('href', validated);
    anchor.setAttribute('target', '_blank');
    anchor.setAttribute('rel', 'noopener noreferrer');
  }

  const images = template.content.querySelectorAll('img');
  for (const img of images) {
    const src = img.getAttribute('src') ?? '';
    if (isRelativeUrl(src)) {
      const resolved = rawBase ? resolveSafeRelativePath(src, rawBase) : null;
      if (resolved) {
        img.setAttribute('src', resolved);
        img.setAttribute('loading', 'lazy');
        img.setAttribute('referrerpolicy', 'no-referrer');
      } else {
        img.remove();
      }
      continue;
    }

    const validated = safeUrl(src);
    if (!validated) {
      img.remove();
      continue;
    }
    img.setAttribute('src', validated);
    img.setAttribute('loading', 'lazy');
    img.setAttribute('referrerpolicy', 'no-referrer');
  }

  return DOMPurify.sanitize(template.innerHTML, README_PURIFY_CONFIG);
}

async function fetchWithTimeout(url: string, externalSignal?: AbortSignal): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), README_TIMEOUT_MS);

  const onExternalAbort = (): void => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timer);
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

export async function fetchGitHubReadme(params: FetchReadmeParams): Promise<FetchedReadme> {
  if (!isSafeGitHubSegment(params.owner) || !isSafeGitHubSegment(params.repo)) {
    throw new Error('Identificador de repositório GitHub inválido.');
  }

  const cacheKey = `${params.owner}/${params.repo}`.toLowerCase();
  const cached = readmeCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const validDefaultBranch = isSafeGitHubBranch(params.defaultBranch)
    ? params.defaultBranch
    : undefined;

  const branchCandidates = Array.from(
    new Set([validDefaultBranch, 'main', 'master'].filter((b): b is string => Boolean(b))),
  );
  const fileCandidates = ['README.md', 'readme.md', 'Readme.md'];

  for (const filename of fileCandidates) {
    for (const branch of branchCandidates) {
      const rawUrl = `https://raw.githubusercontent.com/${params.owner}/${params.repo}/${branch}/${filename}`;
      const response = await fetchWithTimeout(rawUrl, params.signal);
      if (!response.ok) {
        continue;
      }

      const contentLengthHeader = response.headers?.get?.('content-length');
      const declaredBytes = contentLengthHeader ? Number(contentLengthHeader) : 0;
      if (Number.isFinite(declaredBytes) && declaredBytes > MAX_README_BYTES) {
        throw new Error('O README.md excede o limite de segurança (512 KB). Abra diretamente no GitHub.');
      }

      const markdown = await response.text();
      if (markdown.length > MAX_README_BYTES) {
        throw new Error('O README.md excede o limite de segurança (512 KB). Abra diretamente no GitHub.');
      }

      const html = renderSafeMarkdown(markdown, {
        owner: params.owner,
        repo: params.repo,
        branch,
      });

      const result: FetchedReadme = { branch, html, rawUrl };
      readmeCache.set(cacheKey, result);
      return result;
    }
  }

  throw new Error('README.md não encontrado neste repositório público.');
}
