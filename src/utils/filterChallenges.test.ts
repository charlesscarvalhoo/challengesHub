import { describe, it, expect } from 'vitest';
import {
  filterAndSortChallenges,
  countByArea,
  getPopularTags,
  parseFiltersFromSearch,
  serializeFiltersToSearch,
  pickRandomChallenge,
} from './filterChallenges';
import {
  DEFAULT_FILTERS,
  type Challenge,
  type UserProgressMap,
} from '../types/challenge';

const SAMPLE_CHALLENGES: Challenge[] = [
  {
    id: 'picpay-backend',
    title: 'PicPay Simplificado — Transferências',
    company: 'PicPay',
    area: 'backend',
    seniority: 'pleno',
    language: 'pt-BR',
    description: 'API REST de pagamentos com transações atômicas',
    techTags: ['Java', 'REST API', 'PostgreSQL'],
    repoUrl: 'https://github.com/PicPay/picpay-desafio-backend',
    stars: 2300,
    updatedAt: '2026-04-01T00:00:00Z',
    source: 'curadoria-inicial',
    featured: true,
  },
  {
    id: 'bytebase-takehome',
    title: 'Bytebase Engineering Take-Home',
    company: 'Bytebase',
    area: 'fullstack',
    seniority: 'senior',
    language: 'en',
    description: 'Database DevOps engineering challenge with Go and TypeScript',
    techTags: ['Go', 'TypeScript', 'PostgreSQL'],
    repoUrl: 'https://github.com/bytebase/takehome',
    stars: 500,
    updatedAt: '2026-09-15T00:00:00Z',
    source: 'curadoria-inicial',
    featured: false,
  },
  {
    id: 'iuricode-frontend',
    title: 'Desafios Frontend com Figma',
    company: 'IuriCode',
    area: 'frontend',
    seniority: 'junior',
    language: 'pt-BR',
    description: 'Interfaces responsivas com HTML, CSS e React',
    techTags: ['React', 'CSS', 'TypeScript'],
    repoUrl: 'https://github.com/iuricode/desafios-frontend',
    stars: 1200,
    updatedAt: '2026-07-20T00:00:00Z',
    source: 'curadoria-inicial',
    featured: false,
  },
];

const SAMPLE_PROGRESS: UserProgressMap = {
  'picpay-backend': {
    status: 'done',
    favorite: true,
    notes: 'Feito em Java 21',
    solutionUrl: 'https://github.com/dev/picpay-solution',
    updatedAt: '2026-10-01T00:00:00Z',
  },
  'iuricode-frontend': {
    status: 'in_progress',
    favorite: false,
    notes: '',
    solutionUrl: '',
    updatedAt: '2026-10-02T00:00:00Z',
  },
};

describe('filterChallenges — busca, filtros combinados, ordenação e URL sync', () => {
  it('faz busca textual ignorando acentos e maiúsculas', () => {
    const result = filterAndSortChallenges(
      SAMPLE_CHALLENGES,
      { ...DEFAULT_FILTERS, query: 'transferencias atomicas' },
      SAMPLE_PROGRESS,
    );
    expect(result.map((c) => c.id)).toEqual(['picpay-backend']);
  });

  it('combina filtros de área, senioridade, idioma e tag', () => {
    const result = filterAndSortChallenges(
      SAMPLE_CHALLENGES,
      {
        ...DEFAULT_FILTERS,
        area: 'fullstack',
        seniority: 'senior',
        language: 'en',
        tag: 'Go',
      },
      SAMPLE_PROGRESS,
    );
    expect(result.map((c) => c.id)).toEqual(['bytebase-takehome']);
  });

  it('filtra por progresso do usuário (favoritos, concluídos, em andamento, a fazer)', () => {
    expect(
      filterAndSortChallenges(
        SAMPLE_CHALLENGES,
        { ...DEFAULT_FILTERS, progress: 'favorites' },
        SAMPLE_PROGRESS,
      ).map((c) => c.id),
    ).toEqual(['picpay-backend']);

    expect(
      filterAndSortChallenges(
        SAMPLE_CHALLENGES,
        { ...DEFAULT_FILTERS, progress: 'done' },
        SAMPLE_PROGRESS,
      ).map((c) => c.id),
    ).toEqual(['picpay-backend']);

    expect(
      filterAndSortChallenges(
        SAMPLE_CHALLENGES,
        { ...DEFAULT_FILTERS, progress: 'todo' },
        SAMPLE_PROGRESS,
      ).map((c) => c.id),
    ).toEqual(['bytebase-takehome']);
  });

  it('ordena por estrelas, mais recentes e alfabeticamente sem mutar o array original', () => {
    const snapshot = [...SAMPLE_CHALLENGES];

    const byStars = filterAndSortChallenges(
      SAMPLE_CHALLENGES,
      { ...DEFAULT_FILTERS, sort: 'stars' },
      {},
    );
    expect(byStars.map((c) => c.id)).toEqual([
      'picpay-backend',
      'iuricode-frontend',
      'bytebase-takehome',
    ]);

    const byRecent = filterAndSortChallenges(
      SAMPLE_CHALLENGES,
      { ...DEFAULT_FILTERS, sort: 'recent' },
      {},
    );
    expect(byRecent.map((c) => c.id)).toEqual([
      'bytebase-takehome',
      'iuricode-frontend',
      'picpay-backend',
    ]);

    const byAlpha = filterAndSortChallenges(
      SAMPLE_CHALLENGES,
      { ...DEFAULT_FILTERS, sort: 'alpha' },
      {},
    );
    expect(byAlpha.map((c) => c.id)).toEqual([
      'bytebase-takehome',
      'iuricode-frontend',
      'picpay-backend',
    ]);

    expect(SAMPLE_CHALLENGES).toEqual(snapshot);
  });

  it('calcula contadores por área e tags populares corretamente', () => {
    const counts = countByArea(SAMPLE_CHALLENGES);
    expect(counts.all).toBe(3);
    expect(counts.backend).toBe(1);
    expect(counts.frontend).toBe(1);
    expect(counts.fullstack).toBe(1);
    expect(counts.devops).toBe(0);

    const popular = getPopularTags(SAMPLE_CHALLENGES, 3);
    expect(popular[0]?.tag).toBe('PostgreSQL');
    expect(popular[0]?.count).toBe(2);
  });

  it('serializa e restaura filtros válidos de URLSearchParams ignorando valores inválidos', () => {
    const search = serializeFiltersToSearch({
      ...DEFAULT_FILTERS,
      query: 'react',
      area: 'frontend',
      language: 'pt-BR',
      sort: 'stars',
    });

    expect(search).toContain('q=react');
    expect(search).toContain('area=frontend');
    expect(search).toContain('lang=pt-BR');
    expect(search).toContain('sort=stars');

    const restored = parseFiltersFromSearch(`?${search}&seniority=invalido`);
    expect(restored).toEqual({
      ...DEFAULT_FILTERS,
      query: 'react',
      area: 'frontend',
      language: 'pt-BR',
      seniority: 'all',
      sort: 'stars',
    });
  });

  it('sorteia desafio aleatório evitando repetir o atual quando há mais de uma opção', () => {
    expect(pickRandomChallenge([], undefined)).toBeNull();
    expect(pickRandomChallenge([SAMPLE_CHALLENGES[0]!], 'picpay-backend')?.id).toBe(
      'picpay-backend',
    );
    const picked = pickRandomChallenge(SAMPLE_CHALLENGES, 'picpay-backend', () => 0);
    expect(picked?.id).not.toBe('picpay-backend');
  });
});
