const GITHUB_SEGMENT_PATTERN = /^[A-Za-z0-9_.-]{1,100}$/;
const GITHUB_BRANCH_PATTERN = /^[A-Za-z0-9_./-]{1,120}$/;

export function isSafeGitHubSegment(value: string | undefined | null): value is string {
  if (!value) {
    return false;
  }
  const trimmed = value.trim();
  if (!trimmed || trimmed === '.' || trimmed === '..' || trimmed.includes('..')) {
    return false;
  }
  return GITHUB_SEGMENT_PATTERN.test(trimmed);
}

export function isSafeGitHubBranch(value: string | undefined | null): value is string {
  if (!value) {
    return false;
  }
  const trimmed = value.trim();
  if (
    !trimmed ||
    trimmed.startsWith('/') ||
    trimmed.endsWith('/') ||
    trimmed.includes('..') ||
    trimmed.includes('//')
  ) {
    return false;
  }
  return GITHUB_BRANCH_PATTERN.test(trimmed);
}

export function safeUrl(raw: string | undefined | null): string | undefined {
  if (!raw) {
    return undefined;
  }
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) {
    return undefined;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export function buildGitCloneCommand(
  owner: string | undefined,
  repo: string | undefined,
): string | null {
  if (!isSafeGitHubSegment(owner) || !isSafeGitHubSegment(repo)) {
    return null;
  }
  return `git clone https://github.com/${owner}/${repo}.git`;
}
