/**
 * The role patterns, defined once for the whole app and referenced from CSS (fill: url(#…)):
 *   secondary  = diagonal hatching   (mm-hatch-<size>)
 *   stabilizer = dots                (mm-dots-<size>)
 * Patterns use the coordinates of the figure that references them, so there are three sizes for
 * figures drawn at different scales (s: zoomed crops and swatches, m: detail views, l: full body maps).
 * The "-o" (open) variants have no background: a deep muscle drawn over the surface in a body map
 * uses them so the surface muscle under it stays visible between the stripes or dots.
 * Colors come from CSS (tokens.css), never from these attributes.
 */
const SIZES = [
  ['s', 5],
  ['m', 8],
  ['l', 12],
] as const;

export function SvgPatterns() {
  return (
    <svg className="svg-defs" aria-hidden="true" focusable="false" width="0" height="0">
      <defs>
        {SIZES.map(([name, p]) => (
          <pattern key={`h${name}`} id={`mm-hatch-${name}`} patternUnits="userSpaceOnUse" width={p} height={p} patternTransform="rotate(45)">
            <rect className="pat-secondary-bg" width={p} height={p} />
            <rect className="pat-secondary-fg" width={p / 2} height={p} />
          </pattern>
        ))}
        {SIZES.map(([name, p]) => (
          <pattern key={`ho${name}`} id={`mm-hatch-${name}-o`} patternUnits="userSpaceOnUse" width={p} height={p} patternTransform="rotate(45)">
            <rect className="pat-secondary-fg" width={p / 2} height={p} />
          </pattern>
        ))}
        {SIZES.map(([name, p]) => (
          <pattern key={`d${name}`} id={`mm-dots-${name}`} patternUnits="userSpaceOnUse" width={p} height={p}>
            <rect className="pat-stabilizer-bg" width={p} height={p} />
            <circle className="pat-stabilizer-fg" cx={p / 4} cy={p / 4} r={p * 0.2} />
            <circle className="pat-stabilizer-fg" cx={(3 * p) / 4} cy={(3 * p) / 4} r={p * 0.2} />
          </pattern>
        ))}
        {SIZES.map(([name, p]) => (
          <pattern key={`do${name}`} id={`mm-dots-${name}-o`} patternUnits="userSpaceOnUse" width={p} height={p}>
            <circle className="pat-stabilizer-fg" cx={p / 4} cy={p / 4} r={p * 0.22} />
            <circle className="pat-stabilizer-fg" cx={(3 * p) / 4} cy={(3 * p) / 4} r={p * 0.22} />
          </pattern>
        ))}
      </defs>
    </svg>
  );
}
