import { describe, it, expect } from 'vitest';
import { validateChallenge, validateCatalogChallenges } from './validateChallenge';

describe('validateChallenge — validação runtime na fronteira do catálogo', () => {
  it('aceita e normaliza um desafio válido', () => {
    const result = validateChallenge({
      id: 'picpay-backend',
      title: 'PicPay Simplificado',
      company: 'PicPay',
      area: 'backend',
      seniority: 'pleno',
      language: 'pt-BR',
      description: 'API REST de pagamentos',
      techTags: ['Java', 'REST API'],
      repoUrl: 'https://github.com/PicPay/picpay-desafio-backend',
      repoOwner: 'PicPay',
      repoName: 'picpay-desafio-backend',
      defaultBranch: 'main',
      stars: 2300,
      source: 'curadoria-inicial',
    });

    expect(result).toMatchObject({
      id: 'picpay-backend',
      repoOwner: 'PicPay',
      repoName: 'picpay-desafio-backend',
      defaultBranch: 'main',
      stars: 2300,
    });
  });

  it('rejeita registros com repoUrl insegura, área inválida ou id malicioso', () => {
    expect(
      validateChallenge({
        id: 'evil-xss',
        title: 'XSS',
        company: 'Evil',
        area: 'backend',
        repoUrl: 'javascript:alert(1)',
      }),
    ).toBeNull();

    expect(
      validateChallenge({
        id: '__proto__',
        title: 'Proto',
        company: 'Evil',
        area: 'backend',
        repoUrl: 'https://github.com/a/b',
      }),
    ).toBeNull();

    expect(
      validateChallenge({
        id: 'bad-area',
        title: 'Area',
        company: 'Acme',
        area: 'hacking',
        repoUrl: 'https://github.com/a/b',
      }),
    ).toBeNull();
  });

  it('descarta repoOwner/repoName/defaultBranch com path traversal e deduplica catálogo', () => {
    const list = validateCatalogChallenges([
      {
        id: 'safe-1',
        title: 'Desafio 1',
        company: 'Acme',
        area: 'devops',
        repoUrl: 'https://github.com/acme/devops',
        repoOwner: '../evil',
        repoName: 'repo',
        defaultBranch: '../../etc/passwd',
      },
      {
        id: 'safe-1',
        title: 'Duplicado',
        company: 'Acme',
        area: 'devops',
        repoUrl: 'https://github.com/acme/devops',
      },
      null,
      'invalid',
    ]);

    expect(list).toHaveLength(1);
    expect(list[0]?.repoOwner).toBeUndefined();
    expect(list[0]?.defaultBranch).toBeUndefined();
  });
});
