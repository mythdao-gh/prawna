export function computeTotal(items) {
  return items.reduce((acc, s) => acc + s.length, 0);
}
