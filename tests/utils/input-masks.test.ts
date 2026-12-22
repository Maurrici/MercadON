import {
  hasMoreThanTwoDecimalPlaces,
  maskDecimalQuantityInput,
  maskIntegerQuantityInput,
  maskMoneyInput,
} from '@/utils/formatters';
import { describe, expect, it } from '@jest/globals';

describe('máscaras de entrada por dígitos', () => {
  it('formata dinheiro brasileiro e trata apagar/colar', () => {
    expect(maskMoneyInput('1')).toBe('R$ 0,01');
    expect(maskMoneyInput('1234')).toBe('R$ 12,34');
    expect(maskMoneyInput('R$ 12,34')).toBe('R$ 12,34');
    expect(maskMoneyInput('')).toBe('');
  });

  it('formata medidas com duas casas e mantém unidades fixas inteiras', () => {
    expect(maskDecimalQuantityInput('125')).toBe('1,25');
    expect(maskDecimalQuantityInput('')).toBe('');
    expect(maskIntegerQuantityInput('0012')).toBe('12');
    expect(maskIntegerQuantityInput('1,5')).toBe('15');
  });

  it('identifica valor existente com três casas antes de uma edição', () => {
    expect(hasMoreThanTwoDecimalPlaces('1,275')).toBe(true);
    expect(hasMoreThanTwoDecimalPlaces('1,25')).toBe(false);
  });
});
