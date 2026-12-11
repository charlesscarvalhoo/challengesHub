import { useEffect, useState, useRef } from 'react';
import DOMPurify from 'dompurify';
import {
  Bookmark,
  Check,
  Copy,
  ExternalLink,
  FileText,
  NotebookPen,
  X,
} from 'lucide-react';
import {
  AREA_LABELS,
  LANGUAGE_LABELS,
  PROGRESS_LABELS,
  SENIORITY_LABELS,
  type Challenge,
  type ProgressStatus,
  type UserChallengeProgress,
} from '../types/challenge';
import { fetchGitHubReadme, README_PURIFY_CONFIG } from '../services/githubReadme';
import { buildGitCloneCommand, safeUrl } from '../utils/safeUrl';

interface ChallengeDetailModalProps {
  challenge: Challenge;
  progress: UserChallengeProgress;
  onClose: () => void;
  onToggleFavorite: (challengeId: string) => void;
  onChangeStatus: (challengeId: string, status: ProgressStatus) => void;
  onSaveNotes: (challengeId: string, notes: string, solutionUrl: string) => void;
}

type ModalTab = 'readme' | 'notes';

export function ChallengeDetailModal({
  challenge,
  progress,
  onClose,
  onToggleFavorite,
  onChangeStatus,
  onSaveNotes,
}: ChallengeDetailModalProps): React.JSX.Element {
  const [activeTab, setActiveTab] = useState<ModalTab>('readme');
  const [readmeHtml, setReadmeHtml] = useState<string | null>(null);
  const [readmeLoading, setReadmeLoading] = useState<boolean>(false);
  const [readmeError, setReadmeError] = useState<string | null>(null);
  const [copiedClone, setCopiedClone] = useState<boolean>(false);
  const [notesDraft, setNotesDraft] = useState<string>(progress.notes);
  const [solutionUrlDraft, setSolutionUrlDraft] = useState<string>(progress.solutionUrl);
  const [solutionUrlError, setSolutionUrlError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<boolean>(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const validatedRepoUrl = safeUrl(challenge.repoUrl);
  const cloneCmd = buildGitCloneCommand(challenge.repoOwner, challenge.repoName);

  useEffect(() => {
    setNotesDraft(progress.notes);
    setSolutionUrlDraft(progress.solutionUrl);
    setSolutionUrlError(null);
    setSavedNotice(false);
    // Reset draft only when switching to a different challenge
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [challenge.id]);

  useEffect(() => {
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (!challenge.repoOwner || !challenge.repoName) {
      setReadmeHtml(null);
      setReadmeError('Este desafio não possui um repositório GitHub associado para leitura inline.');
      return;
    }

    const controller = new AbortController();
    setReadmeLoading(true);
    setReadmeError(null);
    setReadmeHtml(null);

    fetchGitHubReadme({
      owner: challenge.repoOwner,
      repo: challenge.repoName,
      defaultBranch: challenge.defaultBranch,
      signal: controller.signal,
    })
      .then((result) => {
        if (!controller.signal.aborted) {
          setReadmeHtml(result.html);
        }
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          const message =
            err instanceof Error
              ? err.message
              : 'Não foi possível carregar o README.md no momento.';
          setReadmeError(message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setReadmeLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [challenge.id, challenge.repoOwner, challenge.repoName, challenge.defaultBranch]);

  const handleCopyClone = async (): Promise<void> => {
    if (!cloneCmd || !navigator.clipboard) {
      return;
    }
    try {
      await navigator.clipboard.writeText(cloneCmd);
      setCopiedClone(true);
      window.setTimeout(() => setCopiedClone(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleNotesSubmit = (event: React.FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const trimmedUrl = solutionUrlDraft.trim();
    if (trimmedUrl && !safeUrl(trimmedUrl)) {
      setSolutionUrlError('Informe uma URL válida começando com https:// ou http://.');
      setSavedNotice(false);
      return;
    }
    setSolutionUrlError(null);
    onSaveNotes(challenge.id, notesDraft, trimmedUrl);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  const safeSolutionLink = safeUrl(progress.solutionUrl);

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="challenge-modal-title"
      >
        <div className="modal-header">
          <div>
            <div className="card-badges">
              <span className="area-badge">{AREA_LABELS[challenge.area]}</span>
              <span className="meta-badge">{SENIORITY_LABELS[challenge.seniority]}</span>
              <span className="meta-badge">{LANGUAGE_LABELS[challenge.language]}</span>
              <span className="meta-badge">Fonte: {challenge.source}</span>
            </div>
            <h2 id="challenge-modal-title" className="modal-title">
              {challenge.title}
            </h2>
            <p className="modal-subtitle">
              {challenge.company}
              {challenge.repoOwner && challenge.repoName
                ? ` · ${challenge.repoOwner}/${challenge.repoName}`
                : ''}
            </p>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            className="btn btn-icon btn-ghost"
            onClick={onClose}
            aria-label="Fechar detalhes do desafio"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="modal-actions-bar">
          <div className="modal-tabs" role="tablist" aria-label="Seções do desafio">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'readme'}
              className="tab-btn"
              onClick={() => setActiveTab('readme')}
            >
              <FileText size={14} style={{ marginRight: 6, verticalAlign: '-2px' }} aria-hidden="true" />
              Enunciado (README.md)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'notes'}
              className="tab-btn"
              onClick={() => setActiveTab('notes')}
            >
              <NotebookPen size={14} style={{ marginRight: 6, verticalAlign: '-2px' }} aria-hidden="true" />
              Meu progresso & notas
            </button>
          </div>

          <div className="modal-action-group">
            <button
              type="button"
              className="btn"
              onClick={() => onToggleFavorite(challenge.id)}
              aria-pressed={progress.favorite}
            >
              <Bookmark
                size={14}
                fill={progress.favorite ? 'currentColor' : 'none'}
                aria-hidden="true"
              />
              <span>{progress.favorite ? 'Favorito' : 'Favoritar'}</span>
            </button>

            {cloneCmd && (
              <button
                type="button"
                className="btn"
                onClick={() => void handleCopyClone()}
                title={cloneCmd}
              >
                {copiedClone ? (
                  <Check size={14} aria-hidden="true" />
                ) : (
                  <Copy size={14} aria-hidden="true" />
                )}
                <span>{copiedClone ? 'Copiado!' : 'git clone'}</span>
              </button>
            )}

            {validatedRepoUrl && (
              <a
                href={validatedRepoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary"
              >
                <ExternalLink size={14} aria-hidden="true" />
                <span>Abrir no GitHub</span>
              </a>
            )}
          </div>
        </div>

        <div className="modal-body">
          {activeTab === 'readme' ? (
            <div>
              {readmeLoading && (
                <p className="card-desc">Carregando enunciado diretamente do GitHub...</p>
              )}

              {readmeError && (
                <div className="empty-state">
                  <p>{readmeError}</p>
                  <p>{challenge.description}</p>
                  {validatedRepoUrl && (
                    <a
                      href={validatedRepoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-primary"
                    >
                      <ExternalLink size={14} aria-hidden="true" />
                      <span>Ler diretamente no repositório original</span>
                    </a>
                  )}
                </div>
              )}

              {readmeHtml && (
                <div
                  className="readme-content"
                  dangerouslySetInnerHTML={{
                    __html: DOMPurify.sanitize(readmeHtml, README_PURIFY_CONFIG),
                  }}
                />
              )}
            </div>
          ) : (
            <form className="form-stack" onSubmit={handleNotesSubmit} noValidate>
              <div className="form-field">
                <label htmlFor="modal-status-select">Status atual</label>
                <select
                  id="modal-status-select"
                  value={progress.status}
                  onChange={(e) => onChangeStatus(challenge.id, e.target.value as ProgressStatus)}
                >
                  <option value="todo">{PROGRESS_LABELS.todo}</option>
                  <option value="in_progress">{PROGRESS_LABELS.in_progress}</option>
                  <option value="done">{PROGRESS_LABELS.done}</option>
                </select>
              </div>

              <div className="form-field">
                <label htmlFor="modal-solution-url">
                  Link da sua solução (GitHub / Deploy — opcional)
                </label>
                <input
                  id="modal-solution-url"
                  type="url"
                  placeholder="https://github.com/seu-usuario/minha-solucao"
                  value={solutionUrlDraft}
                  aria-invalid={Boolean(solutionUrlError)}
                  onChange={(e) => {
                    setSolutionUrlDraft(e.target.value);
                    if (solutionUrlError) {
                      setSolutionUrlError(null);
                    }
                  }}
                />
                {solutionUrlError && (
                  <span style={{ fontSize: 12, color: 'var(--status-danger)' }} role="alert">
                    {solutionUrlError}
                  </span>
                )}
                {safeSolutionLink && (
                  <a
                    href={safeSolutionLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ fontSize: 12, color: 'var(--accent-primary)' }}
                  >
                    Abrir solução salva ↗
                  </a>
                )}
              </div>

              <div className="form-field">
                <label htmlFor="modal-notes-textarea">
                  Anotações de estudo e arquitetura (salvas localmente no seu navegador)
                </label>
                <textarea
                  id="modal-notes-textarea"
                  placeholder="Decisões técnicas, trade-offs, aprendizados, dúvidas para revisar..."
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                />
              </div>

              <div className="modal-action-group">
                <button type="submit" className="btn btn-primary">
                  Salvar anotações
                </button>
                {savedNotice && (
                  <span style={{ fontSize: 13, color: 'var(--status-done)' }} role="status">
                    Progresso salvo localmente!
                  </span>
                )}
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
