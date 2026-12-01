export interface CouponAllocationLine {
  productId: string;
  categorySlug: string;
  lineTotalPaise: number;
  quantity: number;
}

export interface CouponLineAllocation {
  eligible: boolean;
  discountPaise: number;
  discountByUnitPaise: number[];
}

function assertNonNegativeInteger(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error(`${label} must be a non-negative safe integer.`);
  }
}

function distributeProportionally(totalPaise: number, weights: readonly number[]): number[] {
  assertNonNegativeInteger(totalPaise, 'Discount amount');
  weights.forEach((weight) => assertNonNegativeInteger(weight, 'Allocation weight'));
  const weightTotal = weights.reduce((sum, weight) => sum + weight, 0);
  if (!Number.isSafeInteger(weightTotal)) throw new Error('Allocation total exceeds the supported range.');
  if (totalPaise === 0 || weightTotal === 0) return weights.map(() => 0);
  if (totalPaise > weightTotal) throw new Error('Discount cannot exceed eligible merchandise value.');

  const total = BigInt(totalPaise);
  const denominator = BigInt(weightTotal);
  const fractions = weights.map((weight) => (total * BigInt(weight)) % denominator);
  const allocations = weights.map((weight) => Number((total * BigInt(weight)) / denominator));
  let remainder = totalPaise - allocations.reduce((sum, allocation) => sum + allocation, 0);
  const remainderOrder = weights
    .map((weight, index) => ({
      index,
      fraction: fractions[index] ?? 0n,
    }))
    .sort((left, right) =>
      left.fraction === right.fraction ? left.index - right.index : left.fraction > right.fraction ? -1 : 1
    );

  for (let index = 0; remainder > 0 && index < remainderOrder.length; index += 1) {
    const target = remainderOrder[index];
    if (target) {
      allocations[target.index] = (allocations[target.index] ?? 0) + 1;
      remainder -= 1;
    }
  }
  return allocations;
}

export function allocateCouponDiscountPaise(
  totalDiscountPaise: number,
  lines: readonly CouponAllocationLine[],
  eligibleProductIds: readonly string[],
  eligibleCategorySlugs: readonly string[]
): CouponLineAllocation[] {
  assertNonNegativeInteger(totalDiscountPaise, 'Discount amount');
  const productIds = new Set(eligibleProductIds);
  const categorySlugs = new Set(eligibleCategorySlugs);
  const allocations = lines.map((line) => {
    assertNonNegativeInteger(line.lineTotalPaise, 'Line total');
    if (!Number.isSafeInteger(line.quantity) || line.quantity < 1) {
      throw new Error('Line quantity must be a positive safe integer.');
    }
    const eligible =
      productIds.size === 0 && categorySlugs.size === 0 ||
      productIds.has(line.productId) ||
      categorySlugs.has(line.categorySlug);
    return { eligible, discountPaise: 0, discountByUnitPaise: Array(line.quantity).fill(0) };
  });

  const eligibleIndexes = lines
    .map((line, index) => ({ line, index }))
    .filter(({ index }) => allocations[index]?.eligible);
  const eligibleTotal = eligibleIndexes.reduce((sum, { line }) => sum + line.lineTotalPaise, 0);
  if (totalDiscountPaise > eligibleTotal) {
    throw new Error('Discount cannot exceed eligible merchandise value.');
  }

  const lineShares = distributeProportionally(
    totalDiscountPaise,
    eligibleIndexes.map(({ line }) => line.lineTotalPaise)
  );

  eligibleIndexes.forEach(({ line, index }, eligibleIndex) => {
    const lineDiscount = lineShares[eligibleIndex] ?? 0;
    const allocation = allocations[index];
    if (!allocation) return;
    allocation.discountPaise = lineDiscount;
    allocation.discountByUnitPaise = distributeProportionally(
      lineDiscount,
      Array(line.quantity).fill(Math.floor(line.lineTotalPaise / line.quantity))
    );
  });

  return allocations;
}

export function calculateInclusiveTaxPaise(
  grossPaise: number,
  taxRate: number
): { taxablePaise: number; taxPaise: number } {
  assertNonNegativeInteger(grossPaise, 'Gross amount');
  if (!Number.isFinite(taxRate) || taxRate < 0) throw new Error('Tax rate must be non-negative.');
  const rateBasisPoints = Math.round((taxRate > 1 ? taxRate / 100 : taxRate) * 10_000);
  if (!Number.isSafeInteger(rateBasisPoints)) throw new Error('Tax rate is outside the supported range.');
  const gross = BigInt(grossPaise);
  const denominator = BigInt(10_000 + rateBasisPoints);
  const taxablePaise = Number((gross * 10_000n * 2n + denominator) / (denominator * 2n));
  return { taxablePaise, taxPaise: grossPaise - taxablePaise };
}
