import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App';
import { clearReadmeCache } from './services/githubReadme';
import type { ChallengesCatalog } from './types/challenge';

const MOCK_CATALOG: ChallengesCatalog = {
  generatedAt: '2026-12-11T12:00:00Z',
  totalCount: 3,
  sources: ['curadoria-inicial', 'backend-br/desafios'],
  challenges: [
    {
      id: 'picpay-backend',
      title: 'PicPay Simplificado',
      company: 'PicPay',
      area: 'backend',
      seniority: 'pleno',
      language: 'pt-BR',
      description: 'API REST de transferências entre usuários comuns e lojistas.',
      techTags: ['Java', 'REST API'],
      repoUrl: 'https://github.com/PicPay/picpay-desafio-backend',
      repoOwner: 'PicPay',
      repoName: 'picpay-desafio-backend',
      defaultBranch: 'main',
      stars: 2300,
      source: 'curadoria-inicial',
      featured: true,
    },
    {
      id: 'idwall-devops',
      title: 'Desafios DevOps e Kubernetes',
      company: 'Idwall',
      area: 'devops',
      seniority: 'senior',
      language: 'pt-BR',
      description: 'Terraform, Docker e clusters Kubernetes em produção.',
      techTags: ['Terraform', 'Kubernetes'],
      repoUrl: 'https://github.com/idwall/desafios-devops',
      repoOwner: 'idwall',
      repoName: 'desafios-devops',
      defaultBranch: 'master',
      stars: 410,
      source: 'curadoria-inicial',
      featured: false,
    },
    {
      id: 'bytebase-takehome',
      title: 'Bytebase Engineering Take-Home',
      company: 'Bytebase',
      area: 'fullstack',
      seniority: 'senior',
      language: 'en',
      description: 'Full-stack database engineering take-home assignment.',
      techTags: ['Go', 'TypeScript'],
      repoUrl: 'https://github.com/bytebase/takehome',
      repoOwner: 'bytebase',
      repoName: 'takehome',
      defaultBranch: 'main',
      stars: 520,
      source: 'curadoria-inicial',
      featured: false,
    },
  ],
};

describe('App — integração da SPA Dev Challenges Hub', () => {
  beforeEach(() => {
    clearReadmeCache();
    window.history.replaceState(null, '', '/');
    vi.restoreAllMocks();

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('challenges.json')) {
          return {
            ok: true,
            status: 200,
            json: async () => MOCK_CATALOG,
          } as Response;
        }
        if (url.includes('raw.githubusercontent.com')) {
          return {
            ok: true,
            status: 200,
            text: async () => '# Enunciado Oficial\n\nImplemente a API de pagamentos.',
          } as Response;
        }
        return { ok: false, status: 404 } as Response;
      }),
    );
  });

  it('carrega o catálogo e permite combinar busca, abas de área e painel recolhível de filtros', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByText('PicPay Simplificado')).toBeInTheDocument();
    expect(screen.getByText('Desafios DevOps e Kubernetes')).toBeInTheDocument();

    // Busca textual
    const searchInput = screen.getByLabelText(/Buscar desafios/i);
    await user.type(searchInput, 'Kubernetes');
    expect(screen.getByText('Desafios DevOps e Kubernetes')).toBeInTheDocument();
    expect(screen.queryByText('PicPay Simplificado')).not.toBeInTheDocument();

    // Limpar filtros via barra de chips ativos
    await user.click(screen.getByRole('button', { name: /Limpar/i }));
    expect(screen.getByText('PicPay Simplificado')).toBeInTheDocument();

    // Filtro por aba de área
    await user.click(screen.getByRole('button', { name: /Backend/i }));
    expect(screen.getByText('PicPay Simplificado')).toBeInTheDocument();
    expect(screen.queryByText('Bytebase Engineering Take-Home')).not.toBeInTheDocument();

    // Voltar para Todas
    await user.click(screen.getByRole('button', { name: /Todas/i }));
    expect(screen.getByText('Bytebase Engineering Take-Home')).toBeInTheDocument();

    // Abrir painel recolhível de filtros avançados
    await user.click(screen.getByRole('button', { name: /Filtros/i }));
    await user.selectOptions(screen.getByLabelText('Senioridade'), 'senior');
    await user.selectOptions(screen.getByLabelText('Idioma'), 'en');
    await user.selectOptions(screen.getByLabelText('Meu progresso'), 'todo');
    await user.selectOptions(screen.getByLabelText('Ordenar por'), 'alpha');
    expect(screen.getByText('Bytebase Engineering Take-Home')).toBeInTheDocument();
    expect(screen.queryByText('PicPay Simplificado')).not.toBeInTheDocument();

    // Limpar e filtrar por tag
    await user.click(screen.getByRole('button', { name: /Limpar filtros/i }));
    const javaButtons = screen.getAllByRole('button', { name: 'Java' });
    await user.click(javaButtons[0]!);
    expect(screen.getByText('PicPay Simplificado')).toBeInTheDocument();
    expect(screen.queryByText('Bytebase Engineering Take-Home')).not.toBeInTheDocument();

    // Desmarcar clicando na tag do card
    await user.click(screen.getByTitle('Filtrar por Java'));
    expect(screen.getByText('Bytebase Engineering Take-Home')).toBeInTheDocument();
  });

  it('abre modal de detalhes, carrega README, copia git clone, altera status e valida URL de solução', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    render(<App />);
    await screen.findByText('PicPay Simplificado');

    // Abre modal pelo botão "Ver enunciado"
    await user.click(screen.getByRole('button', { name: /Ver enunciado de PicPay Simplificado/i }));

    expect(await screen.findByText('Enunciado Oficial')).toBeInTheDocument();
    expect(screen.getByText(/Implemente a API de pagamentos/i)).toBeInTheDocument();

    // Copia git clone e favorita no modal
    await user.click(screen.getByRole('button', { name: /git clone/i }));
    expect(writeText).toHaveBeenCalledWith(
      'git clone https://github.com/PicPay/picpay-desafio-backend.git',
    );
    await user.click(screen.getByRole('button', { name: /Favoritar$/i }));

    // Aba de notas e progresso — valida rejeição de URL insegura antes de salvar URL válida
    await user.click(screen.getByRole('tab', { name: /Meu progresso & notas/i }));
    await user.selectOptions(screen.getByLabelText(/Status atual/i), 'done');
    const solutionInput = screen.getByLabelText(/Link da sua solução/i);
    await user.type(solutionInput, 'javascript:alert(1)');
    await user.click(screen.getByRole('button', { name: /Salvar anotações/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/URL válida/i);

    await user.clear(solutionInput);
    await user.type(solutionInput, 'https://github.com/dev/picpay-solucao');
    await user.type(
      screen.getByLabelText(/Anotações de estudo/i),
      'Usar Spring Boot + Testcontainers',
    );
    await user.click(screen.getByRole('button', { name: /Salvar anotações/i }));

    expect(await screen.findByText(/Progresso salvo localmente/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Abrir solução salva/i })).toBeInTheDocument();

    // Volta para aba README e fecha com Escape — badge "Concluído" aparece no card
    await user.click(screen.getByRole('tab', { name: /Enunciado/i }));
    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(screen.getByText('Concluído')).toBeInTheDocument();
  });

  it('abre modal de sugestão, preenche todos os campos, copia JSON e fecha pelo botão X', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    render(<App />);
    await screen.findByText('PicPay Simplificado');

    await user.click(screen.getByRole('button', { name: /Sugerir desafio/i }));
    await user.type(screen.getByLabelText(/Empresa \/ Comunidade/i), 'Nubank');
    await user.type(screen.getByLabelText(/Título do desafio/i), 'Autorizador Financeiro');
    await user.selectOptions(screen.getByLabelText('Área'), 'backend');
    await user.selectOptions(
      screen.getByLabelText('Senioridade', { selector: '#suggest-seniority' }),
      'senior',
    );
    await user.selectOptions(screen.getByLabelText(/Idioma do enunciado/i), 'en');
    await user.type(
      screen.getByLabelText(/URL pública do repositório/i),
      'https://github.com/nubank/challenge',
    );
    await user.clear(screen.getByLabelText(/Tags de tecnologia/i));
    await user.type(screen.getByLabelText(/Tags de tecnologia/i), 'Clojure, REST API');
    await user.type(screen.getByLabelText(/Resumo curto/i), 'Processar transações em tempo real.');

    expect(screen.getByText(/"company": "Nubank"/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Copiar JSON para PR/i }));
    expect(writeText).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /Fechar modal de sugestão/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  it('sorteia desafio aleatório, alterna tema e usa o menu Meu progresso para exportar/importar', async () => {
    const user = userEvent.setup();
    const createObjectURL = vi.fn(() => 'blob:mock-progress');
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { value: createObjectURL, configurable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeObjectURL, configurable: true });

    render(<App />);
    await screen.findByText('PicPay Simplificado');

    // Alternar tema e favoritar
    const themeBtn = screen.getByRole('button', { name: /Alternar para tema/i });
    const initialTheme = document.documentElement.getAttribute('data-theme');
    await user.click(themeBtn);
    expect(document.documentElement.getAttribute('data-theme')).not.toBe(initialTheme);

    const favBtn = screen.getByRole('button', { name: /Favoritar PicPay Simplificado/i });
    await user.click(favBtn);
    expect(favBtn).toHaveAttribute('aria-pressed', 'true');

    // Abrir popover "Meu progresso" e exportar progresso
    await user.click(screen.getByRole('button', { name: /Meu progresso/i }));
    await user.click(screen.getByRole('menuitem', { name: /Exportar progresso/i }));
    expect(await screen.findByText(/Progresso exportado/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Fechar aviso/i }));

    // Importar progresso JSON
    const fileInput = screen.getByLabelText(/Selecionar arquivo JSON de progresso/i);
    const jsonPayload = JSON.stringify({
      version: 1,
      progress: {
        'idwall-devops': {
          status: 'done',
          favorite: true,
          notes: 'Importado',
          solutionUrl: '',
          updatedAt: '2026-12-11T00:00:00Z',
        },
      },
    });
    const file = new File([jsonPayload], 'progress.json', { type: 'application/json' });
    await user.upload(fileInput, file);
    expect(await screen.findByText(/Progresso importado com sucesso/i)).toBeInTheDocument();

    // Sortear desafio aleatório
    await user.click(screen.getByRole('button', { name: /Sortear/i }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Fechar detalhes do desafio/i }));
  });

  it('exibe estado de erro amigável quando o catálogo falha ao carregar', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 500 }) as Response),
    );

    render(<App />);
    expect(await screen.findByText(/Erro ao carregar o catálogo/i)).toBeInTheDocument();
  });
});
