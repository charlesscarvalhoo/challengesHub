# Dev Challenges Hub

SPA **100% gratuita, estática e open-source** que reúne desafios técnicos reais aplicados por empresas em processos seletivos de tecnologia — organizados por área, senioridade, stack e idioma.

## O que o projeto oferece

- **7 áreas cobertas:** Frontend, Backend, Fullstack, Mobile, QA & Testes, DevOps & Cloud e Dados & IA.
- **Busca e filtros combinados sincronizados na URL:** busque sem se preocupar com acentos, combine área + senioridade + idioma + stack + progresso e compartilhe a URL filtrada.
- **Leitor integrado de `README.md`:** lê o enunciado oficial direto do repositório GitHub com sanitização segura (`DOMPurify`), reescrita de links/imagens relativos, atribuição ao autor e cópia rápida de `git clone`.
- **Progresso pessoal 100% local (`localStorage`):** marque desafios como favoritos, acompanhe status (`A fazer`, `Em andamento`, `Concluído`), salve anotações e o link da sua solução, e exporte/importe seu progresso em JSON.
- **Desafio Aleatório:** sorteia um desafio dentro dos filtros ativos para começar a treinar imediatamente.
- **Custo operacional zero:** deploy estático no GitHub Pages / Vercel + atualização semanal automática do catálogo via GitHub Actions.

## Como rodar localmente

> Requer Node.js `>= 18.20` (veja `.nvmrc`).

```bash
# Instalar dependências
npm install

# Rodar a SPA em modo de desenvolvimento
npm run dev
```

## Comandos disponíveis

| Comando | Descrição |
| :--- | :--- |
| `npm run dev` | Inicia o servidor de desenvolvimento Vite |
| `npm run build` | Executa verificação de tipos (`tsc --noEmit`) e build de produção |
| `npm test` | Executa toda a suíte de testes (Vitest + Testing Library) |
| `npm run test:coverage` | Executa os testes com relatório de cobertura (meta ≥ 80%) |
| `npm run collect` | Coleta e enriquece desafios do GitHub gerando `public/data/challenges.json` |
| `npm run collect:offline` | Gera `public/data/challenges.json` apenas a partir da curadoria local |

> Dica: ao rodar `npm run collect` localmente, você pode exportar `GITHUB_TOKEN` para evitar o limite de 60 requisições/hora da API pública do GitHub.

## Como os desafios são encontrados e atualizados

O pipeline em `scripts/collect-challenges.ts` combina três fontes abertas:
1. **Listas agregadoras da comunidade** (`data/sources.json`): parsers de Markdown extraem links reais de repositórios mantidos pela comunidade (`felipefialho/frontend-challenges`, `CollabCodeTech/backend-challenges`, `backend-br/desafios`, `robsonsilv4/mobile-challenges`, `qa-brasil/qa-challenges`).
2. **Descoberta via GitHub Search API:** busca repositórios públicos ativos por topics e padrões usados por empresas (`take-home-test`, `desafio-backend`, `desafio-frontend`, `challenge-fullstack`, `data-science-challenges`, `devops-challenges`).
3. **Curadoria manual e contribuições da comunidade (`data/manual-challenges.json`):** garante cobertura de alta qualidade em todas as áreas e preserva contribuições feitas via Pull Request.

## Como contribuir com novos desafios

1. Clique em **"Sugerir desafio"** dentro da própria aplicação para gerar o JSON pronto.
2. Abra um Pull Request adicionando o objeto em `data/manual-challenges.json`, **ou** abra uma Issue usando o formulário [Sugerir novo desafio técnico](.github/ISSUE_TEMPLATE/sugerir-desafio.yml).

## Direitos Autorais e Atribuição

Este projeto atua como um **índice público e educacional**. Todos os desafios pertencem às respectivas empresas e autores originais, com link direto para o repositório oficial no GitHub.

## Licença

[MIT](LICENSE)
