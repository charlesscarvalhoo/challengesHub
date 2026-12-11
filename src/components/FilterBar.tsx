import { useEffect, useRef, useState } from 'react';
import { RotateCcw, Search, Shuffle, SlidersHorizontal } from 'lucide-react';
import {
  AREAS,
  LANGUAGE_LABELS,
  SENIORITY_LABELS,
  type ChallengeArea,
  type ChallengeLanguage,
  type ChallengeSeniority,
  type FilterState,
  type ProgressFilter,
  type SortOption,
} from '../types/challenge';
import type { AreaCounts, TagCount } from '../utils/filterChallenges';

interface FilterBarProps {
  filters: FilterState;
  areaCounts: AreaCounts;
  popularTags: TagCount[];
  filteredCount: number;
  onUpdateFilters: (patch: Partial<FilterState>) => void;
  onResetFilters: () => void;
  onPickRandom: () => void;
}

function countSecondaryFilters(filters: FilterState): number {
  let count = 0;
  if (filters.seniority !== 'all') count += 1;
  if (filters.language !== 'all') count += 1;
  if (filters.progress !== 'all') count += 1;
  if (filters.tag.trim() !== '') count += 1;
  if (filters.sort !== 'featured') count += 1;
  return count;
}

export function FilterBar({
  filters,
  areaCounts,
  popularTags,
  filteredCount,
  onUpdateFilters,
  onResetFilters,
  onPickRandom,
}: FilterBarProps): React.JSX.Element {
  const secondaryCount = countSecondaryFilters(filters);
  const [filtersOpen, setFiltersOpen] = useState<boolean>(secondaryCount > 0);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (
        event.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <section className="filter-dock" aria-label="Busca e filtros de desafios">
      <div className="container">
        <div className="search-toolbar">
          <div className="search-input-wrap">
            <Search size={16} className="search-icon" aria-hidden="true" />
            <label htmlFor="challenge-search" className="sr-only">
              Buscar desafios por empresa, título ou tecnologia
            </label>
            <input
              ref={searchInputRef}
              id="challenge-search"
              type="search"
              className="search-input"
              placeholder="Buscar empresa, stack ou tema (ex: PicPay, React, Kubernetes)..."
              value={filters.query}
              onChange={(e) => onUpdateFilters({ query: e.target.value })}
            />
            <span className="search-kbd hide-mobile" aria-hidden="true">
              /
            </span>
          </div>

          <button
            type="button"
            className="btn toolbar-btn"
            aria-expanded={filtersOpen}
            aria-controls="advanced-filters-panel"
            onClick={() => setFiltersOpen((prev) => !prev)}
          >
            <SlidersHorizontal size={15} aria-hidden="true" />
            <span>Filtros</span>
            {secondaryCount > 0 && <span className="badge-count">{secondaryCount}</span>}
          </button>

          <button
            type="button"
            className="btn toolbar-btn"
            onClick={onPickRandom}
            disabled={filteredCount === 0}
            title="Sortear um desafio dentro dos filtros atuais"
          >
            <Shuffle size={15} aria-hidden="true" />
            <span className="hide-mobile">Sortear</span>
          </button>
        </div>

        <div className="area-tabs" role="group" aria-label="Filtrar por área de atuação">
          <button
            type="button"
            className="area-tab"
            aria-pressed={filters.area === 'all'}
            onClick={() => onUpdateFilters({ area: 'all' })}
          >
            <span>Todas</span>
            <span className="tab-count">{areaCounts.all}</span>
          </button>

          {AREAS.map((area) => (
            <button
              key={area.id}
              type="button"
              className="area-tab"
              aria-pressed={filters.area === area.id}
              onClick={() =>
                onUpdateFilters({
                  area: filters.area === area.id ? 'all' : (area.id as ChallengeArea),
                })
              }
            >
              <span
                className="area-dot"
                style={{ backgroundColor: `var(${area.accentVar})` }}
                aria-hidden="true"
              />
              <span>{area.label}</span>
              <span className="tab-count">{areaCounts[area.id]}</span>
            </button>
          ))}
        </div>

        {filtersOpen && (
          <div id="advanced-filters-panel" className="advanced-filters">
            <div className="controls-row">
              <div className="select-field">
                <label htmlFor="filter-seniority">Senioridade</label>
                <select
                  id="filter-seniority"
                  value={filters.seniority}
                  onChange={(e) =>
                    onUpdateFilters({ seniority: e.target.value as ChallengeSeniority | 'all' })
                  }
                >
                  <option value="all">Todas</option>
                  <option value="junior">{SENIORITY_LABELS.junior}</option>
                  <option value="pleno">{SENIORITY_LABELS.pleno}</option>
                  <option value="senior">{SENIORITY_LABELS.senior}</option>
                  <option value="nao-especificado">{SENIORITY_LABELS['nao-especificado']}</option>
                </select>
              </div>

              <div className="select-field">
                <label htmlFor="filter-language">Idioma</label>
                <select
                  id="filter-language"
                  value={filters.language}
                  onChange={(e) =>
                    onUpdateFilters({ language: e.target.value as ChallengeLanguage | 'all' })
                  }
                >
                  <option value="all">PT-BR e English</option>
                  <option value="pt-BR">{LANGUAGE_LABELS['pt-BR']}</option>
                  <option value="en">{LANGUAGE_LABELS.en}</option>
                </select>
              </div>

              <div className="select-field">
                <label htmlFor="filter-progress">Meu progresso</label>
                <select
                  id="filter-progress"
                  value={filters.progress}
                  onChange={(e) => onUpdateFilters({ progress: e.target.value as ProgressFilter })}
                >
                  <option value="all">Todos</option>
                  <option value="favorites">Favoritos</option>
                  <option value="todo">A fazer</option>
                  <option value="in_progress">Em andamento</option>
                  <option value="done">Concluídos</option>
                </select>
              </div>

              <div className="select-field">
                <label htmlFor="filter-sort">Ordenar por</label>
                <select
                  id="filter-sort"
                  value={filters.sort}
                  onChange={(e) => onUpdateFilters({ sort: e.target.value as SortOption })}
                >
                  <option value="featured">Destaques</option>
                  <option value="stars">Mais estrelas (GitHub)</option>
                  <option value="recent">Mais recentes</option>
                  <option value="alpha">Ordem alfabética (A–Z)</option>
                </select>
              </div>
            </div>

            {popularTags.length > 0 && (
              <div className="tags-bar" role="group" aria-label="Filtrar por tecnologia popular">
                <span className="tags-label">Stacks:</span>
                {popularTags.slice(0, 10).map(({ tag }) => {
                  const isSelected = filters.tag.toLowerCase() === tag.toLowerCase();
                  return (
                    <button
                      key={tag}
                      type="button"
                      className="tag-chip"
                      aria-pressed={isSelected}
                      onClick={() => onUpdateFilters({ tag: isSelected ? '' : tag })}
                    >
                      {tag}
                    </button>
                  );
                })}
                {secondaryCount > 0 && (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ marginLeft: 'auto', padding: '4px 10px', fontSize: 12 }}
                    onClick={onResetFilters}
                  >
                    <RotateCcw size={13} aria-hidden="true" />
                    <span>Limpar filtros</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
