# Dev Challenges Hub — Agent Instructions

SPA gratuita, estática e open-source que cataloga desafios técnicos reais aplicados por empresas em processos seletivos DEV (Frontend, Backend, Fullstack, Mobile, QA, DevOps e Dados).

## Architecture

- **Frontend (`src/`):** React 19, TypeScript 5.8, Vite 6, `lucide-react`, `markdown-it`, `dompurify`
- **Coleta & Curadoria (`scripts/`, `data/`):** Scripts TypeScript (`tsx`) usando GitHub API + parsers de README + curadoria manual (`data/manual-challenges.json`) gerando `public/data/challenges.json`
- **Automação (`.github/workflows/`):** Sync semanal de desafios via GitHub Actions + deploy estático gratuito no GitHub Pages

## Commands

> **Node.js:** Use Node `>= 18.20` (ex.: `export PATH="$HOME/.nvm/versions/node/v26.13.1/bin:$PATH"`).

| Purpose | Command |
|---|---|
| Dev server (SPA) | `npm run dev` |
| Typecheck + production build | `npm run build` |
| Run tests (Vitest) | `npm test` |
| Run tests with coverage (80%+) | `npm run test:coverage` |
| Collect challenges (GitHub API + seeds) | `npm run collect` |
| Generate catalog offline (manual seeds) | `npm run collect:offline` |

## Working Guidelines (ECC)

- **TDD & Cobertura (≥ 80%):** Seguir o fluxo RED → GREEN → REFACTOR (`tdd-workflow`). Escrever testes com padrão Arrange-Act-Assert e executar `npm run test:coverage` + `npm run build` antes de concluir qualquer tarefa.
- **Imutabilidade & Tipagem:** Preferir atualizações imutáveis em React/TypeScript; tipos explícitos em parâmetros e retornos de funções exportadas; usar string literal unions em vez de `enum`.
- **Segurança (React & Fronteiras):**
  - Sanitizar todo HTML gerado a partir de Markdown externo com `DOMPurify.sanitize(...)` (allowlist) no ponto de renderização.
  - Validar todas as URLs externas (`repoUrl`, `solutionUrl`, links em README) permitindo apenas `http:` e `https:` (bloquear `javascript:` e `data:`).
  - Sempre incluir `rel="noopener noreferrer"` em links com `target="_blank"`.
  - Validar payloads externos (GitHub API, JSON importado pelo usuário, `localStorage`) nas fronteiras.
- **Qualidade de Design & Acessibilidade:** Seguir `web-design-quality` (direção visual editorial/técnica intencional, sem cara de template genérico, Dark e Light modes bem trabalhados) e `frontend-a11y` (navegação por teclado, ARIA, foco em modais e contraste adequado).
- **ECC Setup (`.agents/`):** Instalação enxuta contendo apenas o necessário para este projeto:
  - **Rules:** `common` (coding-style, development-workflow, git-workflow, patterns, security, testing), `typescript`, `react` e `web` (design-quality, performance, security).
  - **Skills:** `react-patterns`, `react-testing`, `react-performance`, `typescript-patterns`, `vite-patterns`, `frontend-a11y`, `frontend-design-direction`, `tdd-workflow`, `verification-loop`, `security-review`.
  - **Agents:** `planner`, `tdd-guide`, `typescript-reviewer`, `react-reviewer`, `react-build-resolver`, `a11y-architect`, `security-reviewer`.
