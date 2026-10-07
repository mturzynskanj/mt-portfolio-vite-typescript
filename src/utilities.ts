export function randomColor() {
  return `rgba(${colorValue()}, ${colorValue()}, ${colorValue()}, 0.5)`;
}
export function colorValue() {
  return Math.random() * 255;
}

export function add(a: number, b: number) {
  return a + b;
}
