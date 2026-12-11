import { describe, it, expect } from 'vitest';
import {
  extractGitHubRepo,
  parseAggregatorMarkdown,
  inferLanguage,
  inferSeniority,
  extractTechTags,
  mergeChallenges,
  slugifyId,
} from './parsers';
import type { Challenge } from '../../src/types/challenge';

describe('parsers — coleta e normalização de desafios', () => {
  describe('extractGitHubRepo', () => {
    it('extrai owner e repo de uma URL padrão do GitHub', () => {
      const result = extractGitHubRepo('https://github.com/PicPay/picpay-desafio-backend/');
      expect(result).toEqual({
        owner: 'PicPay',
        repo: 'picpay-desafio-backend',
        canonicalUrl: 'https://github.com/PicPay/picpay-desafio-backend',
      });
    });

    it('ignora links que apontam para arquivos internos ou rotas especiais do GitHub', () => {
      expect(extractGitHubRepo('https://github.com/topics/take-home-test')).toBeNull();
      expect(extractGitHubRepo('https://github.com/PicPay/picpay-desafio-backend/issues')).toBeNull();
      expect(extractGitHubRepo('https://example.com/desafio')).toBeNull();
    });

    it('remove sufixo .git e query string da URL do repositório', () => {
      const result = extractGitHubRepo('https://github.com/woovibr/jobs.git?tab=readme');
      expect(result).toEqual({
        owner: 'woovibr',
        repo: 'jobs',
        canonicalUrl: 'https://github.com/woovibr/jobs',
      });
    });
  });

  describe('parseAggregatorMarkdown', () => {
    it('extrai desafios únicos de listas Markdown ignorando links irrelevantes', () => {
      const md = `
# Lista de Desafios
- [PicPay](https://github.com/PicPay/picpay-desafio-backend) - Desafio de pagamentos em Java
- [PicPay duplicado](https://github.com/PicPay/picpay-desafio-backend/)
* [Badge](https://img.shields.io/badge/license-MIT-blue.svg)
- [iFood Backend](https://github.com/ifood/ifood-backend-advanced-test) — Microsserviços e cache
- [Contribua](https://github.com/backend-br/desafios/issues)
      `;

      const items = parseAggregatorMarkdown(md, {
        source: 'backend-br/desafios',
        area: 'backend',
        maxItems: 10,
      });

      expect(items).toHaveLength(2);
      expect(items[0]).toMatchObject({
        id: 'picpay-picpay-desafio-backend',
        company: 'PicPay',
        area: 'backend',
        repoOwner: 'PicPay',
        repoName: 'picpay-desafio-backend',
        source: 'backend-br/desafios',
      });
      expect(items[1]).toMatchObject({
        id: 'ifood-ifood-backend-advanced-test',
        company: 'iFood Backend',
        area: 'backend',
      });
    });

    it('respeita o limite maxItems ao parsear listas extensas', () => {
      const md = [
        '- [Empresa A](https://github.com/org-a/challenge-a)',
        '- [Empresa B](https://github.com/org-b/challenge-b)',
        '- [Empresa C](https://github.com/org-c/challenge-c)',
      ].join('\n');

      const items = parseAggregatorMarkdown(md, {
        source: 'lista-teste',
        area: 'frontend',
        maxItems: 2,
      });

      expect(items).toHaveLength(2);
    });
  });

  describe('inferLanguage', () => {
    it('detecta pt-BR quando há palavras ou acentos em português', () => {
      expect(inferLanguage('Desafio técnico para vaga de backend com pagamentos')).toBe('pt-BR');
      expect(inferLanguage('Teste pratico de aplicacao web')).toBe('pt-BR');
    });

    it('detecta en para descrições em inglês', () => {
      expect(inferLanguage('Backend engineering take-home assignment with PostgreSQL')).toBe('en');
    });
  });

  describe('inferSeniority', () => {
    it('identifica júnior, pleno e sênior por palavras-chave', () => {
      expect(inferSeniority('picpay-jr-devops-challenge', 'Vaga junior')).toBe('junior');
      expect(inferSeniority('mid-level-backend', 'Pleno')).toBe('pleno');
      expect(inferSeniority('senior-frontend-test', 'Staff/Senior engineer')).toBe('senior');
      expect(inferSeniority('acme-challenge', 'Build a REST API')).toBe('nao-especificado');
    });
  });

  describe('extractTechTags', () => {
    it('normaliza tecnologias a partir da linguagem, topics e descrição sem duplicatas', () => {
      const tags = extractTechTags({
        primaryLanguage: 'TypeScript',
        topics: ['react', 'nodejs', 'docker', 'take-home-test'],
        text: 'API REST com PostgreSQL, React e Kubernetes',
      });

      expect(tags).toContain('TypeScript');
      expect(tags).toContain('React');
      expect(tags).toContain('Node.js');
      expect(tags).toContain('Docker');
      expect(tags).toContain('PostgreSQL');
      expect(tags).toContain('Kubernetes');
      expect(new Set(tags).size).toBe(tags.length);
    });
  });

  describe('mergeChallenges', () => {
    it('prioriza metadados da curadoria manual preservando estrelas e updatedAt enriquecidos', () => {
      const collected: Challenge[] = [
        {
          id: slugifyId('PicPay', 'picpay-desafio-backend'),
          title: 'picpay-desafio-backend',
          company: 'PicPay',
          area: 'backend',
          seniority: 'nao-especificado',
          language: 'pt-BR',
          description: 'Raw GitHub description',
          techTags: ['Java'],
          repoUrl: 'https://github.com/PicPay/picpay-desafio-backend',
          repoOwner: 'PicPay',
          repoName: 'picpay-desafio-backend',
          stars: 2400,
          updatedAt: '2026-01-10T00:00:00Z',
          source: 'backend-br/desafios',
        },
        {
          id: 'acme-frontend-test',
          title: 'Acme Frontend',
          company: 'Acme',
          area: 'frontend',
          seniority: 'junior',
          language: 'en',
          description: 'Build a dashboard',
          techTags: ['React'],
          repoUrl: 'https://github.com/acme/frontend-test',
          repoOwner: 'acme',
          repoName: 'frontend-test',
          stars: 42,
          source: 'github-search',
        },
      ];

      const manual: Challenge[] = [
        {
          id: 'picpay-picpay-desafio-backend',
          title: 'PicPay Simplificado',
          company: 'PicPay',
          area: 'backend',
          seniority: 'pleno',
          language: 'pt-BR',
          description: 'Descrição curada manualmente',
          techTags: ['Java', 'REST API'],
          repoUrl: 'https://github.com/PicPay/picpay-desafio-backend',
          repoOwner: 'PicPay',
          repoName: 'picpay-desafio-backend',
          source: 'curadoria-inicial',
          featured: true,
        },
      ];

      const merged = mergeChallenges(collected, manual);
      expect(merged).toHaveLength(2);
      const picpay = merged.find((c) => c.id === 'picpay-picpay-desafio-backend');
      expect(picpay).toMatchObject({
        title: 'PicPay Simplificado',
        description: 'Descrição curada manualmente',
        stars: 2400,
        updatedAt: '2026-01-10T00:00:00Z',
        featured: true,
      });
    });
  });
});
