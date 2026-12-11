import { useState, useMemo, useEffect, useCallback } from 'react';
import { RotateCcw, X } from 'lucide-react';
import {
  DEFAULT_FILTERS,
  LANGUAGE_LABELS,
  SENIORITY_LABELS,
  type Challenge,
  type FilterState,
} from './types/challenge';
import {
  countByArea,
  filterAndSortChallenges,
  getPopularTags,
  hasActiveFilters,
  parseFiltersFromSearch,
  pickRandomChallenge,
  serializeFiltersToSearch,
} from './utils/filterChallenges';
import { useChallenges } from './hooks/useChallenges';
import { useUserProgress, validateImportFile } from './hooks/useUserProgress';
import { useTheme } from './hooks/useTheme';
import { Header } from './components/Header';
import { FilterBar } from './components/FilterBar';
import { ChallengeCard } from './components/ChallengeCard';
import { ChallengeDetailModal } from './components/ChallengeDetailModal';
import { SuggestModal } from './components/SuggestModal';

const PAGE_SIZE = 18;

interface ToastMessage {
  text: string;
  isError?: boolean;
}

export function App(): React.JSX.Element {
  const { challenges, generatedAt, loading, error } = useChallenges();
  const {
    progressMap,
    summary,
    getProgress,
    setStatus,
    toggleFavorite,
    updateNotes,
    exportProgressJson,
    importProgressJson,
  } = useUserProgress();
  const { theme, toggleTheme } = useTheme();

  const [filters, setFilters] = useState<FilterState>(() =>
    parseFiltersFromSearch(window.location.search),
  );
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);
  const [selectedChallenge, setSelectedChallenge] = useState<Challenge | null>(null);
  const [suggestOpen, setSuggestOpen] = useState<boolean>(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    const queryString = serializeFiltersToSearch(filters);
    const nextUrl = queryString ? `?${queryString}` : window.location.pathname;
    window.history.replaceState(null, '', nextUrl);
  }, [filters]);

  const updateFilters = useCallback((patch: Partial<FilterState>): void => {
    setFilters((prev) => ({ ...prev, ...patch }));
    setVisibleCount(PAGE_SIZE);
  }, []);

  const resetFilters = useCallback((): void => {
    setFilters(DEFAULT_FILTERS);
    setVisibleCount(PAGE_SIZE);
  }, []);

  const areaCounts = useMemo(() => countByArea(challenges), [challenges]);
  const popularTags = useMemo(() => getPopularTags(challenges, 10), [challenges]);
  const filteredChallenges = useMemo(
    () => filterAndSortChallenges(challenges, filters, progressMap),
    [challenges, filters, progressMap],
  );

  const visibleChallenges = useMemo(
    () => filteredChallenges.slice(0, visibleCount),
    [filteredChallenges, visibleCount],
  );

  const handlePickRandom = useCallback((): void => {
    const picked = pickRandomChallenge(filteredChallenges, selectedChallenge?.id);
    if (picked) {
      setSelectedChallenge(picked);
    }
  }, [filteredChallenges, selectedChallenge?.id]);

  const handleExportProgress = useCallback((): void => {
    const content = exportProgressJson();
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'dev-challenges-progress.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setToast({ text: 'Progresso exportado em dev-challenges-progress.json.' });
  }, [exportProgressJson]);

  const handleImportFile = useCallback(
    (file: File): void => {
      const check = validateImportFile(file);
      if (!check.ok) {
        setToast({ text: check.error ?? 'Arquivo inválido.', isError: true });
        return;
      }

      const reader = new FileReader();
      reader.onerror = () => {
        setToast({ text: 'Não foi possível ler o arquivo selecionado.', isError: true });
      };
      reader.onload = () => {
        const text = typeof reader.result === 'string' ? reader.result : '';
        const result = importProgressJson(text);
        if (result.ok) {
          setToast({
            text: `Progresso importado com sucesso (${result.importedCount} registros).`,
          });
        } else {
          setToast({ text: result.error ?? 'Falha ao importar arquivo.', isError: true });
        }
      };
      reader.readAsText(file);
    },
    [importProgressJson],
  );

  const activeFilters = hasActiveFilters(filters);
  const formattedUpdatedAt = generatedAt
    ? new Date(generatedAt).toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : null;

  return (
    <div className="app-shell">
      <Header
        theme={theme}
        onToggleTheme={toggleTheme}
        summary={summary}
        onOpenSuggest={() => setSuggestOpen(true)}
        onExportProgress={handleExportProgress}
        onImportFile={handleImportFile}
      />

      <main>
        <section className="intro-section" aria-labelledby="hero-heading">
          <div className="container">
            <h1 id="hero-heading">Desafios técnicos reais de vagas DEV</h1>
            <p className="intro-lead">
              {challenges.length > 0 ? `${challenges.length} testes práticos` : 'Testes práticos'}{' '}
              aplicados por empresas em 7 áreas — gratuitos, open-source e sem cadastro.
            </p>
          </div>
        </section>

        <FilterBar
          filters={filters}
          areaCounts={areaCounts}
          popularTags={popularTags}
          filteredCount={filteredChallenges.length}
          onUpdateFilters={updateFilters}
          onResetFilters={resetFilters}
          onPickRandom={handlePickRandom}
        />

        <section className="results-section" aria-label="Lista de desafios">
          <div className="container">
            {toast && (
              <div
                className={`toast-banner${toast.isError ? ' is-error' : ''}`}
                role="status"
                aria-live="polite"
              >
                <span>{toast.text}</span>
                <button
                  type="button"
                  className="btn btn-icon btn-ghost"
                  onClick={() => setToast(null)}
                  aria-label="Fechar aviso"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              </div>
            )}

            <div className="results-meta" aria-live="polite">
              <span>
                Mostrando <strong>{visibleChallenges.length}</strong> de{' '}
                <strong>{filteredChallenges.length}</strong> desafios
              </span>

              {activeFilters && (
                <div className="active-chips">
                  {filters.tag && (
                    <button
                      type="button"
                      className="active-chip"
                      onClick={() => updateFilters({ tag: '' })}
                    >
                      <span>Stack: {filters.tag}</span>
                      <X size={12} aria-hidden="true" />
                    </button>
                  )}
                  {filters.seniority !== 'all' && (
                    <button
                      type="button"
                      className="active-chip"
                      onClick={() => updateFilters({ seniority: 'all' })}
                    >
                      <span>{SENIORITY_LABELS[filters.seniority]}</span>
                      <X size={12} aria-hidden="true" />
                    </button>
                  )}
                  {filters.language !== 'all' && (
                    <button
                      type="button"
                      className="active-chip"
                      onClick={() => updateFilters({ language: 'all' })}
                    >
                      <span>{LANGUAGE_LABELS[filters.language]}</span>
                      <X size={12} aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ padding: '3px 8px', fontSize: 12 }}
                    onClick={resetFilters}
                  >
                    <RotateCcw size={12} aria-hidden="true" />
                    <span>Limpar</span>
                  </button>
                </div>
              )}
            </div>

            {error && (
              <div className="empty-state" role="alert">
                <h2>Erro ao carregar o catálogo</h2>
                <p>{error}</p>
              </div>
            )}

            {loading && !error && (
              <div className="challenges-grid" aria-busy="true" aria-label="Carregando desafios">
                {Array.from({ length: 6 }).map((_, index) => (
                  <div key={index} className="skeleton-card" />
                ))}
              </div>
            )}

            {!loading && !error && filteredChallenges.length === 0 && (
              <div className="empty-state">
                <h2>Nenhum desafio encontrado</h2>
                <p>Ajuste a busca ou limpe os filtros para explorar todos os desafios.</p>
                <button type="button" className="btn btn-primary" onClick={resetFilters}>
                  <RotateCcw size={14} aria-hidden="true" />
                  <span>Limpar filtros</span>
                </button>
              </div>
            )}

            {!loading && !error && visibleChallenges.length > 0 && (
              <>
                <div className="challenges-grid">
                  {visibleChallenges.map((challenge) => (
                    <ChallengeCard
                      key={challenge.id}
                      challenge={challenge}
                      progress={getProgress(challenge.id)}
                      onSelect={setSelectedChallenge}
                      onToggleFavorite={toggleFavorite}
                      onSelectTag={(tag) =>
                        updateFilters({
                          tag: filters.tag.toLowerCase() === tag.toLowerCase() ? '' : tag,
                        })
                      }
                    />
                  ))}
                </div>

                {visibleChallenges.length < filteredChallenges.length && (
                  <div className="load-more-wrap">
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                    >
                      Carregar mais ({filteredChallenges.length - visibleChallenges.length}{' '}
                      restantes)
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <span>
            Dev Challenges Hub · Open-source e gratuito · Créditos aos autores originais no GitHub.
          </span>
          {formattedUpdatedAt && <span>Atualizado em {formattedUpdatedAt}</span>}
        </div>
      </footer>

      {selectedChallenge && (
        <ChallengeDetailModal
          challenge={selectedChallenge}
          progress={getProgress(selectedChallenge.id)}
          onClose={() => setSelectedChallenge(null)}
          onToggleFavorite={toggleFavorite}
          onChangeStatus={setStatus}
          onSaveNotes={updateNotes}
        />
      )}

      {suggestOpen && <SuggestModal onClose={() => setSuggestOpen(false)} />}
    </div>
  );
}

export default App;
