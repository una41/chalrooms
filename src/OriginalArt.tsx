// Original user-provided pixels. SVG viewBox clips the supplied sheet without redrawing it.
const assets = {
  logo: ["desktop", 1536, 1024, 54, 5, 190, 70],
  introLogo: ["mobile", 1672, 941, 136, 276, 137, 132],
  introRoom: ["mobile", 1672, 941, 81, 482, 237, 144],
  room: ["responsive", 1199, 1312, 881, 250, 298, 202],
  desktopRoom: ["desktop", 1536, 1024, 321, 122, 580, 420],
  boy: ["mobile", 1672, 941, 1040, 382, 99, 141],
  girl: ["mobile", 1672, 941, 1174, 383, 89, 140],
  avatar: ["responsive", 1199, 1312, 70, 397, 73, 75],
  shelf: ["desktop", 1536, 1024, 67, 857, 85, 89],
  light: ["desktop", 1536, 1024, 209, 857, 65, 89],
  plant: ["desktop", 1536, 1024, 326, 855, 77, 91],
  rug: ["desktop", 1536, 1024, 441, 861, 83, 83],
  top: ["desktop", 1536, 1024, 558, 858, 82, 88],
  creamTop: ["mobile", 1672, 941, 1036, 642, 53, 47],
  stripedTop: ["mobile", 1672, 941, 1187, 642, 49, 47],
} as const;
export type ArtName = keyof typeof assets;
export function OriginalArt({
  name,
  className = "",
  label = "",
}: {
  name: ArtName;
  className?: string;
  label?: string;
}) {
  const [sheet, width, height, x, y, w, h] = assets[name];
  return (
    <svg
      className={`original-art ${className}`}
      viewBox={`${x} ${y} ${w} ${h}`}
      preserveAspectRatio="xMidYMid slice"
      role={label ? "img" : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
      focusable="false"
      overflow="hidden"
    >
      {label && <title>{label}</title>}
      <image
        href={`/assets/design-${sheet}.png`}
        width={width}
        height={height}
      />
    </svg>
  );
}
