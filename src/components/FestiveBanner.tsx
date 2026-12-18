import React, { useId } from 'react';

interface FestiveBannerProps {
  message: string;
}

/**
 * Splits longer festive German messages into two balanced lines so the serif
 * calligraphy stays large, centered, and easy to read along the curved ribbon.
 */
function splitBannerLines(message: string): string[] {
  const trimmed = message.trim();
  if (trimmed.length <= 22) return [trimmed];

  // Prefer breaking cleanly right after an en-dash, em-dash, or colon when both halves fit cleanly along the ribbon
  for (const sep of [' – ', ' — ', ': ']) {
    const sepIdx = trimmed.indexOf(sep);
    if (sepIdx !== -1) {
      const left = trimmed.slice(0, sepIdx + sep.length - 1).trim();
      const right = trimmed.slice(sepIdx + sep.length).trim();
      if (left.length <= 28 && right.length <= 39) {
        return [left, right];
      }
    }
  }

  // Otherwise choose the word boundary that minimizes the longer line
  let bestSplit = -1;
  let bestMaxLen = Infinity;
  let bestDiff = Infinity;
  for (let i = 0; i < trimmed.length; i++) {
    if (trimmed[i] !== ' ') continue;
    const leftLen = i;
    const rightLen = trimmed.length - i - 1;
    const maxLen = Math.max(leftLen, rightLen);
    const diff = Math.abs(leftLen - rightLen);
    if (maxLen < bestMaxLen || (maxLen === bestMaxLen && diff < bestDiff)) {
      bestMaxLen = maxLen;
      bestDiff = diff;
      bestSplit = i;
    }
  }

  if (bestSplit === -1) return [trimmed];
  return [trimmed.slice(0, bestSplit).trim(), trimmed.slice(bestSplit + 1).trim()];
}

export const FestiveBanner: React.FC<FestiveBannerProps> = ({ message }) => {
  const uid = useId().replace(/:/g, '');
  const lines = splitBannerLines(message);
  const longestLen = lines.reduce((m, line) => Math.max(m, line.length), 0);

  const fontSize =
    lines.length === 1
      ? longestLen <= 16
        ? 34
        : 30
      : longestLen <= 20
        ? 29
        : longestLen <= 26
          ? 26
          : longestLen <= 32
            ? 23.5
            : 21;

  const frontPath = 'M 68 38 C 175 10, 345 78, 532 54 L 532 146 C 345 170, 175 102, 68 130 Z';
  const topEdge = 'M 68 38 C 175 10, 345 78, 532 54';
  const topInner = 'M 68 47 C 175 19, 345 87, 532 63';
  const bottomInner = 'M 68 121 C 175 93, 345 161, 532 137';
  const bottomEdge = 'M 68 130 C 175 102, 345 170, 532 146';

  const singleLinePath = 'M 84 93 C 184 67, 342 130, 516 109';
  const line1Path = 'M 84 77 C 184 51, 342 114, 516 93';
  const line2Path = 'M 84 109 C 184 83, 342 146, 516 125';

  const textPathSingleId = `banner-tp-s-${uid}`;
  const textPath1Id = `banner-tp-1-${uid}`;
  const textPath2Id = `banner-tp-2-${uid}`;
  const frontClipId = `banner-clip-${uid}`;
  const crimsonGradId = `banner-crimson-${uid}`;
  const tailLeftGradId = `banner-tail-l-${uid}`;
  const tailRightGradId = `banner-tail-r-${uid}`;
  const foldDarkGradId = `banner-fold-${uid}`;
  const goldTrimGradId = `banner-gold-${uid}`;
  const goldTextGradId = `banner-text-gold-${uid}`;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-[44%] z-40 flex -translate-y-1/2 justify-center px-3"
    >
      <div className="animate-banner-unfurl w-full max-w-[460px]">
        <svg
          viewBox="0 0 600 186"
          className="block h-auto w-full overflow-visible"
          aria-label={message}
        >
          <defs>
            {/* Deep festive crimson velvet shading across the curved front ribbon */}
            <linearGradient id={crimsonGradId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#6c050a" />
              <stop offset="10%" stopColor="#a70c15" />
              <stop offset="32%" stopColor="#d91724" />
              <stop offset="54%" stopColor="#c9131e" />
              <stop offset="76%" stopColor="#e21c29" />
              <stop offset="91%" stopColor="#a30b14" />
              <stop offset="100%" stopColor="#640409" />
            </linearGradient>

            {/* Left swallowtail crimson shading */}
            <linearGradient id={tailLeftGradId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#db1a26" />
              <stop offset="62%" stopColor="#b50d17" />
              <stop offset="100%" stopColor="#5e0408" />
            </linearGradient>

            {/* Right swallowtail crimson shading */}
            <linearGradient id={tailRightGradId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#5e0408" />
              <stop offset="40%" stopColor="#b50d17" />
              <stop offset="100%" stopColor="#db1a26" />
            </linearGradient>

            {/* Shadowed inner back-fold antique gold */}
            <linearGradient id={foldDarkGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#462e03" />
              <stop offset="50%" stopColor="#896311" />
              <stop offset="100%" stopColor="#4f3404" />
            </linearGradient>

            {/* Gleaming metallic gold border gradient */}
            <linearGradient id={goldTrimGradId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#e6b018" />
              <stop offset="18%" stopColor="#fff28e" />
              <stop offset="42%" stopColor="#f0bd20" />
              <stop offset="68%" stopColor="#fff49c" />
              <stop offset="88%" stopColor="#e8b218" />
              <stop offset="100%" stopColor="#c78d0c" />
            </linearGradient>

            {/* Luminous warm gold calligraphy text gradient */}
            <linearGradient id={goldTextGradId} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#fff9d6" />
              <stop offset="48%" stopColor="#ffe17c" />
              <stop offset="100%" stopColor="#eab73f" />
            </linearGradient>

            {/* Clip front ribbon strokes neatly at the left/right curl seams */}
            <clipPath id={frontClipId}>
              <path d={frontPath} />
            </clipPath>

            {/* Curved text baseline paths matching the ribbon S-wave */}
            <path id={textPathSingleId} d={singleLinePath} fill="none" />
            <path id={textPath1Id} d={line1Path} fill="none" />
            <path id={textPath2Id} d={line2Path} fill="none" />
          </defs>

          {/* Soft ambient shadow grounding the banner gently over the starry scene */}
          <ellipse cx="300" cy="154" rx="224" ry="18" fill="rgba(4, 10, 24, 0.36)" />

          {/* === LEFT SWALLOWTAIL END === */}
          <g>
            <path
              d="M 10 62 Q 42 57, 74 44 L 74 138 Q 42 148, 12 152 Q 33 107, 10 62 Z"
              fill={`url(#${tailLeftGradId})`}
            />
            {/* Top double gold trim on left tail */}
            <path
              d="M 10 62 Q 42 57, 74 44"
              fill="none"
              stroke={`url(#${goldTrimGradId})`}
              strokeWidth="5.2"
              strokeLinecap="round"
            />
            <path
              d="M 13 70 Q 43 65, 74 52"
              fill="none"
              stroke={`url(#${goldTrimGradId})`}
              strokeWidth="2"
              strokeLinecap="round"
            />
            {/* Bottom double gold trim on left tail */}
            <path
              d="M 12 152 Q 42 148, 74 138"
              fill="none"
              stroke={`url(#${goldTrimGradId})`}
              strokeWidth="5.2"
              strokeLinecap="round"
            />
            <path
              d="M 15 144 Q 44 140, 74 130"
              fill="none"
              stroke={`url(#${goldTrimGradId})`}
              strokeWidth="2"
              strokeLinecap="round"
            />
          </g>

          {/* === RIGHT SWALLOWTAIL END === */}
          <g>
            <path
              d="M 526 36 Q 558 40, 590 30 Q 567 75, 590 120 Q 558 130, 526 126 Z"
              fill={`url(#${tailRightGradId})`}
            />
            {/* Top double gold trim on right tail */}
            <path
              d="M 526 36 Q 558 40, 590 30"
              fill="none"
              stroke={`url(#${goldTrimGradId})`}
              strokeWidth="5.2"
              strokeLinecap="round"
            />
            <path
              d="M 526 44 Q 557 48, 587 38"
              fill="none"
              stroke={`url(#${goldTrimGradId})`}
              strokeWidth="2"
              strokeLinecap="round"
            />
            {/* Bottom double gold trim on right tail */}
            <path
              d="M 526 126 Q 558 130, 590 120"
              fill="none"
              stroke={`url(#${goldTrimGradId})`}
              strokeWidth="5.2"
              strokeLinecap="round"
            />
            <path
              d="M 526 118 Q 557 122, 587 112"
              fill="none"
              stroke={`url(#${goldTrimGradId})`}
              strokeWidth="2"
              strokeLinecap="round"
            />
          </g>

          {/* === INNER SHADOWED CURL FOLDS (matching the reference ribbon) === */}
          {/* Bottom-left inner curl */}
          <path
            d="M 68 128 C 68 150, 96 154, 114 142 L 114 122 C 96 128, 78 130, 68 128 Z"
            fill={`url(#${foldDarkGradId})`}
          />
          {/* Top-right inner curl */}
          <path
            d="M 532 54 C 532 32, 504 28, 486 40 L 486 60 C 504 54, 522 52, 532 54 Z"
            fill={`url(#${foldDarkGradId})`}
          />

          {/* === MAIN CURVED FRONT RIBBON === */}
          <path d={frontPath} fill={`url(#${crimsonGradId})`} />

          {/* Subtle silk sheen highlight across the upper belly of the ribbon */}
          <path
            d="M 86 58 C 184 34, 344 98, 514 76"
            fill="none"
            stroke="rgba(255, 224, 198, 0.14)"
            strokeWidth="14"
            strokeLinecap="round"
            clipPath={`url(#${frontClipId})`}
          />

          {/* Double golden borders along top and bottom edges of front ribbon */}
          <g clipPath={`url(#${frontClipId})`}>
            <path d={topEdge} fill="none" stroke={`url(#${goldTrimGradId})`} strokeWidth="11" />
            <path d={topInner} fill="none" stroke={`url(#${goldTrimGradId})`} strokeWidth="2.3" />
            <path d={bottomInner} fill="none" stroke={`url(#${goldTrimGradId})`} strokeWidth="2.3" />
            <path d={bottomEdge} fill="none" stroke={`url(#${goldTrimGradId})`} strokeWidth="11" />
          </g>

          {/* Outer crisp gold rim outline on top & bottom */}
          <path
            d={topEdge}
            fill="none"
            stroke={`url(#${goldTrimGradId})`}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d={bottomEdge}
            fill="none"
            stroke={`url(#${goldTrimGradId})`}
            strokeWidth="2.2"
            strokeLinecap="round"
          />

          {/* === CURVED FESTIVE SERIF CALLIGRAPHY (Luminous Gold) === */}
          {lines.length === 1 ? (
            <g className="font-storybook" fontWeight="700" fontSize={fontSize} letterSpacing="0.4">
              {/* Crisp burgundy shadow pass for instant mobile legibility (zero filter cost) */}
              <text fill="rgba(54, 4, 9, 0.84)" dy="1.8" dx="0.8">
                <textPath href={`#${textPathSingleId}`} startOffset="50%" textAnchor="middle">
                  {lines[0]}
                </textPath>
              </text>
              <text fill={`url(#${goldTextGradId})`}>
                <textPath href={`#${textPathSingleId}`} startOffset="50%" textAnchor="middle">
                  {lines[0]}
                </textPath>
              </text>
            </g>
          ) : (
            <g className="font-storybook" fontWeight="700" fontSize={fontSize} letterSpacing="0.35">
              <text fill="rgba(54, 4, 9, 0.84)" dy="1.7" dx="0.8">
                <textPath href={`#${textPath1Id}`} startOffset="50%" textAnchor="middle">
                  {lines[0]}
                </textPath>
              </text>
              <text fill={`url(#${goldTextGradId})`}>
                <textPath href={`#${textPath1Id}`} startOffset="50%" textAnchor="middle">
                  {lines[0]}
                </textPath>
              </text>

              <text fill="rgba(54, 4, 9, 0.84)" dy="1.7" dx="0.8">
                <textPath href={`#${textPath2Id}`} startOffset="50%" textAnchor="middle">
                  {lines[1]}
                </textPath>
              </text>
              <text fill={`url(#${goldTextGradId})`}>
                <textPath href={`#${textPath2Id}`} startOffset="50%" textAnchor="middle">
                  {lines[1]}
                </textPath>
              </text>
            </g>
          )}
        </svg>
      </div>
    </div>
  );
};
