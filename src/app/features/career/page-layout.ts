// Worker templates use @page with px/mm longhands or one to four shorthand values.
export function printInsets(html: string): number[] {
  const rules = html.match(/@page\s*\{([^}]*)\}/i)?.[1];
  if (!rules) return [38, 38, 38, 38];
  const edges = ['top', 'right', 'bottom', 'left'];
  let values = [0, 0, 0, 0];
  for (const part of rules.split(';')) {
    const declaration = part.trim().match(/^margin(?:-(top|right|bottom|left))?\s*:\s*(.+)$/i);
    if (!declaration) continue;
    const lengths = declaration[2]
      .trim()
      .split(/\s+/)
      .map((v) => {
        const m = v.match(/^(\d*\.?\d+)(mm|px|pt)?$/i);
        if (!m) return NaN;
        const unit = m[2]?.toLowerCase();
        return Number(m[1]) * (unit === 'mm' ? 96 / 25.4 : unit === 'pt' ? 96 / 72 : 1);
      });
    if (lengths.some((n) => !Number.isFinite(n) || n > 320)) continue;
    const [top, right = top, bottom = top, left = right] = lengths;
    if (declaration[1]) values[edges.indexOf(declaration[1].toLowerCase())] = top;
    else values = [top, right, bottom, left];
  }
  return values;
}
