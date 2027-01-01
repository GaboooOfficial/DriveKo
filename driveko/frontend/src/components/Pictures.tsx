/** The open folder on the upload areas. */
export function FolderPicture({ width }: { width: number }) {
  return (
    <svg className="icon" aria-hidden="true" width={width} viewBox="0 0 64 58">
      <path
        d="M4 14a5 5 0 0 1 5-5h14l6 8h26a5 5 0 0 1 5 5v28a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"
        fill="#0b6e5f"
      />
      <rect x="18" y="2" width="28" height="34" rx="3" fill="#fff" />
      <path
        d="M24 12h16M24 19h16"
        stroke="#b9c6c1"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path d="M4 28h56v22a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z" fill="#f2b84b" />
    </svg>
  );
}

/** The full folder beside the log in form. */
export function FullFolderPicture() {
  return (
    <svg aria-hidden="true" viewBox="0 0 440 320">
      <path
        d="M50 96a18 18 0 0 1 18-18h92l26 32h186a18 18 0 0 1 18 18v140a18 18 0 0 1-18 18H68a18 18 0 0 1-18-18z"
        fill="#084f45"
      />
      <g transform="rotate(-9 130 130)">
        <rect x="76" y="46" width="118" height="150" rx="10" fill="#fff" />
        <rect x="86" y="56" width="98" height="92" rx="4" fill="#f8b26a" />
        <circle cx="142" cy="104" r="17" fill="#fff0c2" />
        <path d="M86 114h98v34H86z" fill="#2d7f95" />
      </g>
      <g transform="rotate(8 310 130)">
        <rect x="252" y="50" width="120" height="150" rx="10" fill="#3d3557" />
        <circle cx="312" cy="112" r="26" fill="#fff" />
        <path d="M305 99l21 13-21 13z" fill="#3d3557" />
      </g>
      <rect x="160" y="20" width="122" height="168" rx="10" fill="#fff" />
      <path
        d="M180 52h82M180 72h82M180 92h54"
        stroke="#c9d3cf"
        strokeWidth="8"
        strokeLinecap="round"
      />
      <path
        d="M30 158a14 14 0 0 1 14-16h352a14 14 0 0 1 14 16l-14 122a18 18 0 0 1-18 16H62a18 18 0 0 1-18-16z"
        fill="#f2b84b"
      />
      <path
        d="M44 142h352a14 14 0 0 1 14 16H30a14 14 0 0 1 14-16z"
        fill="#ffd27a"
      />
    </svg>
  );
}

/** A page with the file's ending on it, such as PDF. */
export function DocumentPicture({ label }: { label: string }) {
  return (
    <svg className="document" viewBox="0 0 96 120">
      <path
        d="M8 6h56l24 24v84H8z"
        fill="#fff"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M64 6v24h24"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M22 46h52M22 58h52M22 70h34"
        stroke="#c9d3cf"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <rect x="8" y="84" width="80" height="30" fill="currentColor" />
      <text
        x="48"
        y="106"
        textAnchor="middle"
        fontSize="20"
        fontWeight="700"
        fill="#fff"
      >
        {label}
      </text>
    </svg>
  );
}
