import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState
} from 'react';

export const DEFAULT_ITEMS = [
  {
    label: 'Home',
    accent: '#00d084',
    icon: (
      <>
        <path d="M3.5 10.6 12 3.9l8.5 6.7" />
        <path d="M5.7 9.2v9.1a1.6 1.6 0 0 0 1.6 1.6h9.4a1.6 1.6 0 0 0 1.6-1.6V9.2" />
        <path d="M9.9 19.9v-4.8a1.2 1.2 0 0 1 1.2-1.2h1.8a1.2 1.2 0 0 1 1.2 1.2v4.8" />
      </>
    )
  },
  {
    label: 'Holdings',
    accent: '#2dd4bf',
    icon: (
      <>
        <path d="M3 3v18h18" />
        <path d="m7 14 4-4 3 3 5-6" />
      </>
    )
  },
  {
    label: 'Watchlist',
    accent: '#38bdf8',
    icon: (
      <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
    )
  },
  {
    label: 'Orders',
    accent: '#a78bfa',
    icon: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="M3 10h18" />
      </>
    )
  },
  {
    label: 'Profile',
    accent: '#fbbf24',
    icon: (
      <>
        <circle cx="12" cy="8.5" r="3.7" />
        <path d="M4.9 20.1a7.35 7.35 0 0 1 14.2 0" />
      </>
    )
  }
];

const PALETTE = {
  dark: {
    plateHi: '#1b1529',
    plateLo: '#0c0814',
    rim: '#ffffff',
    rimHi: 0.6,
    rimLo: 0.06,
    iconOff: '#a79eb8',
    iconOn: '#1a1420',
    shadow: 'rgba(0,0,0,.5)',
    cast: 'rgba(0,0,0,.74)'
  },
  light: {
    plateHi: '#ffffff',
    plateLo: '#f4f6f5',
    rim: '#ffffff',
    rimHi: 1,
    rimLo: 0.4,
    iconOff: '#64748b',
    iconOn: '#ffffff',
    shadow: 'rgba(15,23,42,.12)',
    cast: 'rgba(0,153,115,.26)'
  }
};

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (t) => t * t * (3 - 2 * t);
const reach = (s, rb, by) =>
  Math.sqrt(Math.max((s + rb) ** 2 - (s - by) ** 2, 1));

const hexRgb = (s) => {
  const h = s.trim().replace('#', '');
  const n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mixRgb = (a, b, t) =>
  `${Math.round(a[0] + (b[0] - a[0]) * t)} ${Math.round(
    a[1] + (b[1] - a[1]) * t
  )} ${Math.round(a[2] + (b[2] - a[2]) * t)}`;

function socketPath(g, bx, rb, sL, sR) {
  const { W, H, R } = g;
  const by = 0;
  const wing = (s, side) => {
    const L = s + rb;
    const sx = bx + side * reach(s, rb, by);
    return { sx, tx: sx + ((bx - sx) / L) * s, ty: s + ((by - s) / L) * s };
  };
  const A = wing(sL, -1);
  const B = wing(sR, 1);
  const a0 = Math.atan2(A.ty - by, A.tx - bx);
  const a1 = Math.atan2(B.ty - by, B.tx - bx);
  let sweep = ((a0 - a1) * 180) / Math.PI;
  while (sweep < 0) sweep += 360;
  const large = sweep > 180 ? 1 : 0;
  const n = (v) => v.toFixed(2);
  return (
    `M0 ${n(R)}A${n(R)} ${n(R)} 0 0 1 ${n(R)} 0` +
    `L${n(clamp(A.sx, R, W - R))} 0` +
    `A${n(sL)} ${n(sL)} 0 0 1 ${n(A.tx)} ${n(A.ty)}` +
    `A${n(rb)} ${n(rb)} 0 ${large} 0 ${n(B.tx)} ${n(B.ty)}` +
    `A${n(sR)} ${n(sR)} 0 0 1 ${n(clamp(B.sx, R, W - R))} 0` +
    `L${n(W - R)} 0A${n(R)} ${n(R)} 0 0 1 ${n(W)} ${n(R)}` +
    `L${n(W)} ${n(H - R)}A${n(R)} ${n(R)} 0 0 1 ${n(W - R)} ${n(H)}` +
    `L${n(R)} ${n(H)}A${n(R)} ${n(R)} 0 0 1 0 ${n(H - R)}Z`
  );
}

export default function MeniscusTabBar({
  items = DEFAULT_ITEMS,
  value,
  defaultValue = 0,
  onChange,
  theme = 'light',
  stiffness = 260,
  liquid = 1,
  height = 72,
  ariaLabel = 'Sections',
  className = ''
}) {
  const pal = PALETTE[theme];
  const uid = useId().replace(/:/g, '');
  const [inner, setInner] = useState(defaultValue);
  const current = clamp(value ?? inner, 0, items.length - 1);
  const [ready, setReady] = useState(false);

  const dockRef = useRef(null);
  const pathRef = useRef(null);
  const svgRef = useRef(null);
  const beadRef = useRef(null);
  const tabRefs = useRef([]);

  const geo = useRef({
    W: 0,
    H: 0,
    R: 17,
    D: 56,
    RB: 34,
    S: 12,
    slots: [],
    span: 80
  });
  const sim = useRef({
    x: 0,
    v: 0,
    target: 0,
    dragging: false,
    raf: 0,
    last: 0
  });
  const drag = useRef({ pid: -1, startX: 0, suppress: false });
  const accents = useRef([]);
  accents.current = items.map((it) => hexRgb(it.accent));
  const opts = useRef({ stiffness, liquid });
  opts.current = { stiffness, liquid };

  const reduced = () =>
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const paint = useCallback(() => {
    const g = geo.current;
    const s = sim.current;
    const path = pathRef.current;
    const bead = beadRef.current;
    const dock = dockRef.current;
    if (!path || !bead || !dock || !g.slots.length) return;

    const q =
      clamp(s.v / 1100, -1, 1) *
      (s.dragging ? 0.5 : 1) *
      opts.current.liquid;
    const mag = Math.abs(q);
    const sL = clamp(
      g.S * (1 + 0.06 * mag + 0.4 * q),
      g.S * 0.55,
      g.S * 2.1
    );
    const sR = clamp(
      g.S * (1 + 0.06 * mag - 0.4 * q),
      g.S * 0.55,
      g.S * 2.1
    );
    path.setAttribute('d', socketPath(g, s.x, g.RB, sL, sR));

    const sx = 1 + 0.06 * Math.min(mag, 1);
    bead.style.transform = `translate3d(${s.x.toFixed(
      2
    )}px,0,0) scale(${sx.toFixed(3)},${(1 / sx).toFixed(3)})`;

    let near = 0;
    let nd = Infinity;
    g.slots.forEach((slot, i) => {
      const dx = Math.abs(s.x - slot);
      if (dx < nd) {
        nd = dx;
        near = i;
      }
      tabRefs.current[i]?.style.setProperty(
        '--mn-t',
        smooth(clamp(1 - dx / (g.span * 0.55), 0, 1)).toFixed(3)
      );
    });
    const side = s.x >= g.slots[near] ? 1 : -1;
    const other = clamp(near + side, 0, g.slots.length - 1);
    const t =
      other === near
        ? 0
        : clamp(Math.abs(s.x - g.slots[near]) / g.span, 0, 1);
    const ac = accents.current;
    if (ac[near] && ac[other]) {
      dock.style.setProperty('--mn-glow', mixRgb(ac[near], ac[other], t));
    }
  }, []);

  const loop = useCallback(
    (now) => {
      const s = sim.current;
      s.raf = 0;
      const dt = Math.min((now - s.last) / 1000, 1 / 30);
      s.last = now;
      const K = s.dragging ? 900 : opts.current.stiffness;
      const C = 2 * Math.sqrt(K);
      let step = dt;
      while (step > 0) {
        const h = Math.min(step, 1 / 240);
        s.v += (-K * (s.x - s.target) - C * s.v) * h;
        s.x += s.v * h;
        step -= h;
      }
      if (
        Math.abs(s.x - s.target) > 0.05 ||
        Math.abs(s.v) > 0.6 ||
        s.dragging
      ) {
        paint();
        s.raf = requestAnimationFrame(loop);
      } else {
        s.x = s.target;
        s.v = 0;
        paint();
      }
    },
    [paint]
  );

  const run = useCallback(() => {
    const s = sim.current;
    if (s.raf) return;
    s.last = performance.now();
    s.raf = requestAnimationFrame(loop);
  }, [loop]);

  const jumpTo = useCallback(
    (to, animate) => {
      const s = sim.current;
      s.target = to;
      if (!animate || (reduced() && !s.dragging)) {
        s.x = to;
        s.v = 0;
        paint();
        return;
      }
      run();
    },
    [paint, run]
  );

  const measure = useCallback(() => {
    const dock = dockRef.current;
    if (!dock) return false;
    const r = dock.getBoundingClientRect();
    const W = Math.round(r.width);
    const H = Math.round(r.height);
    if (W < 40 || H < 30) return false;
    const g = geo.current;
    g.slots = tabRefs.current.slice(0, items.length).map((t) => {
      if (!t) return 0;
      const b = t.getBoundingClientRect();
      return b.left - r.left + b.width / 2;
    });
    g.span = g.slots.length > 1 ? g.slots[1] - g.slots[0] : W;
    g.W = W;
    g.H = H;
    g.R = clamp(H * 0.2, 13, 20);
    let D = Math.min(H * 0.68, g.span * 0.78);
    const room = g.slots[0] - g.R - 6;
    for (let i = 0; i < 3; i++) {
      const hw = reach(D * 0.22, D / 2 + 6, 0);
      if (hw <= room || room <= 0) break;
      D *= room / hw;
    }
    g.D = Math.max(Math.round(D), 30);
    g.S = g.D * 0.22;
    g.RB = g.D / 2 + 6;
    svgRef.current?.setAttribute('viewBox', `0 0 ${W} ${H}`);
    dock.style.setProperty('--mn-bead', `${g.D}px`);
    dock.style.setProperty('--mn-rise', `${(H / 2).toFixed(1)}px`);
    dock.style.setProperty('--mn-r', `${g.R.toFixed(1)}px`);
    return true;
  }, [items.length]);

  const currentRef = useRef(current);
  currentRef.current = current;

  useLayoutEffect(() => {
    const dock = dockRef.current;
    if (!dock) return;
    const layout = () => {
      if (!measure()) return;
      const s = sim.current;
      if (s.raf) cancelAnimationFrame(s.raf);
      s.raf = 0;
      s.x = s.target = geo.current.slots[currentRef.current] ?? 0;
      s.v = 0;
      paint();
      setReady(true);
    };
    layout();
    const ro = new ResizeObserver(layout);
    ro.observe(dock);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(sim.current.raf);
      sim.current.raf = 0;
    };
  }, [measure, paint, items.length]);

  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const slot = geo.current.slots[current];
    if (slot !== undefined) jumpTo(slot, true);
  }, [current, jumpTo]);

  const select = (i, focus = false) => {
    const n = (i + items.length) % items.length;
    if (value === undefined) setInner(n);
    onChange?.(n);
    if (n === current && geo.current.slots[n] !== undefined) {
      jumpTo(geo.current.slots[n], true);
    }
    if (focus) tabRefs.current[n]?.focus();
  };

  const onKeyDown = (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[
      e.key
    ];
    let next = null;
    if (step) next = current + step;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = items.length - 1;
    if (next === null) return;
    e.preventDefault();
    select(next, true);
  };

  const onPointerDown = (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    drag.current = { pid: e.pointerId, startX: e.clientX, suppress: false };
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    const s = sim.current;
    const dock = dockRef.current;
    if (e.pointerId !== d.pid || !dock) return;
    if (!s.dragging && Math.abs(e.clientX - d.startX) < 7) return;
    if (!s.dragging) {
      s.dragging = true;
      d.suppress = true;
      dock.dataset.dragging = '';
      dock.setPointerCapture(d.pid);
    }
    e.preventDefault();
    const g = geo.current;
    s.target = clamp(
      e.clientX - dock.getBoundingClientRect().left,
      g.slots[0],
      g.slots[g.slots.length - 1]
    );
    run();
  };
  const release = (e) => {
    const d = drag.current;
    const s = sim.current;
    if (e.pointerId !== d.pid) return;
    d.pid = -1;
    if (!s.dragging) return;
    s.dragging = false;
    delete dockRef.current?.dataset.dragging;
    let near = 0;
    let nd = Infinity;
    geo.current.slots.forEach((slot, i) => {
      const dist = Math.abs(s.target - slot);
      if (dist < nd) {
        nd = dist;
        near = i;
      }
    });
    select(near);
    setTimeout(() => {
      drag.current.suppress = false;
    }, 0);
  };

  return (
    <div
      ref={dockRef}
      className={`mn-dock relative w-full max-w-[460px] mx-auto select-none ${className}`}
      style={{
        height,
        touchAction: 'pan-y',
        WebkitTapHighlightColor: 'transparent'
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <style>{`
        .mn-dock { --mn-glow: 0 208 132; --mn-bead: 56px; --mn-rise: 36px; --mn-r: 16px; }
        .mn-tab { --mn-t: 0; }
        .mn-icon { transform: translate(-50%,-50%) translateY(calc(var(--mn-t) * var(--mn-rise) * -1)); will-change: transform; }
        .mn-label { opacity: 0; transform: translateY(calc((1 - var(--mn-t)) * 7px)); }
        .mn-tab[aria-selected="true"] .mn-label, .mn-dock[data-dragging] .mn-label { opacity: var(--mn-t); }
        .mn-bead { background: linear-gradient(168deg, color-mix(in srgb, rgb(var(--mn-glow)) 76%, #fff), rgb(var(--mn-glow)) 62%);
          box-shadow: 0 0 0 1px rgb(var(--mn-glow) / .5), 0 0 26px 2px rgb(var(--mn-glow) / .32), 0 10px 18px -7px rgba(0,0,0,.55),
          inset 0 0 0 1px rgba(255,255,255,.42), inset 0 -3px 6px -3px rgba(26,16,34,.18); }
      `}</style>

      <span
        aria-hidden
        className="absolute rounded-full"
        style={{
          inset: '46% 7% 6% 7%',
          background: pal.plateLo,
          boxShadow: `0 10px 22px -8px ${pal.cast}, 0 32px 56px -20px ${pal.cast}`
        }}
      />

      <svg
        ref={svgRef}
        aria-hidden
        focusable="false"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full overflow-visible"
      >
        <defs>
          <linearGradient id={`mn-plate-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={pal.plateHi} />
            <stop offset="1" stopColor={pal.plateLo} />
          </linearGradient>
          <linearGradient id={`mn-rim-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={pal.rim} stopOpacity={pal.rimHi} />
            <stop offset="1" stopColor={pal.rim} stopOpacity={pal.rimLo} />
          </linearGradient>
        </defs>
        <path
          ref={pathRef}
          fill={`url(#mn-plate-${uid})`}
          stroke={`url(#mn-rim-${uid})`}
          strokeWidth={1}
        />
      </svg>

      <span
        ref={beadRef}
        aria-hidden
        className="mn-bead pointer-events-none absolute left-0 top-0 rounded-full"
        style={{
          width: 'var(--mn-bead)',
          height: 'var(--mn-bead)',
          margin: 'calc(var(--mn-bead) / -2) 0 0 calc(var(--mn-bead) / -2)',
          opacity: ready ? 1 : 0,
          transition: 'opacity .3s ease',
          willChange: 'transform'
        }}
      />

      <div
        role="tablist"
        aria-label={ariaLabel}
        onKeyDown={onKeyDown}
        className="absolute inset-0 flex"
        style={{ paddingInline: 'clamp(20px, 8%, 48px)' }}
      >
        {items.map((it, i) => (
          <button
            key={it.label}
            ref={(el) => {
              tabRefs.current[i] = el;
            }}
            type="button"
            role="tab"
            aria-selected={i === current}
            tabIndex={i === current ? 0 : -1}
            onClick={() => {
              if (!drag.current.suppress) select(i);
            }}
            className="mn-tab relative block h-full flex-1 cursor-pointer rounded-[14px] border-0 bg-transparent p-0 outline-none focus-visible:ring-2 focus-visible:ring-inset"
            style={{ '--tw-ring-color': it.accent, touchAction: 'manipulation' }}
          >
            <svg
              aria-hidden
              viewBox="0 0 24 24"
              className="mn-icon absolute left-1/2 top-1/2 h-6 w-6"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{
                color: `color-mix(in srgb, ${pal.iconOff} calc((1 - var(--mn-t)) * 100%), ${pal.iconOn})`
              }}
            >
              {it.icon}
            </svg>
            <span
              className="mn-label pointer-events-none absolute inset-x-0 bottom-[14%] whitespace-nowrap text-[11px] font-semibold tracking-[.06em]"
              style={{ color: theme === 'dark' ? it.accent : '#171717' }}
            >
              {it.label}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

