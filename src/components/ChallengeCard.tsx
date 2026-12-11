import { ArrowRight, Bookmark, Star } from 'lucide-react';
import {
  AREA_LABELS,
  PROGRESS_LABELS,
  type Challenge,
  type UserChallengeProgress,
} from '../types/challenge';

interface ChallengeCardProps {
  challenge: Challenge;
  progress: UserChallengeProgress;
  onSelect: (challenge: Challenge) => void;
  onToggleFavorite: (challengeId: string) => void;
  onSelectTag: (tag: string) => void;
}

const AREA_COLOR_VAR: Record<Challenge['area'], string> = {
  frontend: '--area-frontend',
  backend: '--area-backend',
  fullstack: '--area-fullstack',
  mobile: '--area-mobile',
  qa: '--area-qa',
  devops: '--area-devops',
  data: '--area-data',
};

function formatStars(count: number): string {
  if (count >= 1000) {
    return `${(count / 1000).toFixed(1)}k`;
  }
  return String(count);
}

export function ChallengeCard({
  challenge,
  progress,
  onSelect,
  onToggleFavorite,
  onSelectTag,
}: ChallengeCardProps): React.JSX.Element {
  const accentVar = AREA_COLOR_VAR[challenge.area];

  return (
    <article
      className="challenge-card"
      aria-label={`${challenge.title} — ${challenge.company}`}
    >
      <div className="card-top">
        <div className="card-eyebrow">
          <span
            className="area-dot"
            style={{ backgroundColor: `var(${accentVar})` }}
            aria-hidden="true"
          />
          <span className="card-company">{challenge.company}</span>
          <span className="card-sep" aria-hidden="true">
            ·
          </span>
          <span className="card-area-label">{AREA_LABELS[challenge.area]}</span>
        </div>

        <div className="card-top-actions">
          {progress.status !== 'todo' && (
            <span className={`status-pill status-${progress.status}`}>
              {PROGRESS_LABELS[progress.status]}
            </span>
          )}
          <button
            type="button"
            className={`fav-btn${progress.favorite ? ' is-active' : ''}`}
            aria-pressed={progress.favorite}
            aria-label={
              progress.favorite
                ? `Remover ${challenge.title} dos favoritos`
                : `Favoritar ${challenge.title}`
            }
            onClick={() => onToggleFavorite(challenge.id)}
          >
            <Bookmark
              size={15}
              fill={progress.favorite ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      <div className="card-body">
        <h3 className="card-title">
          <button
            type="button"
            className="card-title-btn"
            onClick={() => onSelect(challenge)}
          >
            {challenge.title}
          </button>
        </h3>
        <p className="card-desc">{challenge.description}</p>
      </div>

      <div className="card-footer">
        <div className="card-tags">
          {challenge.techTags.slice(0, 3).map((tag) => (
            <button
              key={tag}
              type="button"
              className="card-tag"
              onClick={() => onSelectTag(tag)}
              title={`Filtrar por ${tag}`}
            >
              {tag}
            </button>
          ))}
        </div>

        <div className="card-meta-right">
          {typeof challenge.stars === 'number' && challenge.stars > 0 && (
            <span className="star-count" title={`${challenge.stars} estrelas no GitHub`}>
              <Star size={12} aria-hidden="true" />
              {formatStars(challenge.stars)}
            </span>
          )}
          <button
            type="button"
            className="card-open-link"
            onClick={() => onSelect(challenge)}
            aria-label={`Ver enunciado de ${challenge.title}`}
          >
            <span>Ver</span>
            <ArrowRight size={13} aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}
