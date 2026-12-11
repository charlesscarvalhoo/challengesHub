import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download, Moon, Plus, Sun, Upload } from 'lucide-react';
import type { ProgressSummary } from '../hooks/useUserProgress';
import type { ThemeMode } from '../hooks/useTheme';

interface HeaderProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  summary: ProgressSummary;
  onOpenSuggest: () => void;
  onExportProgress: () => void;
  onImportFile: (file: File) => void;
}

export function Header({
  theme,
  onToggleTheme,
  summary,
  onOpenSuggest,
  onExportProgress,
  onImportFile,
}: HeaderProps): React.JSX.Element {
  const [menuOpen, setMenuOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const menuWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) {
      return;
    }
    const handleClickOutside = (event: MouseEvent): void => {
      if (menuWrapRef.current && !menuWrapRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>): void => {
    const file = event.target.files?.[0];
    if (file) {
      onImportFile(file);
    }
    event.target.value = '';
    setMenuOpen(false);
  };

  return (
    <header className="topbar">
      <div className="container topbar-inner">
        <a href="./" className="brand" aria-label="Dev Challenges Hub — Início">
          <span className="brand-mark" aria-hidden="true">
            {'</>'}
          </span>
          <span className="brand-title">Dev Challenges Hub</span>
        </a>

        <div className="topbar-actions">
          <div className="menu-wrap" ref={menuWrapRef}>
            <button
              type="button"
              className="btn btn-ghost"
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              onClick={() => setMenuOpen((prev) => !prev)}
            >
              <CheckCircle2 size={15} aria-hidden="true" />
              <span className="hide-mobile">Meu progresso</span>
              {summary.done > 0 && <span className="badge-count">{summary.done}</span>}
            </button>

            {menuOpen && (
              <div className="popover-menu" role="menu" aria-label="Progresso pessoal e backup">
                <div className="popover-stats">
                  <div>
                    <span className="popover-stat-val">{summary.done}</span>
                    <span className="popover-stat-lbl">Concluídos</span>
                  </div>
                  <div>
                    <span className="popover-stat-val">{summary.inProgress}</span>
                    <span className="popover-stat-lbl">Andamento</span>
                  </div>
                  <div>
                    <span className="popover-stat-val">{summary.favorites}</span>
                    <span className="popover-stat-lbl">Favoritos</span>
                  </div>
                </div>

                <div className="popover-actions">
                  <button
                    type="button"
                    role="menuitem"
                    className="popover-item"
                    onClick={() => {
                      onExportProgress();
                      setMenuOpen(false);
                    }}
                  >
                    <Download size={14} aria-hidden="true" />
                    <span>Exportar progresso (JSON)</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="popover-item"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload size={14} aria-hidden="true" />
                    <span>Importar progresso (JSON)</span>
                  </button>
                </div>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={handleFileChange}
              aria-label="Selecionar arquivo JSON de progresso"
            />
          </div>

          <button
            type="button"
            className="btn btn-icon btn-ghost"
            onClick={onToggleTheme}
            title={theme === 'dark' ? 'Alternar para tema claro' : 'Alternar para tema escuro'}
            aria-label={theme === 'dark' ? 'Alternar para tema claro' : 'Alternar para tema escuro'}
          >
            {theme === 'dark' ? (
              <Sun size={16} aria-hidden="true" />
            ) : (
              <Moon size={16} aria-hidden="true" />
            )}
          </button>

          <button type="button" className="btn btn-primary" onClick={onOpenSuggest}>
            <Plus size={15} aria-hidden="true" />
            <span>Sugerir desafio</span>
          </button>
        </div>
      </div>
    </header>
  );
}
