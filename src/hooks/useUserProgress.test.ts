import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import {
  useUserProgress,
  validateImportFile,
  MAX_IMPORT_FILE_BYTES,
} from './useUserProgress';

describe('useUserProgress — persistência local, progresso e export/import JSON', () => {
  it('atualiza status, favoritos, notas e link de solução de forma imutável e persiste no localStorage', () => {
    const { result } = renderHook(() => useUserProgress());

    act(() => {
      result.current.setStatus('picpay-backend', 'in_progress');
      result.current.toggleFavorite('picpay-backend');
      result.current.updateNotes('picpay-backend', 'Implementar com Spring Boot', 'https://github.com/dev/solucao');
    });

    expect(result.current.getProgress('picpay-backend')).toMatchObject({
      status: 'in_progress',
      favorite: true,
      notes: 'Implementar com Spring Boot',
      solutionUrl: 'https://github.com/dev/solucao',
    });

    const { result: reloaded } = renderHook(() => useUserProgress());
    expect(reloaded.current.getProgress('picpay-backend').status).toBe('in_progress');
    expect(reloaded.current.getProgress('picpay-backend').favorite).toBe(true);
  });

  it('rejeita URLs inseguras ao salvar link de solução', () => {
    const { result } = renderHook(() => useUserProgress());

    act(() => {
      result.current.updateNotes('picpay-backend', 'Nota', 'javascript:alert(1)');
    });

    expect(result.current.getProgress('picpay-backend').solutionUrl).toBe('');
  });

  it('exporta e importa progresso válido em JSON e rejeita JSON inválido', () => {
    const { result } = renderHook(() => useUserProgress());

    act(() => {
      result.current.setStatus('idwall-devops', 'done');
      result.current.toggleFavorite('idwall-devops');
    });

    const exported = result.current.exportProgressJson();
    window.localStorage.clear();

    const { result: fresh } = renderHook(() => useUserProgress());
    expect(fresh.current.summary.done).toBe(0);

    let importResult: { ok: boolean; error?: string } = { ok: false };
    act(() => {
      importResult = fresh.current.importProgressJson(exported);
    });

    expect(importResult.ok).toBe(true);
    expect(fresh.current.summary.done).toBe(1);
    expect(fresh.current.summary.favorites).toBe(1);

    let invalidResult: { ok: boolean; error?: string } = { ok: true };
    act(() => {
      invalidResult = fresh.current.importProgressJson('{not-valid-json');
    });

    expect(invalidResult.ok).toBe(false);
    expect(invalidResult.error).toBeTruthy();
  });

  it('bloqueia chaves de prototype pollution (__proto__, constructor, prototype) na importação JSON', () => {
    const { result } = renderHook(() => useUserProgress());
    const maliciousJson =
      '{"progress":{"__proto__":{"status":"done","favorite":true},"constructor":{"status":"done"},"picpay-backend":{"status":"done","favorite":true,"notes":"ok","solutionUrl":""}}}';

    let outcome: { ok: boolean; importedCount?: number } = { ok: false };
    act(() => {
      outcome = result.current.importProgressJson(maliciousJson);
    });

    expect(outcome.ok).toBe(true);
    expect(outcome.importedCount).toBe(1);
    expect(({} as Record<string, unknown>).status).toBeUndefined();
    expect(Object.keys(result.current.progressMap)).toEqual(['picpay-backend']);
  });

  it('valida extensão e tamanho máximo (512 KB) dos arquivos JSON importados', () => {
    const wrongExt = new File(['{}'], 'malicious.html', { type: 'text/html' });
    expect(validateImportFile(wrongExt).ok).toBe(false);

    const emptyFile = new File([''], 'empty.json', { type: 'application/json' });
    expect(validateImportFile(emptyFile).ok).toBe(false);

    const oversized = new File(['a'.repeat(MAX_IMPORT_FILE_BYTES + 1)], 'huge.json', {
      type: 'application/json',
    });
    expect(validateImportFile(oversized).ok).toBe(false);

    const valid = new File(['{"progress":{}}'], 'backup.json', { type: 'application/json' });
    expect(validateImportFile(valid).ok).toBe(true);
  });
});
