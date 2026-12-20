import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PublicOverview, QuizSummary, User, UserRole } from '../types';
import { CoverSleeve, PosterArtworkGroup, SpineSleeve } from './SleeveArtwork';

interface ArchiveHeroProps {
  overview: PublicOverview | null;
  quizzes: QuizSummary[];
  currentUser: User | null;
  onStartQuiz: (quizId: number) => void;
  onOpenAuth: (role: UserRole) => void;
  onOpenDashboard: () => void;
  onOpenLeaderboard: () => void;
}

type OverlayType = null | 'subjects' | 'menu';

const PERSPECTIVE = 1400;
const INK_CIRCLES: Array<[cx: number, cy: number, delay: number]> = [
  [150, 330, 0],
  [340, 600, 120],
  [250, 120, 220],
  [90, 760, 300],
  [400, 250, 360],
  [260, 860, 420],
  [230, 470, 180],
];

function smoothstep(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

function B(r: number): number {
  if (Math.abs(r) < 1) {
    return (r + Math.sin(Math.PI * r) / Math.PI) / 2;
  }
  return r > 0 ? 0.5 : -0.5;
}

// Guarantee at least 36 virtual tapes so ~11 spines curve cleanly on both sides
function buildVirtualTapes(quizzes: QuizSummary[]) {
  if (quizzes.length === 0) return [];
  const copies = Math.max(3, Math.ceil(36 / quizzes.length));
  const list: Array<{ v: number; idx: number; quiz: QuizSummary }> = [];
  for (let c = 0; c < copies; c++) {
    for (let i = 0; i < quizzes.length; i++) {
      list.push({ v: c * quizzes.length + i, idx: i, quiz: quizzes[i] });
    }
  }
  return list;
}

export function ArchiveHero({
  overview,
  quizzes,
  currentUser,
  onStartQuiz,
  onOpenAuth,
  onOpenDashboard,
  onOpenLeaderboard,
}: ArchiveHeroProps) {
  const tapes = useMemo(() => buildVirtualTapes(quizzes), [quizzes]);
  const totalTapes = tapes.length;
  const count = quizzes.length;

  const initialIdx = count > 0 ? Math.min(Math.floor(count / 2), count - 1) : 0;
  const [activeIdx, setActiveIdx] = useState(initialIdx);
  const [detailQuiz, setDetailQuiz] = useState<QuizSummary | null>(quizzes[initialIdx] ?? null);
  const [overlay, setOverlay] = useState<OverlayType>(null);

  // Refs for direct rAF animation
  const probeRef = useRef<HTMLDivElement | null>(null);
  const tapeRefs = useRef<Array<HTMLDivElement | null>>([]);
  const spineRefs = useRef<Array<HTMLDivElement | null>>([]);
  const coverRefs = useRef<Array<HTMLDivElement | null>>([]);
  const playRingRef = useRef<HTMLDivElement | null>(null);
  const tlDotRef = useRef<HTMLDivElement | null>(null);
  const tlRef = useRef<HTMLDivElement | null>(null);
  const cursorRef = useRef<HTMLDivElement | null>(null);

  const capTitleMaskRef = useRef<HTMLDivElement | null>(null);
  const capSubMaskRef = useRef<HTMLDivElement | null>(null);
  const capMetaMaskRef = useRef<HTMLDivElement | null>(null);

  const detailRef = useRef<HTMLDivElement | null>(null);
  const detailTextRefs = useRef<Array<HTMLElement | null>>([]);
  const circleRefs = useRef<Array<SVGCircleElement | null>>([]);

  const animRef = useRef({
    s: 0,
    T: 0,
    activeIdx: 0,
    count: 0,
    totalTapes: 0,
    dragging: false,
    dragMoved: false,
    dragStartX: 0,
    dragT0: 0,
    hoveredTape: -1,
    lifts: new Float32Array(64),
    mx: typeof window !== 'undefined' ? window.innerWidth / 2 : 720,
    my: typeof window !== 'undefined' ? window.innerHeight / 2 : 450,
    cx: typeof window !== 'undefined' ? window.innerWidth / 2 : 720,
    cy: typeof window !== 'undefined' ? window.innerHeight / 2 : 450,
    tiltX: 0,
    tiltY: 0,
    dotPos: 0,
    detailOpen: false,
    detailClosing: false,
    overlayOpen: false,
    pointerFine: false,
    overButton: false,
    reducedMotion: false,
    wheelTimer: 0,
    inkAnims: [] as Animation[],
    detailAnims: [] as Animation[],
    H: 380,
    ws: 64,
    d: 200,
    gap: 13,
    U: 494,
    XS: new Float32Array(1000),
  });

  // Keep body scroll locked & custom cursor active while on hero
  useEffect(() => {
    document.body.classList.add('lv-hero-active');
    return () => {
      document.body.classList.remove('lv-hero-active');
    };
  }, []);

  useEffect(() => {
    animRef.current.overlayOpen = overlay !== null;
  }, [overlay]);

  const swapCaptionLine = useCallback(
    (maskEl: HTMLDivElement | null, text: string, dir: number, instant: boolean) => {
      if (!maskEl) return;
      const existing = Array.from(maskEl.children) as HTMLElement[];
      if (instant) {
        maskEl.innerHTML = '';
        const span = document.createElement('span');
        span.textContent = text;
        maskEl.appendChild(span);
        return;
      }
      const d = dir >= 0 ? 1 : -1;
      const nextSpan = document.createElement('span');
      nextSpan.textContent = text;
      nextSpan.style.transform = `translateY(${d * 105}%)`;
      maskEl.appendChild(nextSpan);

      nextSpan.animate(
        [{ transform: `translateY(${d * 105}%)` }, { transform: 'translateY(0%)' }],
        { duration: 650, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' },
      );

      for (const old of existing) {
        const computed = getComputedStyle(old).transform;
        const from = computed && computed !== 'none' ? computed : 'translateY(0%)';
        const anim = old.animate(
          [{ transform: from }, { transform: `translateY(${-d * 105}%)` }],
          { duration: 650, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' },
        );
        anim.onfinish = () => {
          if (old.parentNode === maskEl) maskEl.removeChild(old);
        };
      }
    },
    [],
  );

  // Sync counts & initial caption when quizzes load
  useEffect(() => {
    const st = animRef.current;
    st.count = count;
    st.totalTapes = totalTapes;
    if (st.lifts.length < totalTapes) {
      st.lifts = new Float32Array(totalTapes + 8);
    }
    if (count > 0) {
      const startSlot = initialIdx + count;
      st.s = startSlot;
      st.T = startSlot;
      st.activeIdx = initialIdx;
      st.dotPos = count > 1 ? initialIdx / (count - 1) : 0.5;
      setActiveIdx(initialIdx);
      const q = quizzes[initialIdx];
      setDetailQuiz(q);
      swapCaptionLine(capTitleMaskRef.current, q.title, 1, true);
      swapCaptionLine(capSubMaskRef.current, `${q.subjectCode} / ${q.subjectName.toUpperCase()}`, 1, true);
      swapCaptionLine(
        capMetaMaskRef.current,
        `${q.durationMinutes} MIN — ${q.questionCount} MCQS — ${q.difficulty.toUpperCase()}`,
        1,
        true,
      );
    }
  }, [count, initialIdx, quizzes, swapCaptionLine, totalTapes]);

  const measureGeometry = useCallback(() => {
    const st = animRef.current;
    const probeH = probeRef.current?.getBoundingClientRect().height || 0;
    const H = probeH > 10 ? probeH : Math.min(window.innerHeight * 0.47, window.innerWidth * 0.33);
    const isMobile = window.innerWidth <= 767;
    const ws = (H * 142) / 840;
    const d = (H * 474) / 900;
    const gap = H * 0.035;
    const U = H * (isMobile ? 1.05 : 1.3);

    const maxSteps = Math.ceil((3 * U) / 2) + 2;
    const XS = new Float32Array(maxSteps);
    let acc = 0;
    for (let i = 0; i < maxSteps; i++) {
      XS[i] = acc;
      acc += 2 / (1 + Math.pow((i * 2) / U, 1.6));
    }

    st.H = H;
    st.ws = ws;
    st.d = d;
    st.gap = gap;
    st.U = U;
    st.XS = XS;
  }, []);

  const getRel = (v: number, s: number, tot: number) => {
    let r = mod(v - s, tot);
    if (r >= tot / 2) r -= tot;
    return r;
  };

  const getActiveCoverRect = useCallback(() => {
    const st = animRef.current;
    let bestEl: HTMLDivElement | null = null;
    let bestAbs = Infinity;
    for (let v = 0; v < st.totalTapes; v++) {
      const r = Math.abs(getRel(v, st.s, st.totalTapes));
      if (r < bestAbs) {
        bestAbs = r;
        bestEl = coverRefs.current[v];
      }
    }
    if (bestEl) {
      const rect = bestEl.getBoundingClientRect();
      if (rect.width > 10 && rect.height > 10) return rect;
    }
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight * (window.innerWidth <= 767 ? 0.43 : 0.41);
    return {
      top: cy - st.H / 2,
      left: cx - st.d / 2,
      right: cx + st.d / 2,
      bottom: cy + st.H / 2,
    };
  }, []);

  const rectToInset = useCallback(
    (rect: { top: number; left: number; right: number; bottom: number }, round = 3) => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      return `inset(${Math.max(0, rect.top)}px ${Math.max(0, vw - rect.right)}px ${Math.max(
        0,
        vh - rect.bottom,
      )}px ${Math.max(0, rect.left)}px round ${round}px)`;
    },
    [],
  );

  const openDetail = useCallback(() => {
    const st = animRef.current;
    if (st.detailOpen || st.detailClosing || st.count === 0) return;

    const snapped = Math.round(st.T);
    st.T = snapped;
    st.s = snapped;
    const idx = mod(snapped, st.count);
    st.activeIdx = idx;
    const q = quizzes[idx];
    setActiveIdx(idx);
    setDetailQuiz(q);

    const detailEl = detailRef.current;
    if (!detailEl) return;

    st.detailAnims.forEach((a) => a.cancel());
    st.inkAnims.forEach((a) => a.cancel());
    st.detailAnims = [];
    st.inkAnims = [];

    for (let i = 0; i < INK_CIRCLES.length; i++) {
      circleRefs.current[i]?.setAttribute('r', '0');
    }

    const startClip = rectToInset(getActiveCoverRect(), 3);
    st.detailOpen = true;
    detailEl.classList.add('visible');
    detailEl.scrollTop = 0;

    const rm = st.reducedMotion;
    st.detailAnims.push(
      detailEl.animate(
        [{ clipPath: startClip }, { clipPath: 'inset(0px 0px 0px 0px round 0px)' }],
        { duration: rm ? 1 : 1050, easing: 'cubic-bezier(.76,0,.18,1)', fill: 'both' },
      ),
    );

    detailTextRefs.current.forEach((el, i) => {
      if (!el) return;
      el.style.transform = rm ? 'translateY(0%)' : 'translateY(110%)';
      st.detailAnims.push(
        el.animate([{ transform: 'translateY(110%)' }, { transform: 'translateY(0%)' }], {
          duration: rm ? 1 : 900,
          delay: rm ? 0 : 620 + i * 75,
          easing: 'cubic-bezier(.2,.8,.2,1)',
          fill: 'both',
        }),
      );
    });

    INK_CIRCLES.forEach(([, , delay], i) => {
      const c = circleRefs.current[i];
      if (!c) return;
      const anim = c.animate([{ r: '0px' }, { r: '720px' }], {
        duration: 1250,
        delay: rm ? 0 : 520 + delay,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'both',
      });
      if (rm) {
        anim.currentTime = 5000;
        c.setAttribute('r', '720');
      }
      anim.onfinish = () => c.setAttribute('r', '720');
      st.inkAnims.push(anim);
    });
  }, [getActiveCoverRect, quizzes, rectToInset]);

  const closeDetail = useCallback(() => {
    const st = animRef.current;
    const detailEl = detailRef.current;
    if (!st.detailOpen || st.detailClosing || !detailEl) return;

    st.detailClosing = true;
    const targetClip = rectToInset(getActiveCoverRect(), 3);
    const anim = detailEl.animate(
      [{ clipPath: 'inset(0px 0px 0px 0px round 0px)' }, { clipPath: targetClip }],
      { duration: st.reducedMotion ? 1 : 850, easing: 'cubic-bezier(.76,0,.18,1)', fill: 'both' },
    );

    anim.onfinish = () => {
      detailEl.classList.remove('visible');
      st.detailAnims.forEach((a) => a.cancel());
      st.inkAnims.forEach((a) => a.cancel());
      anim.cancel();
      st.detailAnims = [];
      st.inkAnims = [];
      for (let i = 0; i < INK_CIRCLES.length; i++) {
        circleRefs.current[i]?.setAttribute('r', '0');
      }
      st.detailOpen = false;
      st.detailClosing = false;
    };
  }, [getActiveCoverRect, rectToInset]);

  const stepShelf = useCallback((delta: number) => {
    if (animRef.current.detailOpen || animRef.current.count === 0) return;
    animRef.current.T = Math.round(animRef.current.T) + delta;
  }, []);

  const jumpToQuizIndex = useCallback((targetIdx: number) => {
    const st = animRef.current;
    if (st.count === 0) return;
    const curMod = mod(Math.round(st.T), st.count);
    let diff = targetIdx - curMod;
    if (diff > st.count / 2) diff -= st.count;
    if (diff < -st.count / 2) diff += st.count;
    st.T = Math.round(st.T) + diff;
  }, []);

  // Single rAF loop driving shelf physics, tilt, timeline dot, and custom cursor
  useEffect(() => {
    const st = animRef.current;
    st.pointerFine = window.matchMedia('(pointer: fine)').matches;
    const rmQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    st.reducedMotion = rmQuery.matches;
    const onRmChange = (e: MediaQueryListEvent) => {
      st.reducedMotion = e.matches;
    };
    rmQuery.addEventListener('change', onRmChange);

    measureGeometry();
    window.addEventListener('resize', measureGeometry);

    const onPointerMove = (e: PointerEvent) => {
      st.mx = e.clientX;
      st.my = e.clientY;
      const target = e.target as HTMLElement | null;
      st.overButton = Boolean(target?.closest('button, a, .lv-tl-hit'));
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const { H, ws, d, gap, U, XS, count: cnt, totalTapes: tot } = st;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const isMobile = vw <= 767;
      const shelfCentreY = vh * (isMobile ? 0.43 : 0.41);

      if (cnt > 0 && tot > 0) {
        if (st.reducedMotion) {
          st.s = st.T;
        } else {
          const kSpring = st.dragging ? 18 : 5.2;
          st.s += (st.T - st.s) * (1 - Math.exp(-kSpring * dt));
        }

        if (Math.abs(st.s - cnt) > 4 * cnt) {
          const shift = Math.round((st.s - cnt) / cnt) * cnt;
          st.s -= shift;
          st.T -= shift;
        }

        const nextIdx = mod(Math.round(st.s), cnt);
        if (nextIdx !== st.activeIdx) {
          const dir = Math.sign(st.T - st.s) || (nextIdx > st.activeIdx ? 1 : -1);
          st.activeIdx = nextIdx;
          setActiveIdx(nextIdx);
          const q = quizzes[nextIdx];
          if (q) {
            swapCaptionLine(capTitleMaskRef.current, q.title, dir, st.reducedMotion);
            swapCaptionLine(
              capSubMaskRef.current,
              `${q.subjectCode} / ${q.subjectName.toUpperCase()}`,
              dir,
              st.reducedMotion,
            );
            swapCaptionLine(
              capMetaMaskRef.current,
              `${q.durationMinutes} MIN — ${q.questionCount} MCQS — ${q.difficulty.toUpperCase()}`,
              dir,
              st.reducedMotion,
            );
          }
        }

        const settled = Math.abs(st.T - st.s) < 0.3;
        const onCover =
          !st.detailOpen &&
          !st.overlayOpen &&
          !st.dragging &&
          settled &&
          Math.abs(st.mx - vw / 2) <= 0.55 * d &&
          Math.abs(st.my - shelfCentreY) <= 0.55 * H;

        let targetTiltY = ((st.mx - vw / 2) / Math.max(1, vw)) * 4;
        let targetTiltX = 0;
        if (onCover) {
          targetTiltY = ((st.mx - vw / 2) / (0.55 * d)) * 8;
          targetTiltX = -((st.my - shelfCentreY) / (H / 2)) * 5;
        }
        const tiltEase = st.reducedMotion ? 1 : 1 - Math.exp(-7 * dt);
        st.tiltY += (targetTiltY - st.tiltY) * tiltEase;
        st.tiltX += (targetTiltX - st.tiltX) * tiltEase;

        const maxU = U * 1.95;
        const liftEase = 1 - Math.exp(-12 * dt);

        for (let v = 0; v < tot; v++) {
          const tapeEl = tapeRefs.current[v];
          if (!tapeEl) continue;

          const r = getRel(v, st.s, tot);
          const u = r * (ws + gap) + (d - ws + 1.4 * gap) * B(r);
          if (Math.abs(u) > maxU) {
            tapeEl.style.display = 'none';
            continue;
          }
          tapeEl.style.display = 'block';

          const o = smoothstep(Math.max(0, 1 - Math.abs(r)));
          const sc = 1 / (1 + Math.pow(Math.abs(u) / U, 1.6));
          const k = 1 / sc;

          const xsIdx = Math.min(XS.length - 1, Math.floor(Math.abs(u) / 2));
          const xScreen = (u >= 0 ? 1 : -1) * XS[xsIdx];

          const wantLift =
            !st.detailOpen &&
            !st.overlayOpen &&
            !st.dragging &&
            st.hoveredTape === v &&
            Math.abs(r) > 0.5
              ? 1
              : 0;
          st.lifts[v] = st.reducedMotion ? wantLift : st.lifts[v] + (wantLift - st.lifts[v]) * liftEase;

          const z = PERSPECTIVE * (1 - k) + o * H * 0.1;
          const x = xScreen * k;
          const y = (H * 0.5 * (1 - sc) * 0.42 + o * H * 0.012 - st.lifts[v] * H * 0.05) * k;
          const rotY =
            (u >= 0 ? 1 : -1) * Math.min(1, Math.abs(u) / U) * 26 * (1 - o) -
            90 * o +
            st.tiltY * o;
          const rotX = st.tiltX * o;

          tapeEl.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, ${z.toFixed(2)}px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg)`;
          tapeEl.style.zIndex = String(Math.round(3000 + z));

          const spEl = spineRefs.current[v];
          const cvEl = coverRefs.current[v];
          if (spEl) {
            spEl.style.width = `${ws.toFixed(2)}px`;
            spEl.style.left = `${(-ws / 2).toFixed(2)}px`;
            spEl.style.transform = `translateZ(${(d / 2).toFixed(2)}px)`;
            spEl.style.setProperty('--shade', Math.min(0.6, o * 0.55 + (1 - sc) * 0.32).toFixed(3));
          }
          if (cvEl) {
            cvEl.style.width = `${d.toFixed(2)}px`;
            cvEl.style.left = `${(-d / 2).toFixed(2)}px`;
            cvEl.style.transform = `rotateY(90deg) translateZ(${(ws / 2).toFixed(2)}px)`;
            cvEl.style.setProperty('--shade', ((1 - o) * 0.82).toFixed(3));
          }
        }

        if (playRingRef.current) {
          const ringScale =
            st.detailOpen || st.overlayOpen
              ? 0
              : smoothstep(Math.max(0, 1 - Math.abs(st.T - st.s) * 3));
          playRingRef.current.style.left = `${(vw / 2 - d / 2 - 6).toFixed(1)}px`;
          playRingRef.current.style.top = `${(shelfCentreY + 0.36 * H).toFixed(1)}px`;
          playRingRef.current.style.transform = `translate(-50%, -50%) scale(${ringScale.toFixed(3)})`;
        }

        // Ruler dot glides to active quiz index position
        const targetPos = cnt > 1 ? mod(st.s, cnt) / (cnt - 1) : 0.5;
        if (Math.abs(targetPos - st.dotPos) > 0.45 || st.reducedMotion) {
          st.dotPos = targetPos;
        } else {
          st.dotPos += (targetPos - st.dotPos) * (1 - Math.exp(-14 * dt));
        }
        if (tlDotRef.current) {
          tlDotRef.current.style.left = `${Math.max(0, Math.min(100, st.dotPos * 100)).toFixed(2)}%`;
        }

        // Custom cursor update
        const cursorEl = cursorRef.current;
        if (st.pointerFine && cursorEl) {
          const cEase = st.reducedMotion ? 1 : 1 - Math.exp(-16 * dt);
          st.cx += (st.mx - st.cx) * cEase;
          st.cy += (st.my - st.cy) * cEase;
          cursorEl.style.transform = `translate3d(${(st.cx - 29).toFixed(1)}px, ${(st.cy - 29).toFixed(1)}px, 0)`;

          const overOther =
            !st.detailOpen &&
            !st.overlayOpen &&
            st.hoveredTape >= 0 &&
            Math.abs(getRel(st.hoveredTape, st.s, tot)) > 0.5;

          cursorEl.classList.toggle('open', onCover);
          cursorEl.classList.toggle('btn', !onCover && st.overButton);
          cursorEl.classList.toggle('spine', !onCover && !st.overButton && overOther);
        }
      } else if (st.pointerFine && cursorRef.current) {
        st.cx += (st.mx - st.cx) * (1 - Math.exp(-16 * dt));
        st.cy += (st.my - st.cy) * (1 - Math.exp(-16 * dt));
        cursorRef.current.style.transform = `translate3d(${(st.cx - 29).toFixed(1)}px, ${(st.cy - 29).toFixed(1)}px, 0)`;
        cursorRef.current.classList.toggle('btn', st.overButton);
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', measureGeometry);
      window.removeEventListener('pointermove', onPointerMove);
      rmQuery.removeEventListener('change', onRmChange);
    };
  }, [measureGeometry, quizzes, swapCaptionLine]);

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (overlay) setOverlay(null);
        else if (animRef.current.detailOpen) closeDetail();
        return;
      }
      if (overlay || animRef.current.detailOpen) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepShelf(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepShelf(1);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        openDetail();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closeDetail, openDetail, overlay, stepShelf]);

  // Wheel scrubbing
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      const st = animRef.current;
      if (st.detailOpen || st.overlayOpen || st.count === 0) return;
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (!delta) return;
      e.preventDefault();
      st.T += (delta / (st.ws + st.gap)) * 0.5;
      window.clearTimeout(st.wheelTimer);
      st.wheelTimer = window.setTimeout(() => {
        st.T = Math.round(st.T);
      }, 160);
    };
    window.addEventListener('wheel', onWheel, { passive: false });
    return () => window.removeEventListener('wheel', onWheel);
  }, []);

  // Drag handlers
  const handleShelfPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    const st = animRef.current;
    if (st.detailOpen || st.overlayOpen) return;
    st.dragging = true;
    st.dragMoved = false;
    st.dragStartX = e.clientX;
    st.dragT0 = st.T;
  };

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const st = animRef.current;
      if (!st.dragging) return;
      const dx = e.clientX - st.dragStartX;
      if (Math.abs(dx) > 5) st.dragMoved = true;
      if (st.dragMoved) st.T = st.dragT0 - dx / (st.ws + st.gap);
    };
    const onUp = () => {
      const st = animRef.current;
      if (!st.dragging) return;
      st.dragging = false;
      st.T = Math.round(st.T);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, []);

  const handleTapeClick = (v: number) => {
    const st = animRef.current;
    if (st.dragMoved || st.detailOpen || st.overlayOpen) {
      st.dragMoved = false;
      return;
    }
    const r = getRel(v, st.s, st.totalTapes);
    if (Math.abs(r) < 0.5) {
      openDetail();
    } else {
      st.T = Math.round(st.T + r);
    }
  };

  const handleTimelineClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    const el = tlRef.current;
    if (!el || animRef.current.detailOpen || count === 0) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const idx = Math.round(ratio * (count - 1));
    jumpToQuizIndex(idx);
  };

  const activeQuiz = quizzes[activeIdx] ?? null;

  return (
    <>
      <div
        ref={probeRef}
        aria-hidden="true"
        style={{
          position: 'fixed',
          visibility: 'hidden',
          pointerEvents: 'none',
          width: 0,
          height: 'var(--H)',
        }}
      />

      {/* Giant halftone background characters */}
      <div className="lv-kanji lv-kanji-left" aria-hidden="true">
        学問
      </div>
      <div className="lv-kanji lv-kanji-right" aria-hidden="true">
        の記録
      </div>

      {/* Top Bar */}
      <header className="lv-topbar">
        <button
          type="button"
          className="lv-brand"
          onClick={() => {
            setOverlay(null);
            if (animRef.current.detailOpen) closeDetail();
            jumpToQuizIndex(initialIdx);
          }}
        >
          <span className="lv-lbl">QUIZ MASTER</span>
          <span className="lv-brand-line" aria-hidden="true" />
          <span className="lv-lbl">AMC ENGINEERING</span>
        </button>

        <div className="lv-nav-right">
          <button
            type="button"
            className="lv-nav-link lv-lbl"
            onClick={() => setOverlay('subjects')}
          >
            SUBJECTS
          </button>
          <button
            type="button"
            className="lv-nav-link lv-lbl"
            onClick={onOpenLeaderboard}
          >
            LEADERBOARD
          </button>
          {currentUser ? (
            <button
              type="button"
              className="lv-nav-link lv-lbl"
              onClick={onOpenDashboard}
            >
              {currentUser.role === 'teacher' ? 'FACULTY DESK' : 'DASHBOARD'}
            </button>
          ) : (
            <button
              type="button"
              className="lv-nav-link lv-lbl"
              onClick={() => onOpenAuth('teacher')}
            >
              TEACHER
            </button>
          )}
          <button
            type="button"
            className="lv-burger"
            aria-label="Open menu"
            onClick={() => setOverlay('menu')}
          >
            <span />
            <span />
          </button>
        </div>
      </header>

      {/* Soft floor shadow */}
      <div className="lv-floor-shadow" aria-hidden="true" />

      {/* Curved 3D Quiz Shelf */}
      <section
        className="lv-shelf"
        aria-label="AMC Engineering College quiz archive shelf"
        onPointerDown={handleShelfPointerDown}
      >
        <div className="lv-stage">
          {tapes.map(({ v, quiz }) => (
            <div
              key={v}
              ref={(el) => {
                tapeRefs.current[v] = el;
              }}
              className="lv-tape"
              role="button"
              tabIndex={-1}
              aria-label={`${quiz.subjectName}: ${quiz.title}`}
              onPointerEnter={() => {
                animRef.current.hoveredTape = v;
              }}
              onPointerLeave={() => {
                if (animRef.current.hoveredTape === v) animRef.current.hoveredTape = -1;
              }}
              onClick={() => handleTapeClick(v)}
            >
              <div
                ref={(el) => {
                  spineRefs.current[v] = el;
                }}
                className="lv-face lv-face-sp"
              >
                <SpineSleeve quiz={quiz} />
              </div>
              <div
                ref={(el) => {
                  coverRefs.current[v] = el;
                }}
                className="lv-face lv-face-cv"
              >
                <CoverSleeve quiz={quiz} />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Cobalt Play ring on active cover */}
      <div ref={playRingRef} className="lv-play-ring" aria-hidden="true">
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
          <path d="M3 1.5L10.5 6L3 10.5V1.5Z" fill="#1F3FB0" />
        </svg>
      </div>

      {/* Arrows */}
      <button
        type="button"
        className="lv-arrow lv-arrow-prev"
        aria-label="Previous quiz"
        onClick={() => stepShelf(-1)}
      >
        <svg width="24" height="12" viewBox="0 0 24 12" fill="none">
          <path d="M6 1L1 6l5 5M1 6h23" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      </button>
      <button
        type="button"
        className="lv-arrow lv-arrow-next"
        aria-label="Next quiz"
        onClick={() => stepShelf(1)}
      >
        <svg width="24" height="12" viewBox="0 0 24 12" fill="none">
          <path d="M18 1l5 5-5 5M23 6H0" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      </button>

      {/* Caption under active cover */}
      <div className="lv-caption" aria-live="polite">
        <div ref={capTitleMaskRef} className="lv-mask lv-cap-title" />
        <div ref={capSubMaskRef} className="lv-mask lv-cap-sub" />
        <div className="lv-cap-rule" aria-hidden="true" />
        <div ref={capMetaMaskRef} className="lv-mask lv-cap-year" />
      </div>

      {/* Bottom Subject Ruler */}
      <div ref={tlRef} className="lv-timeline">
        <div className="lv-tl-line" aria-hidden="true" />
        {quizzes.map((q, idx) => {
          const pct = count > 1 ? (idx / (count - 1)) * 100 : 50;
          return (
            <div key={q.id}>
              <div className="lv-tl-tick major" style={{ left: `${pct}%` }} aria-hidden="true" />
              <span
                className={`lv-tl-label ${
                  idx === 0 ? 'first' : idx === count - 1 ? 'last' : ''
                } ${idx % 2 === 1 ? 'alt-hide' : ''}`}
                style={{ left: `${pct}%` }}
              >
                {q.subjectName.toUpperCase()}
              </span>
            </div>
          );
        })}
        {/* Subtle intermediate ticks */}
        {count > 1 &&
          Array.from({ length: (count - 1) * 4 }).map((_, i) => {
            if ((i + 1) % 4 === 0) return null;
            const pct = ((i + 1) / ((count - 1) * 4)) * 100;
            return (
              <div
                key={`minor-${i}`}
                className="lv-tl-tick minor"
                style={{ left: `${pct}%` }}
                aria-hidden="true"
              />
            );
          })}
        <div ref={tlDotRef} className="lv-tl-dot" aria-hidden="true" />
        <button
          type="button"
          className="lv-tl-hit"
          aria-label="Select quiz on subject ruler"
          onClick={handleTimelineClick}
        />
      </div>

      {/* Footer */}
      <footer className="lv-footer">
        <span className="lv-lbl">
          © AMC ENGINEERING COLLEGE ·{' '}
          {overview ? `${overview.counts.quizzes} QUIZZES · ${overview.counts.questions} MCQS` : 'QUIZ ARCHIVE'}
        </span>
        <span className="lv-lbl" style={{ display: 'inline-flex', gap: 10 }}>
          <button
            type="button"
            onClick={() => (currentUser ? onOpenDashboard() : onOpenAuth('student'))}
          >
            STUDENT
          </button>
          <span>/</span>
          <button
            type="button"
            onClick={() => (currentUser?.role === 'teacher' ? onOpenDashboard() : onOpenAuth('teacher'))}
          >
            TEACHER
          </button>
        </span>
      </footer>

      {/* Detail Sheet (expands out of active cover with SVG ink-blot poster reveal) */}
      <div
        ref={detailRef}
        className="lv-detail"
        role="dialog"
        aria-modal="true"
        aria-label={detailQuiz?.title || 'Quiz details'}
      >
        <button
          type="button"
          className="lv-detail-close lv-lbl lv-box"
          onClick={closeDetail}
        >
          CLOSE / 閉じる
        </button>

        <div className="lv-detail-brand">
          <span className="lv-lbl">QUIZ MASTER</span>
          <span className="lv-brand-line" aria-hidden="true" />
          <span className="lv-lbl">AMC ENGINEERING</span>
        </div>

        {detailQuiz && (
          <div className="lv-detail-grid">
            <div className="lv-detail-left">
              <span className="lv-dmask">
                <span
                  ref={(el) => {
                    detailTextRefs.current[0] = el;
                  }}
                  className="lv-lbl lv-detail-sub"
                >
                  {detailQuiz.subjectCode} / {detailQuiz.subjectName.toUpperCase()}
                </span>
              </span>

              <span className="lv-dmask">
                <h2
                  ref={(el) => {
                    detailTextRefs.current[1] = el;
                  }}
                  className="lv-detail-title"
                >
                  {detailQuiz.title}
                </h2>
              </span>

              <span className="lv-dmask">
                <span
                  ref={(el) => {
                    detailTextRefs.current[2] = el;
                  }}
                  className="lv-detail-meta"
                >
                  {detailQuiz.difficulty.toUpperCase()} / {detailQuiz.durationMinutes} MIN /{' '}
                  {detailQuiz.questionCount} MCQS / {detailQuiz.totalMarks} MARKS
                </span>
              </span>

              <span className="lv-dmask">
                <p
                  ref={(el) => {
                    detailTextRefs.current[3] = el;
                  }}
                  className="lv-detail-synopsis"
                >
                  {detailQuiz.description}
                </p>
              </span>

              <span className="lv-dmask">
                <p
                  ref={(el) => {
                    detailTextRefs.current[4] = el;
                  }}
                  className="lv-detail-credit"
                >
                  Pass threshold: {detailQuiz.passPercentage}%. Automatic submission when the
                  countdown timer expires.
                </p>
              </span>

              <span className="lv-dmask">
                <div
                  ref={(el) => {
                    detailTextRefs.current[5] = el;
                  }}
                  style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}
                >
                  <button
                    type="button"
                    className="lv-watch-btn lv-watch-btn-primary lv-lbl"
                    onClick={() => onStartQuiz(detailQuiz.id)}
                  >
                    START QUIZ / 開始
                  </button>
                  <button
                    type="button"
                    className="lv-watch-btn lv-lbl"
                    onClick={() => (currentUser ? onOpenDashboard() : onOpenAuth('student'))}
                  >
                    {currentUser ? 'OPEN DASHBOARD' : 'STUDENT LOGIN'}
                  </button>
                </div>
              </span>
            </div>

            <div className="lv-detail-right">
              <svg
                className="lv-poster-svg"
                viewBox="0 0 474 900"
                xmlns="http://www.w3.org/2000/svg"
                aria-label={`${detailQuiz.subjectName} quiz poster`}
              >
                <defs>
                  <clipPath id="qm-poster-clip">
                    <rect x="0" y="0" width="474" height="900" rx="4" />
                  </clipPath>
                  <filter id="qm-ink-filter" x="-30%" y="-30%" width="160%" height="160%">
                    <feTurbulence
                      type="fractalNoise"
                      baseFrequency="0.011"
                      numOctaves="3"
                      seed="7"
                      result="noise"
                    />
                    <feDisplacementMap
                      in="SourceGraphic"
                      in2="noise"
                      scale="120"
                      xChannelSelector="R"
                      yChannelSelector="G"
                    />
                  </filter>
                  <mask id="qm-ink-mask">
                    <rect x="0" y="0" width="474" height="900" fill="black" />
                    <g filter="url(#qm-ink-filter)">
                      {INK_CIRCLES.map(([cx, cy], i) => (
                        <circle
                          key={i}
                          ref={(el) => {
                            circleRefs.current[i] = el;
                          }}
                          cx={cx}
                          cy={cy}
                          r="0"
                          fill="white"
                        />
                      ))}
                    </g>
                  </mask>
                </defs>
                <g clipPath="url(#qm-poster-clip)" mask="url(#qm-ink-mask)">
                  <PosterArtworkGroup quiz={detailQuiz} />
                </g>
              </svg>
            </div>
          </div>
        )}
      </div>

      {/* Subjects Directory & Menu Overlays */}
      {overlay && (
        <div className="lv-overlay" role="dialog" aria-modal="true">
          <button
            type="button"
            className="lv-lbl lv-box"
            style={{ position: 'fixed', left: 36, top: 28, color: 'var(--ink)' }}
            onClick={() => setOverlay(null)}
          >
            CLOSE / 閉じる
          </button>

          {overlay === 'subjects' && (
            <div style={{ maxWidth: 960, margin: '0 auto' }}>
              <p className="lv-lbl" style={{ color: 'var(--cobalt)' }}>
                AMC ENGINEERING COLLEGE · LIVE CATALOGUE
              </p>
              <h2
                style={{
                  fontFamily: 'var(--sans)',
                  fontWeight: 600,
                  fontSize: 'clamp(34px, 4.4vw, 56px)',
                  letterSpacing: '-0.025em',
                  color: 'var(--cobalt)',
                  margin: '12px 0 32px',
                }}
              >
                Subjects &amp; Quizzes ({quizzes.length})
              </h2>
              <div style={{ borderTop: '1px solid rgba(20,20,20,0.2)' }}>
                {quizzes.map((quiz, idx) => (
                  <button
                    key={quiz.id}
                    type="button"
                    onClick={() => {
                      setOverlay(null);
                      onStartQuiz(quiz.id);
                    }}
                    style={{
                      width: '100%',
                      display: 'grid',
                      gridTemplateColumns: '90px 1fr auto',
                      gap: 16,
                      alignItems: 'baseline',
                      textAlign: 'left',
                      padding: '18px 0',
                      border: 0,
                      borderBottom: '1px solid rgba(20,20,20,0.14)',
                      background: 'transparent',
                      color: idx === activeIdx ? 'var(--cobalt)' : 'var(--ink)',
                    }}
                  >
                    <span className="lv-lbl" style={{ color: 'var(--cobalt)' }}>
                      {quiz.subjectCode}
                    </span>
                    <div>
                      <span
                        style={{
                          fontFamily: 'var(--sans)',
                          fontWeight: 600,
                          fontSize: 20,
                          letterSpacing: '-0.01em',
                        }}
                      >
                        {quiz.title}
                      </span>
                      <span
                        className="lv-lbl"
                        style={{ marginLeft: 14, color: 'var(--muted)', fontSize: 9.5 }}
                      >
                        {quiz.subjectName} · {quiz.difficulty}
                      </span>
                    </div>
                    <span className="lv-lbl" style={{ color: 'var(--muted)' }}>
                      {quiz.durationMinutes}M · {quiz.questionCount} MCQS
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {overlay === 'menu' && (
            <div style={{ maxWidth: 560, margin: '8vh auto 0', display: 'grid', gap: 22 }}>
              <p className="lv-lbl" style={{ color: 'var(--cobalt)' }}>
                QUIZ MASTER NAVIGATION
              </p>
              {[
                {
                  label: activeQuiz ? `START: ${activeQuiz.subjectName.toUpperCase()}` : 'START QUIZ',
                  action: () => {
                    setOverlay(null);
                    if (activeQuiz) onStartQuiz(activeQuiz.id);
                    else onOpenAuth('student');
                  },
                },
                {
                  label: 'STUDENT PORTAL',
                  action: () => {
                    setOverlay(null);
                    if (currentUser?.role === 'student') onOpenDashboard();
                    else onOpenAuth('student');
                  },
                },
                {
                  label: 'TEACHER / ADMIN CONSOLE',
                  action: () => {
                    setOverlay(null);
                    if (currentUser?.role === 'teacher') onOpenDashboard();
                    else onOpenAuth('teacher');
                  },
                },
                {
                  label: 'LEADERBOARD',
                  action: () => {
                    setOverlay(null);
                    onOpenLeaderboard();
                  },
                },
                {
                  label: 'ALL SUBJECTS & QUIZZES',
                  action: () => setOverlay('subjects'),
                },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={item.action}
                  style={{
                    textAlign: 'left',
                    border: 0,
                    background: 'transparent',
                    fontFamily: 'var(--sans)',
                    fontWeight: 600,
                    fontSize: 'clamp(24px, 3.6vw, 40px)',
                    letterSpacing: '-0.02em',
                    color: 'var(--cobalt)',
                    padding: '4px 0',
                  }}
                >
                  {item.label}
                </button>
              ))}
              {overview && (
                <p
                  style={{
                    fontFamily: 'var(--serif)',
                    fontStyle: 'italic',
                    fontSize: 15,
                    color: 'var(--muted)',
                    marginTop: 18,
                  }}
                >
                  {overview.counts.subjects} subjects · {overview.counts.quizzes} quizzes ·{' '}
                  {overview.counts.questions} verified MCQs · {overview.counts.attempts} graded
                  attempts stored in SQL.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Paper Grain Overlay */}
      <div className="lv-grain" aria-hidden="true" />

      {/* Custom Pointer Cursor */}
      <div ref={cursorRef} className="lv-cursor" aria-hidden="true">
        <div className="lv-cursor-ring" />
        <div className="lv-cursor-dot" />
        <div className="lv-cursor-label">
          <span>OPEN</span>
          <span>開く</span>
        </div>
      </div>
    </>
  );
}
