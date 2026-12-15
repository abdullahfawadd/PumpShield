/** Display quantities only. Never use rounded values for posting or capacity checks. */
export function stockLevel(stock: number, capacity: number) {
  if (
    !Number.isFinite(stock) ||
    stock < 0 ||
    !Number.isFinite(capacity) ||
    capacity <= 0
  )
    return null;
  const percent = (stock / capacity) * 100;
  return {
    percent,
    fraction: Math.min(1, stock / capacity),
    free: Math.max(0, capacity - stock),
    excess: Math.max(0, stock - capacity),
  };
}
