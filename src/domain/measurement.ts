import type { MeasurementUnit } from '@/domain/enums/MeasurementUnit';

type UnitFamily = 'COUNT' | 'MASS' | 'VOLUME';

const UNIT_DEFINITION: Record<MeasurementUnit, { family: UnitFamily; baseFactor: bigint }> = {
  UNIT: { family: 'COUNT', baseFactor: 1n },
  G: { family: 'MASS', baseFactor: 1n },
  KG: { family: 'MASS', baseFactor: 1000n },
  ML: { family: 'VOLUME', baseFactor: 1n },
  L: { family: 'VOLUME', baseFactor: 1000n },
};

export function areEquivalentUnits(left: MeasurementUnit, right: MeasurementUnit): boolean {
  return UNIT_DEFINITION[left].family === UNIT_DEFINITION[right].family;
}

export function toBaseQuantityMilli(quantityMilli: number, unit: MeasurementUnit): bigint {
  if (!Number.isSafeInteger(quantityMilli) || quantityMilli < 0) {
    throw new Error('Quantidade fora do limite permitido.');
  }
  return BigInt(quantityMilli) * UNIT_DEFINITION[unit].baseFactor;
}

export function convertQuantityMilli(
  quantityMilli: number,
  from: MeasurementUnit,
  to: MeasurementUnit,
): number {
  if (!areEquivalentUnits(from, to)) throw new Error('Unidades de medida incompatíveis.');
  const base = toBaseQuantityMilli(quantityMilli, from);
  const divisor = UNIT_DEFINITION[to].baseFactor;
  if (base % divisor !== 0n) throw new Error('A conversão perderia precisão.');
  return toSafeNumber(base / divisor);
}

export function roundedRatio(
  amount: number,
  numeratorQuantity: bigint,
  denominatorQuantity: bigint,
): number {
  if (!Number.isSafeInteger(amount) || amount < 0 || numeratorQuantity < 0n) {
    throw new Error('Valor fora do limite permitido.');
  }
  if (denominatorQuantity <= 0n) throw new Error('Quantidade de referência inválida.');
  const numerator = BigInt(amount) * numeratorQuantity;
  return toSafeNumber((numerator * 2n + denominatorQuantity) / (denominatorQuantity * 2n));
}

function toSafeNumber(value: bigint): number {
  if (value > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new Error('Resultado acima do limite permitido.');
  }
  return Number(value);
}
