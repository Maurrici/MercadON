import { getMeasurementUnitLabel, type MeasurementUnit } from '@/domain/enums/MeasurementUnit';

const currencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

const quantityFormatter = new Intl.NumberFormat('pt-BR', {
  maximumFractionDigits: 3,
});

export function formatCurrencyFromCents(value: number): string {
  return currencyFormatter.format(value / 100);
}

export function formatCentsInput(value: number): string {
  return `R$ ${(value / 100).toFixed(2).replace('.', ',')}`;
}

export function formatQuantityMilli(value: number, unit: MeasurementUnit): string {
  return `${quantityFormatter.format(value / 1000)} ${getMeasurementUnitLabel(unit)}`;
}

export function formatMilliInput(value: number): string {
  return quantityFormatter.format(value / 1000);
}

export function maskMoneyInput(value: string): string {
  const digits = onlyDigits(value).slice(0, 15);
  if (!digits) return '';
  const cents = digits ? BigInt(digits) : 0n;
  const whole = cents / 100n;
  const fraction = (cents % 100n).toString().padStart(2, '0');
  return `R$ ${formatIntegerGroups(whole)}${','}${fraction}`;
}

export function maskDecimalQuantityInput(value: string): string {
  const digits = onlyDigits(value).slice(0, 15);
  if (!digits) return '';
  const scaled = BigInt(digits);
  const whole = scaled / 100n;
  const fraction = (scaled % 100n).toString().padStart(2, '0');
  return `${whole.toString()},${fraction}`;
}

export function maskIntegerQuantityInput(value: string): string {
  return onlyDigits(value)
    .slice(0, 12)
    .replace(/^0+(?=\d)/, '');
}

export function hasMoreThanTwoDecimalPlaces(value: string): boolean {
  const match = /[.,](\d+)$/.exec(value.trim());
  return (match?.[1].length ?? 0) > 2;
}

function onlyDigits(value: string): string {
  return value.replace(/\D/g, '');
}

function formatIntegerGroups(value: bigint): string {
  return value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}
