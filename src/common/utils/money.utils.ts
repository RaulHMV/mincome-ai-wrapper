/** In cents, so 0.3 - 0.1 is 0.2. */
export function subtractMoney(a: number, b: number): number {
  return (Math.round(a * 100) - Math.round(b * 100)) / 100;
}
