import { useId } from "react";

export function FileBadge({ type }: { type: string }) {
  const id = useId();
  return (
    <svg className="file-badge" data-type={type} aria-hidden="true" viewBox="0 0 66 76">
      <defs>
        <linearGradient id={id} x1="0" x2=".35" y2="1">
          <stop stopColor="white" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".16" />
        </linearGradient>
      </defs>
      <path d="M15 2H42L61 21V65Q61 73 53 73H15Q7 73 7 65V10Q7 2 15 2" fill="white" />
      <path
        d="M15 2H42L61 21V65Q61 73 53 73H15Q7 73 7 65V10Q7 2 15 2Z"
        fill={`url(#${id})`}
        stroke="currentColor"
        strokeOpacity=".4"
      />
      <path d="M42 2V15Q42 21 48 21H61Z" fill="currentColor" opacity=".48" />
      <path
        d="M18 23H32M18 31H47"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        opacity=".36"
      />
      <rect x="1" y="40" width="51" height="23" rx="5" fill="currentColor" />
      <text
        x="26.5"
        y="56"
        fill="white"
        textAnchor="middle"
        fontSize={type === "DOCX" ? 13 : 15}
        fontWeight="730"
      >
        {type === "Markdown" ? "MD" : type}
      </text>
    </svg>
  );
}
