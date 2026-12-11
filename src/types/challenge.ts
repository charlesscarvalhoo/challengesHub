export type ChallengeArea =
  | 'frontend'
  | 'backend'
  | 'fullstack'
  | 'mobile'
  | 'qa'
  | 'devops'
  | 'data';

export type ChallengeSeniority =
  | 'junior'
  | 'pleno'
  | 'senior'
  | 'nao-especificado';

export type ChallengeLanguage = 'pt-BR' | 'en';

export type ProgressStatus = 'todo' | 'in_progress' | 'done';

export type SortOption = 'featured' | 'stars' | 'recent' | 'alpha';

export type ProgressFilter = 'all' | 'favorites' | ProgressStatus;

export interface Challenge {
  id: string;
  title: string;
  company: string;
  area: ChallengeArea;
  seniority: ChallengeSeniority;
  language: ChallengeLanguage;
  description: string;
  techTags: string[];
  repoUrl: string;
  repoOwner?: string;
  repoName?: string;
  defaultBranch?: string;
  stars?: number;
  license?: string | null;
  source: string;
  updatedAt?: string;
  featured?: boolean;
}

export interface ChallengesCatalog {
  generatedAt: string;
  totalCount: number;
  sources: string[];
  challenges: Challenge[];
}

export interface UserChallengeProgress {
  status: ProgressStatus;
  favorite: boolean;
  notes: string;
  solutionUrl: string;
  updatedAt: string;
}

export type UserProgressMap = Record<string, UserChallengeProgress>;

export interface FilterState {
  query: string;
  area: ChallengeArea | 'all';
  seniority: ChallengeSeniority | 'all';
  language: ChallengeLanguage | 'all';
  tag: string;
  progress: ProgressFilter;
  sort: SortOption;
}

export const DEFAULT_FILTERS: FilterState = {
  query: '',
  area: 'all',
  seniority: 'all',
  language: 'all',
  tag: '',
  progress: 'all',
  sort: 'featured',
};

export interface AreaMetadata {
  id: ChallengeArea;
  label: string;
  shortLabel: string;
  accentVar: string;
}

export const AREAS: readonly AreaMetadata[] = [
  { id: 'frontend', label: 'Frontend', shortLabel: 'Front', accentVar: '--area-frontend' },
  { id: 'backend', label: 'Backend', shortLabel: 'Back', accentVar: '--area-backend' },
  { id: 'fullstack', label: 'Fullstack', shortLabel: 'Full', accentVar: '--area-fullstack' },
  { id: 'mobile', label: 'Mobile', shortLabel: 'Mobile', accentVar: '--area-mobile' },
  { id: 'qa', label: 'QA & Testes', shortLabel: 'QA', accentVar: '--area-qa' },
  { id: 'devops', label: 'DevOps & Cloud', shortLabel: 'DevOps', accentVar: '--area-devops' },
  { id: 'data', label: 'Dados & IA', shortLabel: 'Dados', accentVar: '--area-data' },
] as const;

export const AREA_LABELS: Record<ChallengeArea, string> = {
  frontend: 'Frontend',
  backend: 'Backend',
  fullstack: 'Fullstack',
  mobile: 'Mobile',
  qa: 'QA & Testes',
  devops: 'DevOps & Cloud',
  data: 'Dados & IA',
};

export const SENIORITY_LABELS: Record<ChallengeSeniority, string> = {
  junior: 'Júnior',
  pleno: 'Pleno',
  senior: 'Sênior',
  'nao-especificado': 'Livre / Geral',
};

export const LANGUAGE_LABELS: Record<ChallengeLanguage, string> = {
  'pt-BR': 'Português (BR)',
  en: 'English',
};

export const PROGRESS_LABELS: Record<ProgressStatus, string> = {
  todo: 'A fazer',
  in_progress: 'Em andamento',
  done: 'Concluído',
};
