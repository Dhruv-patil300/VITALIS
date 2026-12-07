/** 5 glasses × 250 ml = 1.25 L; whole litres stay clean (4 → "1"). */
export function litres(glasses: number): string {
  return (glasses * 0.25).toFixed(glasses % 4 === 0 ? 0 : 2)
}
