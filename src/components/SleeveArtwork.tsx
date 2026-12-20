import type { QuizSummary } from '../types';

export interface SubjectMotif {
  ink: string;
  accent: string;
  secondary: string;
  paper: string;
  motifName: string;
}

export function getSubjectMotif(subjectName: string, code: string): SubjectMotif {
  const key = subjectName.toLowerCase();
  if (key.includes('java')) {
    return { ink: '#141414', accent: '#1F3FB0', secondary: '#C43D2B', paper: '#EBE6DA', motifName: 'java' };
  }
  if (key.includes('python')) {
    return { ink: '#141414', accent: '#1F3FB0', secondary: '#2E6A5C', paper: '#E9E5D8', motifName: 'python' };
  }
  if (key === 'c' || key.includes('c prog')) {
    return { ink: '#141414', accent: '#C43D2B', secondary: '#1F3FB0', paper: '#ECE7DC', motifName: 'c' };
  }
  if (key.includes('dbms') || key.includes('data')) {
    return { ink: '#141414', accent: '#1F3FB0', secondary: '#6C3BA0', paper: '#EAE5DA', motifName: 'dbms' };
  }
  if (key.includes('network')) {
    return { ink: '#141414', accent: '#1F3FB0', secondary: '#C43D2B', paper: '#E8E4D9', motifName: 'networks' };
  }
  if (key.includes('math')) {
    return { ink: '#141414', accent: '#6C3BA0', secondary: '#C43D2B', paper: '#EBE6DC', motifName: 'math' };
  }
  const hash = (subjectName + code).split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  const palettes: SubjectMotif[] = [
    { ink: '#141414', accent: '#1F3FB0', secondary: '#C43D2B', paper: '#EBE6DA', motifName: 'default' },
    { ink: '#141414', accent: '#C43D2B', secondary: '#1F3FB0', paper: '#E9E4D8', motifName: 'default' },
    { ink: '#141414', accent: '#6C3BA0', secondary: '#1F3FB0', paper: '#EAE5DA', motifName: 'default' },
  ];
  return palettes[hash % palettes.length];
}

/** Duotone screen-print illustration SVG inside cover or detail poster */
export function DuotoneArtwork({
  motif,
  x,
  y,
  w,
  h,
}: {
  motif: SubjectMotif;
  x: number;
  y: number;
  w: number;
  h: number;
}) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const r = Math.min(w, h) * 0.36;

  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill={motif.paper} />
      {/* Subtle archival border lines */}
      <rect x={x + 6} y={y + 6} width={w - 12} height={h - 12} fill="none" stroke={motif.ink} strokeWidth="1" strokeOpacity="0.22" />

      {motif.motifName === 'java' && (
        <>
          <circle cx={cx} cy={cy - h * 0.04} r={r * 1.15} fill={motif.accent} fillOpacity="0.92" />
          <path
            d={`M${cx - r * 0.55} ${cy - h * 0.04} h${r * 1.1} v${r * 0.65} a${r * 0.55} ${r * 0.42} 0 0 1 ${-r * 1.1} 0 z`}
            fill={motif.paper}
            stroke={motif.ink}
            strokeWidth="3"
          />
          <path
            d={`M${cx + r * 0.55} ${cy + r * 0.06} c${r * 0.45} 0 ${r * 0.45} ${r * 0.48} 0 ${r * 0.48}`}
            fill="none"
            stroke={motif.ink}
            strokeWidth="4"
          />
          <path d={`M${cx - r * 0.25} ${cy - r * 0.32} q-10 -22 8 -40`} fill="none" stroke={motif.secondary} strokeWidth="5" />
          <path d={`M${cx + r * 0.12} ${cy - r * 0.35} q-10 -26 8 -46`} fill="none" stroke={motif.paper} strokeWidth="5" />
          <rect x={x + w * 0.12} y={y + h * 0.78} width={w * 0.76} height="10" fill={motif.ink} />
          <rect x={x + w * 0.22} y={y + h * 0.83} width={w * 0.56} height="6" fill={motif.secondary} />
        </>
      )}

      {motif.motifName === 'python' && (
        <>
          <rect x={x + w * 0.08} y={y + h * 0.08} width={w * 0.84} height={h * 0.84} fill={motif.accent} fillOpacity="0.1" />
          <path
            d={`M${cx} ${y + h * 0.16} C${cx + r * 1.25} ${y + h * 0.16}, ${cx + r * 1.15} ${cy}, ${cx} ${cy} C${cx - r * 1.15} ${cy}, ${cx - r * 1.25} ${y + h * 0.84}, ${cx} ${y + h * 0.84}`}
            fill="none"
            stroke={motif.accent}
            strokeWidth={r * 0.42}
            strokeLinecap="round"
          />
          <path
            d={`M${cx} ${y + h * 0.16} C${cx + r * 1.25} ${y + h * 0.16}, ${cx + r * 1.15} ${cy}, ${cx} ${cy} C${cx - r * 1.15} ${cy}, ${cx - r * 1.25} ${y + h * 0.84}, ${cx} ${y + h * 0.84}`}
            fill="none"
            stroke={motif.ink}
            strokeWidth="3"
          />
          <circle cx={cx + r * 0.26} cy={y + h * 0.25} r={r * 0.12} fill={motif.paper} />
          <circle cx={cx - r * 0.26} cy={y + h * 0.75} r={r * 0.12} fill={motif.secondary} />
        </>
      )}

      {motif.motifName === 'c' && (
        <>
          <rect x={cx - r * 1.05} y={cy - r * 1.05} width={r * 2.1} height={r * 2.1} fill={motif.ink} />
          <path
            d={`M${cx + r * 0.55} ${cy - r * 0.45} A${r * 0.72} ${r * 0.72} 0 1 0 ${cx + r * 0.55} ${cy + r * 0.45}`}
            fill="none"
            stroke={motif.paper}
            strokeWidth={r * 0.34}
          />
          <rect x={x + w * 0.1} y={cy + r * 1.22} width={w * 0.8} height={h * 0.08} fill={motif.accent} />
          <circle cx={cx + r * 0.55} cy={cy} r={r * 0.16} fill={motif.secondary} />
        </>
      )}

      {motif.motifName === 'dbms' && (
        <>
          {[0.24, 0.46, 0.68].map((t, i) => {
            const ry = y + h * t;
            const fill = i === 0 ? motif.accent : i === 1 ? motif.ink : motif.secondary;
            return (
              <g key={t}>
                <ellipse cx={cx} cy={ry + h * 0.09} rx={r * 1.05} ry={r * 0.24} fill={fill} />
                <rect x={cx - r * 1.05} y={ry} width={r * 2.1} height={h * 0.09} fill={fill} />
                <ellipse cx={cx} cy={ry} rx={r * 1.05} ry={r * 0.24} fill={motif.paper} stroke={motif.ink} strokeWidth="3" />
              </g>
            );
          })}
        </>
      )}

      {motif.motifName === 'networks' && (
        <>
          <circle cx={cx} cy={cy} r={r * 1.1} fill={motif.accent} fillOpacity="0.14" stroke={motif.accent} strokeWidth="2" />
          {[
            [cx - r * 0.85, cy - r * 0.55],
            [cx + r * 0.85, cy - r * 0.45],
            [cx - r * 0.72, cy + r * 0.72],
            [cx + r * 0.76, cy + r * 0.68],
            [cx, cy - r * 1.0],
          ].map(([nx, ny], i) => (
            <g key={i}>
              <line x1={cx} y1={cy} x2={nx} y2={ny} stroke={motif.ink} strokeWidth="3" />
              <circle cx={nx} cy={ny} r={r * 0.18} fill={i % 2 === 0 ? motif.secondary : motif.accent} stroke={motif.ink} strokeWidth="2" />
            </g>
          ))}
          <circle cx={cx} cy={cy} r={r * 0.34} fill={motif.ink} />
          <circle cx={cx} cy={cy} r={r * 0.14} fill={motif.paper} />
        </>
      )}

      {motif.motifName === 'math' && (
        <>
          <polygon
            points={`${cx},${y + h * 0.16} ${x + w * 0.84},${y + h * 0.78} ${x + w * 0.16},${y + h * 0.78}`}
            fill={motif.accent}
            fillOpacity="0.9"
          />
          <circle cx={cx} cy={y + h * 0.54} r={r * 0.62} fill="none" stroke={motif.paper} strokeWidth="5" />
          <line x1={x + w * 0.12} y1={y + h * 0.54} x2={x + w * 0.88} y2={y + h * 0.54} stroke={motif.secondary} strokeWidth="4" />
          <line x1={cx} y1={y + h * 0.1} x2={cx} y2={y + h * 0.88} stroke={motif.ink} strokeWidth="2" />
        </>
      )}

      {motif.motifName === 'default' && (
        <>
          <rect x={cx - r} y={cy - r} width={r * 2} height={r * 2} fill={motif.accent} transform={`rotate(12 ${cx} ${cy})`} />
          <circle cx={cx} cy={cy} r={r * 0.68} fill={motif.paper} stroke={motif.ink} strokeWidth="3" />
          <circle cx={cx} cy={cy} r={r * 0.25} fill={motif.secondary} />
        </>
      )}
    </g>
  );
}

/** Vertical VHS Spine artwork for the 3D curved shelf */
export function SpineSleeve({ quiz }: { quiz: QuizSummary }) {
  const motif = getSubjectMotif(quiz.subjectName, quiz.subjectCode);
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        background: motif.paper,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '8% 6%',
        color: motif.ink,
        boxShadow: 'inset -2px 0 6px rgba(20,16,10,0.12), inset 1px 0 0 rgba(255,255,255,0.6)',
      }}
    >
      {/* Top duotone emblem */}
      <svg viewBox="0 0 100 100" style={{ width: '82%', height: 'auto', flexShrink: 0 }}>
        <DuotoneArtwork motif={motif} x={2} y={2} w={96} h={96} />
      </svg>

      {/* Vertical serif title */}
      <div
        style={{
          writingMode: 'vertical-rl',
          textOrientation: 'mixed',
          fontFamily: 'var(--serif)',
          fontWeight: 600,
          fontSize: 'clamp(9px, 1.05vw, 15px)',
          letterSpacing: '0.06em',
          lineHeight: 1,
          color: motif.ink,
          textTransform: 'uppercase',
          maxHeight: '48%',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {quiz.subjectName}
      </div>

      {/* Bottom publisher stamp + boxed code */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '4px',
          width: '100%',
          flexShrink: 0,
        }}
      >
        <span
          style={{
            fontFamily: 'var(--sans)',
            fontSize: 'clamp(6px, 0.48vw, 7.5px)',
            fontWeight: 600,
            letterSpacing: '0.14em',
            color: motif.accent,
          }}
        >
          AMC
        </span>
        <span
          style={{
            border: `1px solid ${motif.ink}`,
            padding: '2px 3px',
            fontFamily: 'var(--mono)',
            fontSize: 'clamp(6px, 0.48vw, 7.5px)',
            fontWeight: 600,
            letterSpacing: '0.06em',
            lineHeight: 1,
            color: motif.ink,
          }}
        >
          QUIZ
        </span>
      </div>
    </div>
  );
}

/** Front VHS Cover artwork (1:1.9 ratio) for the active center tape */
export function CoverSleeve({ quiz }: { quiz: QuizSummary }) {
  const motif = getSubjectMotif(quiz.subjectName, quiz.subjectCode);
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        background: motif.paper,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '7% 7.5%',
        color: motif.ink,
        boxShadow: 'inset 0 0 0 1px rgba(20,20,20,0.16), inset 4px 0 12px rgba(20,16,10,0.08)',
      }}
    >
      <div>
        <p
          style={{
            fontFamily: 'var(--sans)',
            fontSize: 'clamp(6.5px, 0.56vw, 8.5px)',
            fontWeight: 600,
            letterSpacing: '0.16em',
            color: motif.accent,
            margin: 0,
            textTransform: 'uppercase',
          }}
        >
          AMC ENGINEERING COLLEGE
        </p>
        <div style={{ height: 1, background: motif.ink, opacity: 0.25, margin: '6px 0 8px' }} />
        <h3
          style={{
            fontFamily: 'var(--serif)',
            fontWeight: 400,
            fontSize: 'clamp(14px, 1.55vw, 24px)',
            lineHeight: 1.02,
            letterSpacing: '-0.02em',
            color: motif.ink,
            margin: 0,
          }}
        >
          {quiz.subjectName}
        </h3>
        <p
          style={{
            fontFamily: 'var(--sans)',
            fontSize: 'clamp(6.5px, 0.56vw, 8.5px)',
            fontWeight: 500,
            letterSpacing: '0.06em',
            color: 'var(--muted)',
            margin: '4px 0 0',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}
        >
          {quiz.title}
        </p>
      </div>

      {/* Center duotone screen-print plate */}
      <svg viewBox="0 0 320 340" style={{ width: '100%', height: 'auto', flex: '1 1 auto', margin: '6% 0' }}>
        <DuotoneArtwork motif={motif} x={0} y={0} w={320} h={340} />
      </svg>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
        <span
          style={{
            fontFamily: 'var(--mono)',
            fontSize: 'clamp(6.5px, 0.55vw, 8.5px)',
            fontWeight: 500,
            color: motif.ink,
            letterSpacing: '0.06em',
          }}
        >
          {quiz.subjectCode} · {quiz.durationMinutes}M
        </span>
        <span
          style={{
            border: `1px solid ${motif.ink}`,
            padding: '2px 5px',
            fontFamily: 'var(--mono)',
            fontSize: 'clamp(6px, 0.5vw, 7.5px)',
            fontWeight: 600,
            letterSpacing: '0.1em',
            lineHeight: 1,
            color: motif.ink,
          }}
        >
          MCQ
        </span>
      </div>
    </div>
  );
}

/** High-resolution 474×900 SVG Poster for the Detail Sheet ink-blot reveal */
export function PosterArtworkGroup({ quiz }: { quiz: QuizSummary }) {
  const motif = getSubjectMotif(quiz.subjectName, quiz.subjectCode);
  return (
    <g>
      <rect x="0" y="0" width="474" height="900" fill={motif.paper} />
      <rect x="18" y="18" width="438" height="864" fill="none" stroke={motif.ink} strokeWidth="1.5" strokeOpacity="0.22" />

      <text x="38" y="64" fontFamily="Inter Tight, sans-serif" fontSize="14" fontWeight="600" letterSpacing="3" fill={motif.accent}>
        AMC ENGINEERING COLLEGE
      </text>
      <line x1="38" y1="84" x2="436" y2="84" stroke={motif.ink} strokeWidth="1.2" strokeOpacity="0.35" />

      <text x="38" y="148" fontFamily="Newsreader, Georgia, serif" fontSize="58" fontWeight="400" letterSpacing="-1.5" fill={motif.ink}>
        {quiz.subjectName}
      </text>
      <text x="38" y="186" fontFamily="Inter Tight, sans-serif" fontSize="18" fontWeight="500" fill={motif.accent}>
        {quiz.title.length > 34 ? `${quiz.title.slice(0, 34)}…` : quiz.title}
      </text>

      <DuotoneArtwork motif={motif} x={38} y={222} w={398} h={490} />

      <line x1="38" y1="744" x2="436" y2="744" stroke={motif.ink} strokeWidth="1.2" strokeOpacity="0.35" />
      <text x="38" y="790" fontFamily="IBM Plex Mono, monospace" fontSize="22" fontWeight="600" fill={motif.ink}>
        {quiz.subjectCode}
      </text>
      <text x="38" y="824" fontFamily="Inter Tight, sans-serif" fontSize="14" fontWeight="600" letterSpacing="2" fill="#6D6A63">
        {quiz.questionCount} MCQS · {quiz.durationMinutes} MIN · {quiz.totalMarks} MARKS
      </text>

      <rect x="366" y="772" width="70" height="36" fill="none" stroke={motif.ink} strokeWidth="2" />
      <text x="401" y="796" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="16" fontWeight="600" letterSpacing="2" fill={motif.ink}>
        MCQ
      </text>
    </g>
  );
}
