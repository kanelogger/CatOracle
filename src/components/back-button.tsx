import { GAME_NAME } from "@/lib/game/identity";

const destinations = {
  gate: {
    label: "返回门外",
    icon: <path d="M14 21h20M16 21V4h16v17M16 4l10 3v15l-10-1M23 13v1" />,
  },
  hall: {
    label: "返回阁中",
    icon: <path d="M24 2v2M13 9q4 0 11-5 7 5 11 5l-3 3H16zM18 12v7m12-7v7M15 19h18M13 22h22" />,
  },
  ask: {
    label: "收起并返回提问",
    icon: (
      <>
        <path d="M19 4h10a5 5 0 0 1 5 5v4a5 5 0 0 1-5 5h-6l-5 4v-4.1a5 5 0 0 1-4-4.9V9a5 5 0 0 1 5-5Z" />
        <path d="M20 11h.1m3.9 0h.1m3.9 0h.1" strokeWidth="2.3" />
      </>
    ),
  },
  game: {
    label: `返回${GAME_NAME}`,
    icon: <path d="M14 4l6 3q4-1 8 0l6-3-1 10q-1 7-9 7t-9-7zM19 13l1 1 1-1m6 0 1 1 1-1" />,
  },
  atlas: {
    label: "返回全部牌面",
    icon: <path d="M15 3h7v8h-7zM26 3h7v8h-7zM15 15h7v6h-7zM26 15h7v6h-7z" />,
  },
  search: {
    label: "返回搜索结果",
    icon: <><circle cx="22" cy="10" r="7" /><path d="m27 15 6 6" /></>,
  },
};

export function BackButton({ to, ...props }: {
  to: keyof typeof destinations;
  onClick: () => void;
  className?: string;
  disabled?: boolean;
}) {
  const { label, icon } = destinations[to];
  return (
    <button type="button" {...props} aria-label={label} title={label}>
      <svg aria-hidden="true" width="36" height="24" viewBox="0 0 36 24" fill="none"
        stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="m8 6-6 6 6 6" />
        {icon}
      </svg>
    </button>
  );
}
