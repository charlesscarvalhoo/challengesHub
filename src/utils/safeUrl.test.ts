import { describe, it, expect } from 'vitest';
import { safeUrl, buildGitCloneCommand } from './safeUrl';

describe('safeUrl — validação de esquemas seguros (ECC react-security)', () => {
  it('permite URLs http e https válidas', () => {
    expect(safeUrl('https://github.com/PicPay/picpay-desafio-backend')).toBe(
      'https://github.com/PicPay/picpay-desafio-backend',
    );
    expect(safeUrl('http://example.com/desafio')).toBe('http://example.com/desafio');
  });

  it('bloqueia esquemas perigosos como javascript:, data: e vbscript:', () => {
    expect(safeUrl('javascript:alert(1)')).toBeUndefined();
    expect(safeUrl('DATA:text/html,<script>alert(1)</script>')).toBeUndefined();
    expect(safeUrl('vbscript:msgbox(1)')).toBeUndefined();
    expect(safeUrl('   javascript:void(0) ')).toBeUndefined();
  });

  it('retorna undefined para strings vazias ou URLs inválidas', () => {
    expect(safeUrl('')).toBeUndefined();
    expect(safeUrl('not a url')).toBeUndefined();
    expect(safeUrl(undefined)).toBeUndefined();
  });

  it('gera comando git clone apenas para repositórios GitHub válidos', () => {
    expect(buildGitCloneCommand('PicPay', 'picpay-desafio-backend')).toBe(
      'git clone https://github.com/PicPay/picpay-desafio-backend.git',
    );
    expect(buildGitCloneCommand('bad; rm -rf /', 'repo')).toBeNull();
    expect(buildGitCloneCommand(undefined, 'repo')).toBeNull();
  });
});
