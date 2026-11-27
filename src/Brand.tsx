import { OriginalArt } from "./OriginalArt";
export function HouseMark() {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <path
        d="M10 55V27L32 9l22 18v28H10Z"
        stroke="currentColor"
        strokeWidth="6"
        strokeLinejoin="round"
      />
      <path
        d="M47 7l2-5M55 14l6-3"
        stroke="#efc65c"
        strokeWidth="4"
        strokeLinecap="round"
      />
      {[25, 35].flatMap((x) =>
        [29, 39].map((y) => (
          <rect
            key={`${x}-${y}`}
            x={x}
            y={y}
            width="7"
            height="7"
            rx="1.5"
            fill="currentColor"
          />
        )),
      )}
    </svg>
  );
}
export function Brand({ large = false }: { large?: boolean }) {
  return (
    <a href="/" aria-label="챌룸즈 첫 화면으로" className={large ? "brand-lockup large" : "brand-lockup"}>
      <OriginalArt
        name={large ? "introLogo" : "logo"}
        label="챌룸즈 CHALROOMS"
      />
    </a>
  );
}
export function NavIcon({ kind }: { kind: string }) {
  const paths: Record<string, string> = {
    room: "M4 10V7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v3M4 10H2v9h20v-9h-2v5H4ZM5 19v3m14-3v3",
    gift: "M3 8h18v5H3ZM5 13v9h14v-9M12 8v14M12 8C0 8 6-3 12 8c6-11 12 0 0 0",
    calendar: "M4 5h16v16H4ZM4 10h16M8 2v6m8-6v6M8 15l3 3 5-5",
    chart: "M3 14h4v8H3ZM10 9h4v13h-4ZM17 3h4v19h-4Z",
    grid: "M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z",
    home: "M3 10 12 3l9 7v11h-6v-7H9v7H3Z",
    friends:
      "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M17 4a4 4 0 0 1 0 8M22 21v-2a4 4 0 0 0-3-4",
    profile: "M20 21H4v-2a8 8 0 0 1 16 0ZM12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8",
    bell: "M18 8a6 6 0 0 0-12 0v6l-2 3h16l-2-3ZM10 21h4",
    flag: "M5 22V3m0 1c5-5 9 5 15 0v10c-6 5-10-5-15 0",
    exit: "M9 3H3v18h6m5-14 5 5-5 5m-7-5h12",
  };
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[kind] ?? paths.home} />
    </svg>
  );
}
