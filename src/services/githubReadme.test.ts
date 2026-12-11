import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  renderSafeMarkdown,
  fetchGitHubReadme,
  clearReadmeCache,
  MAX_README_BYTES,
} from './githubReadme';

describe('githubReadme — renderização segura de Markdown e fetch sob demanda', () => {
  beforeEach(() => {
    clearReadmeCache();
    vi.restoreAllMocks();
  });

  it('sanitiza scripts e URLs javascript: ao renderizar Markdown externo', () => {
    const malicious = `
# Desafio Seguro

<script>alert('xss')</script>
<img src="x" onerror="alert(1)" />
<a href="javascript:alert(1)">Clique aqui</a>

[Link válido](https://github.com/PicPay/picpay-desafio-backend)
    `;

    const html = renderSafeMarkdown(malicious, {
      owner: 'PicPay',
      repo: 'picpay-desafio-backend',
      branch: 'main',
    });

    expect(html).not.toContain('<script');
    expect(html).not.toContain('onerror');
    expect(html).not.toContain('javascript:');
    expect(html).toContain('https://github.com/PicPay/picpay-desafio-backend');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('target="_blank"');
  });

  it('reescreve links e imagens relativos para a URL absoluta do repositório GitHub', () => {
    const md = `
Veja o [guia de arquitetura](./docs/arch.md) e o diagrama:
![Diagrama](./assets/diagram.png)
    `;

    const html = renderSafeMarkdown(md, {
      owner: 'acme',
      repo: 'backend-test',
      branch: 'main',
    });

    expect(html).toContain('https://github.com/acme/backend-test/blob/main/docs/arch.md');
    expect(html).toContain('https://raw.githubusercontent.com/acme/backend-test/main/assets/diagram.png');
  });

  it('faz fallback de branch (main -> master) e armazena resultado em cache', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 404 })
      .mockResolvedValueOnce({
        ok: true,
        text: async () => '# Desafio Encontrado\nDetalhes do teste.',
      });

    vi.stubGlobal('fetch', fetchMock);

    const first = await fetchGitHubReadme({
      owner: 'acme',
      repo: 'challenge',
      defaultBranch: 'main',
    });

    expect(first.branch).toBe('master');
    expect(first.html).toContain('Desafio Encontrado');
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const second = await fetchGitHubReadme({
      owner: 'acme',
      repo: 'challenge',
      defaultBranch: 'main',
    });

    expect(second.html).toBe(first.html);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('bloqueia path traversal em owner/repo, remove tags proibidas e rejeita README > 512 KB', async () => {
    await expect(
      fetchGitHubReadme({ owner: '../evil', repo: 'test' }),
    ).rejects.toThrow(/inválido/i);

    const dirty = '<form action="https://evil.com"><input /></form><style>body{display:none}</style><img src="https://example.com/a.png" />';
    const sanitized = renderSafeMarkdown(dirty, {
      owner: 'acme',
      repo: 'app',
      branch: 'main',
    });
    expect(sanitized).not.toContain('<form');
    expect(sanitized).not.toContain('<style');
    expect(sanitized).toContain('referrerpolicy="no-referrer"');

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: true,
        headers: new Headers({ 'content-length': String(MAX_README_BYTES + 10) }),
        text: async () => 'x',
      }),
    );

    await expect(
      fetchGitHubReadme({ owner: 'acme', repo: 'huge-repo', defaultBranch: 'main' }),
    ).rejects.toThrow(/512 KB/i);
  });
});
