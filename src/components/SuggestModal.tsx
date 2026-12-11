import { useEffect, useState, useRef } from 'react';
import { Check, Copy, X } from 'lucide-react';
import {
  AREAS,
  LANGUAGE_LABELS,
  SENIORITY_LABELS,
  type ChallengeArea,
  type ChallengeLanguage,
  type ChallengeSeniority,
} from '../types/challenge';
import { safeUrl } from '../utils/safeUrl';

interface SuggestModalProps {
  onClose: () => void;
}

export function SuggestModal({ onClose }: SuggestModalProps): React.JSX.Element {
  const [company, setCompany] = useState('');
  const [title, setTitle] = useState('');
  const [area, setArea] = useState<ChallengeArea>('backend');
  const [seniority, setSeniority] = useState<ChallengeSeniority>('pleno');
  const [language, setLanguage] = useState<ChallengeLanguage>('pt-BR');
  const [repoUrl, setRepoUrl] = useState('');
  const [description, setDescription] = useState('');
  const [tagsRaw, setTagsRaw] = useState('TypeScript, REST API');
  const [copied, setCopied] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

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

  const hasInvalidRepoUrl = repoUrl.trim().length > 0 && !safeUrl(repoUrl);
  const validatedUrl = safeUrl(repoUrl) ?? 'https://github.com/empresa/desafio';
  const tags = tagsRaw
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

  const generatedId = `${company || 'empresa'}-${title || 'desafio'}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  const jsonPreview = JSON.stringify(
    {
      id: generatedId || 'empresa-desafio',
      title: title.trim() || 'Título do desafio técnico',
      company: company.trim() || 'Nome da empresa',
      area,
      seniority,
      language,
      description: description.trim() || 'Resumo curto do que o desafio avalia.',
      techTags: tags.length > 0 ? tags : ['REST API'],
      repoUrl: validatedUrl,
      source: 'comunidade',
    },
    null,
    2,
  );

  const handleCopyJson = async (): Promise<void> => {
    if (!navigator.clipboard) {
      return;
    }
    try {
      await navigator.clipboard.writeText(jsonPreview);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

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
        aria-labelledby="suggest-modal-title"
      >
        <div className="modal-header">
          <div>
            <span className="area-badge">Contribuição Open-Source</span>
            <h2 id="suggest-modal-title" className="modal-title">
              Sugerir novo desafio para a comunidade
            </h2>
            <p className="modal-subtitle">
              Gere o bloco JSON abaixo para abrir um Pull Request em{' '}
              <code>data/manual-challenges.json</code> ou uma Issue usando o template do repositório.
            </p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            className="btn btn-icon btn-ghost"
            onClick={onClose}
            aria-label="Fechar modal de sugestão"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="modal-body">
          <div className="form-stack">
            <div className="form-grid-2">
              <div className="form-field">
                <label htmlFor="suggest-company">Empresa / Comunidade</label>
                <input
                  id="suggest-company"
                  type="text"
                  placeholder="Ex: Nubank, iFood, PicPay..."
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label htmlFor="suggest-title">Título do desafio</label>
                <input
                  id="suggest-title"
                  type="text"
                  placeholder="Ex: API de Controle de Transações"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
            </div>

            <div className="form-grid-2">
              <div className="form-field">
                <label htmlFor="suggest-area">Área</label>
                <select
                  id="suggest-area"
                  value={area}
                  onChange={(e) => setArea(e.target.value as ChallengeArea)}
                >
                  {AREAS.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label htmlFor="suggest-seniority">Senioridade</label>
                <select
                  id="suggest-seniority"
                  value={seniority}
                  onChange={(e) => setSeniority(e.target.value as ChallengeSeniority)}
                >
                  <option value="junior">{SENIORITY_LABELS.junior}</option>
                  <option value="pleno">{SENIORITY_LABELS.pleno}</option>
                  <option value="senior">{SENIORITY_LABELS.senior}</option>
                  <option value="nao-especificado">{SENIORITY_LABELS['nao-especificado']}</option>
                </select>
              </div>
            </div>

            <div className="form-grid-2">
              <div className="form-field">
                <label htmlFor="suggest-language">Idioma do enunciado</label>
                <select
                  id="suggest-language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as ChallengeLanguage)}
                >
                  <option value="pt-BR">{LANGUAGE_LABELS['pt-BR']}</option>
                  <option value="en">{LANGUAGE_LABELS.en}</option>
                </select>
              </div>

              <div className="form-field">
                <label htmlFor="suggest-url">URL pública do repositório (GitHub)</label>
                <input
                  id="suggest-url"
                  type="url"
                  placeholder="https://github.com/empresa/desafio"
                  value={repoUrl}
                  aria-invalid={hasInvalidRepoUrl}
                  onChange={(e) => setRepoUrl(e.target.value)}
                />
                {hasInvalidRepoUrl && (
                  <span style={{ fontSize: 12, color: 'var(--status-danger)' }} role="alert">
                    Use uma URL válida com https:// ou http://.
                  </span>
                )}
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="suggest-tags">Tags de tecnologia (separadas por vírgula)</label>
              <input
                id="suggest-tags"
                type="text"
                value={tagsRaw}
                onChange={(e) => setTagsRaw(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label htmlFor="suggest-description">Resumo curto</label>
              <textarea
                id="suggest-description"
                placeholder="Explique em 1-2 frases o que o desafio pede e quais habilidades avalia."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label>JSON pronto para PR em data/manual-challenges.json</label>
              <pre className="code-preview">{jsonPreview}</pre>
            </div>

            <div className="modal-action-group">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => void handleCopyJson()}
              >
                {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                <span>{copied ? 'JSON copiado!' : 'Copiar JSON para PR'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
