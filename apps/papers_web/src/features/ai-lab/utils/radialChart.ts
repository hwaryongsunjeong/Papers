export const INNER_RADIUS = 58;
export const OUTER_RADIUS = 132;
const center = 160;
function point(angle: number, radius: number) {
  const radians = (angle * Math.PI) / 180;
  return {
    x: center + Math.cos(radians) * radius,
    y: center + Math.sin(radians) * radius,
  };
}
/** One separate radial bar, measured outward from a fixed inner circle. */
export function criterionSector(index: number, value: number, count: number) {
  const step = 360 / count;
  const start = -90 + index * step + 1.5,
    end = start + step - 3;
  const radius =
    INNER_RADIUS +
    ((OUTER_RADIUS - INNER_RADIUS) * Math.max(0, Math.min(100, value))) / 100;
  const a = point(start, INNER_RADIUS),
    b = point(start, radius),
    c = point(end, radius),
    d = point(end, INNER_RADIUS);
  return `M ${a.x} ${a.y} L ${b.x} ${b.y} A ${radius} ${radius} 0 0 1 ${c.x} ${c.y} L ${d.x} ${d.y} A ${INNER_RADIUS} ${INNER_RADIUS} 0 0 0 ${a.x} ${a.y} Z`;
}
