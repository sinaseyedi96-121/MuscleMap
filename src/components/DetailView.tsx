/**
 * Image 2: the full-screen detail view of an exercise's detailRegion SVG.
 * A native modal <dialog> (focus stays inside, Escape closes, focus returns to the opener).
 * Every muscle is labeled "Common name (Anatomical name)" at its data-anchor; a "Show deep layer"
 * switch fades the surface and shows the deep layer; tapping a muscle opens a small card.
 * Panels (data-panel) are split into separate figures so each one can use the full width on a phone.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { en } from '../i18n/en';
import { ROLES, type Role } from '../schema/constants';
import type { Exercise } from '../schema/exercise';
import type { Muscle } from '../schema/muscle';
import { anatomy, detailFile } from '../data/anatomy';
import { roleMap } from '../data/exercises';
import { usageOf } from '../data/indexes';
import { getMuscle } from '../data/muscles';
import { LABEL_GAP, layoutLabels, leaderEnd, type LabelPlacement, type Side } from '../lib/labelLayout';
import { fullName, muscleName } from '../lib/names';
import { exerciseHref, muscleHref, navigate } from '../lib/router';
import { measureSvg, prepareSvg, svgAnchors, svgPanels, svgViewBox, type Box, type MuscleInfo } from '../lib/svg';
import { AnatomyFigure } from './AnatomyFigure';
import { More, MuscleNameView, RoleSwatch, Switch } from './ui';

interface Props {
  exercise: Exercise;
  open: boolean;
  /** Muscle to select when the view opens (tapped in Image 1). */
  initialMuscle: string | null;
  onClose: () => void;
}

export function DetailDialog({ exercise, open, initialMuscle, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const openRef = useRef(open);
  const returnTo = useRef<HTMLElement | SVGElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    openRef.current = open;
    if (open && !d.open) {
      const active = document.activeElement;
      returnTo.current = active instanceof HTMLElement || active instanceof SVGElement ? active : null;
      d.showModal();
      document.documentElement.classList.add('modal-open');
    } else if (!open && d.open) {
      d.close();
    }
  }, [open]);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const onNativeClose = () => {
      document.documentElement.classList.remove('modal-open');
      const el = returnTo.current;
      returnTo.current = null;
      if (el?.isConnected) el.focus();
      // Closed by the browser (Escape): bring the URL in line.
      if (openRef.current) {
        openRef.current = false;
        onCloseRef.current();
      }
    };
    d.addEventListener('close', onNativeClose);
    return () => {
      d.removeEventListener('close', onNativeClose);
      document.documentElement.classList.remove('modal-open');
    };
  }, []);

  /** Keep Tab inside the dialog (wraps around at both ends). */
  const onKeyDown = (e: KeyboardEvent<HTMLDialogElement>) => {
    if (e.key !== 'Tab') return;
    const d = ref.current;
    if (!d) return;
    const items = Array.from(
      d.querySelectorAll<HTMLElement | SVGElement>('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])'),
    ).filter((el) => el.getClientRects().length > 0);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === d)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const regionName = en.detailRegions[exercise.detailRegion];
  return (
    <dialog ref={ref} className="detail" aria-label={en.detail.dialogLabel(regionName, exercise.name)} onKeyDown={onKeyDown}>
      {open && <DetailBody exercise={exercise} initialMuscle={initialMuscle} onClose={onClose} />}
    </dialog>
  );
}

// ------------------------------------------------------------------------------------ body

interface PanelGeo {
  name?: string;
  viewBox: Box;
}

function padBox(b: Box, f: number): Box {
  const p = Math.max(b.w, b.h) * f;
  return { x: b.x - p, y: b.y - p, w: b.w + 2 * p, h: b.h + 2 * p };
}

function DetailBody({ exercise, initialMuscle, onClose }: { exercise: Exercise; initialMuscle: string | null; onClose: () => void }) {
  const region = exercise.detailRegion;
  const [raw] = anatomy.use([detailFile(region)]);
  const roles = useMemo(() => roleMap(exercise), [exercise]);
  const [deep, setDeep] = useState(() => getMuscle(initialMuscle ?? '')?.layer === 'deep');
  const [heads, setHeads] = useState(false);
  const [selected, setSelected] = useState<string | null>(initialMuscle && getMuscle(initialMuscle) ? initialMuscle : null);
  // Keep the selected muscle in the address, so Back from a muscle page reopens it.
  useEffect(() => {
    const path = `/exercise/${exercise.id}`;
    if (!window.location.hash.startsWith(`#${path}?zoom=`)) return;
    navigate(`${path}?zoom=${selected ? encodeURIComponent(selected) : '1'}`, { replace: true });
  }, [selected, exercise.id]);

  const anchors = useMemo(() => (raw ? svgAnchors(raw) : { muscles: [], parts: [] }), [raw]);
  const panelNames = useMemo(() => (raw ? svgPanels(raw) : []), [raw]);
  const [geo, setGeo] = useState<PanelGeo[] | null>(null);
  useLayoutEffect(() => {
    if (!raw) return;
    const vb = svgViewBox(raw);
    if (!panelNames.length) {
      setGeo(vb ? [{ viewBox: vb }] : []);
      return;
    }
    const measured = measureSvg(raw).panels.map((p) => ({ name: p.name, viewBox: padBox(p.box, 0.04) }));
    setGeo(measured.length ? measured : vb ? [{ viewBox: vb }] : []);
  }, [raw, panelNames]);

  const label = useCallback(
    (m: MuscleInfo) => {
      const mu = getMuscle(m.id)!;
      const role = m.role ? en.roles[m.role] : en.detail.notUsed;
      return `${en.a11y.muscleWithRole(fullName(mu), role)}${m.deep ? `, ${en.a11y.deepSuffix}` : ''}`;
    },
    [],
  );

  const panels = useMemo(
    () =>
      raw && geo
        ? geo.map((g) => ({
            ...g,
            html: prepareSvg(raw, {
              roles,
              deep: 'all',
              panel: g.name,
              viewBox: g.viewBox,
              interactive: () => true,
              label,
              title: g.name ? `${en.panels[g.name] ?? g.name}: ${en.detail.dialogLabel(en.detailRegions[region], exercise.name)}` : undefined,
              className: `fig-detail pat-m ${deep ? 'show-deep' : 'hide-deep'}`,
            }),
            labels: [
              ...anchors.muscles
                .filter((a) => (g.name ? a.panel === g.name : true) && a.deep === deep)
                .map((a): PanelLabel => {
                  const n = muscleName(getMuscle(a.id)!);
                  return { key: `m:${a.id}:${a.x},${a.y}`, muscleId: a.id, x: a.x, y: a.y, kind: 'muscle', common: n.common, anatomical: n.anatomical, role: roles[a.id], deep: a.deep };
                }),
              ...(heads && !deep
                ? anchors.parts
                    .filter((p) => (g.name ? p.panel === g.name : true))
                    .map((p): PanelLabel => ({ key: `p:${p.muscleId}:${p.part}`, muscleId: p.muscleId, x: p.x, y: p.y, kind: 'part', common: en.muscleParts[p.part] ?? p.part, deep: false }))
                : []),
            ],
          }))
        : [],
    [raw, geo, roles, label, deep, heads, anchors, region, exercise.name],
  );

  /** Muscles drawn in this file, deduplicated; role muscles first. */
  const inView = useMemo(() => {
    const seen = new Map<string, Muscle>();
    for (const a of anchors.muscles) {
      const m = getMuscle(a.id);
      if (m && !seen.has(m.id)) seen.set(m.id, m);
    }
    const rank = (m: Muscle) => (roles[m.id] ? ROLES.indexOf(roles[m.id]) : 3);
    const list = [...seen.values()].sort((a, b) => rank(a) - rank(b));
    return { surface: list.filter((m) => m.layer !== 'deep'), deep: list.filter((m) => m.layer === 'deep') };
  }, [anchors, roles]);

  const select = useCallback(
    (id: string) => {
      const m = getMuscle(id);
      if (!m) return;
      if (m.layer === 'deep' && !deep) setDeep(true);
      setSelected(id);
    },
    [deep],
  );

  const selectedMuscle = selected ? getMuscle(selected) : undefined;
  const regionName = en.detailRegions[region];
  const anyDeepRole = Object.keys(roles).some((id) => getMuscle(id)?.layer === 'deep');

  return (
    <div className={`detail-inner${selectedMuscle ? ' has-card' : ''}`}>
      <header className="detail-head">
        <div className="detail-titles">
          <h2 className="detail-title">{en.detail.title(regionName)}</h2>
          <p className="detail-sub">{exercise.name}</p>
        </div>
        <button type="button" className="icon-btn detail-close" onClick={onClose} aria-label={en.detail.close}>
          <span aria-hidden="true">✕</span>
        </button>
      </header>
      <div className="detail-tools">
        <Switch checked={deep} onChange={setDeep} label={en.detail.deepSwitch} />
        {anchors.parts.length > 0 && !deep && <Switch checked={heads} onChange={setHeads} label={en.detail.headsSwitch} />}
      </div>
      <div className="detail-main">
        <div className="detail-figs" data-count={panels.length}>
          {raw === null && <p className="hint detail-missing">{en.detail.unavailable}</p>}
          {raw && !geo && <div className="detail-loading" aria-busy="true" />}
          {panels.map((p) => (
            <DetailPanel
              key={p.name ?? 'single'}
              caption={p.name ? (en.panels[p.name] ?? p.name) : undefined}
              html={p.html}
              aspect={p.viewBox.w / p.viewBox.h}
              labels={p.labels}
              selected={selected}
              onSelect={select}
            />
          ))}
        </div>
        <aside className="detail-side">
          {selectedMuscle && (
            <MuscleCard muscle={selectedMuscle} exercise={exercise} role={roles[selectedMuscle.id]} onClose={() => setSelected(null)} />
          )}
          <div className="legend legend-compact" role="group" aria-label={en.legend.title}>
            {ROLES.map((r) => (
              <span className="legend-key" key={r}>
                <RoleSwatch kind={r} />
                {en.roles[r]}
              </span>
            ))}
            <span className="legend-key">
              <RoleSwatch kind="off" />
              {en.legend.inactive}
            </span>
            {(deep || anyDeepRole) && (
              <span className="legend-key">
                <RoleSwatch kind="off" deep />
                {en.common.deep}
              </span>
            )}
          </div>
          <section className="inview" aria-labelledby="inview-title">
            <h3 id="inview-title">{en.detail.listTitle}</h3>
            <p className="hint">{en.detail.listHint}</p>
            <MuscleButtons list={inView.surface} roles={roles} selected={selected} onSelect={select} />
            {inView.deep.length > 0 && (
              <>
                <h4 className="inview-sub">{en.layers.deep}</h4>
                <MuscleButtons list={inView.deep} roles={roles} selected={selected} onSelect={select} />
              </>
            )}
          </section>
        </aside>
      </div>
      <p className="sr-only" aria-live="polite">
        {selectedMuscle ? fullName(selectedMuscle) : ''}
      </p>
    </div>
  );
}

function MuscleButtons({ list, roles, selected, onSelect }: { list: Muscle[]; roles: Record<string, Role>; selected: string | null; onSelect: (id: string) => void }) {
  return (
    <ul className="inview-list">
      {list.map((m) => {
        const role = roles[m.id];
        return (
          <li key={m.id}>
            <button type="button" className="inview-btn" aria-current={selected === m.id ? 'true' : undefined} onClick={() => onSelect(m.id)}>
              <RoleSwatch kind={role ?? 'off'} deep={m.layer === 'deep'} />
              <span className="inview-name">
                <MuscleNameView muscle={m} deepTag />
                <span className="inview-role">{role ? en.roles[role] : en.detail.notUsed}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

// ------------------------------------------------------------------------------------ one panel with labels

/** Labels keep this far from the panel's edge. */
const EDGE = 6;
/** Narrowest free space beside the figure that still takes labels (they wrap to fit). */
const MIN_GUTTER = 88;
const MAX_LABEL_W = 240;

/** Left and right edges (client pixels) of what is drawn in a figure, ignoring empty viewBox margins. */
function drawnExtent(svg: SVGSVGElement): { left: number; right: number } | null {
  let left = Infinity;
  let right = -Infinity;
  for (const el of Array.from(svg.querySelectorAll('[data-layer]'))) {
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) continue;
    left = Math.min(left, r.left);
    right = Math.max(right, r.right);
  }
  return Number.isFinite(left) ? { left, right } : null;
}

interface PanelLabel {
  key: string;
  muscleId: string;
  x: number;
  y: number;
  kind: 'muscle' | 'part';
  common: string;
  anatomical?: string;
  role?: Role;
  deep: boolean;
}

function DetailPanel({
  html,
  labels,
  caption,
  aspect,
  selected,
  onSelect,
}: {
  html: string;
  labels: PanelLabel[];
  caption?: string;
  aspect: number;
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const figRef = useRef<HTMLDivElement>(null);
  const labelEls = useRef(new Map<string, HTMLDivElement>());
  const [layout, setLayout] = useState<{ placed: Map<string, LabelPlacement>; maxW: Map<string, number>; bottom: number } | null>(null);
  // When the drawing fills the panel (no free space on either side, typical on phones), the figure
  // is narrowed to leave a label column on the right instead of covering the drawing with labels.
  const [inset, setInset] = useState(false);
  const insetRef = useRef(inset);
  insetRef.current = inset;

  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    const fig = figRef.current;
    if (!wrap || !fig) return;
    const compute = () => {
      const svg = fig.querySelector('svg');
      const ctm = svg?.getScreenCTM();
      if (!svg || !ctm) return;
      const wr = wrap.getBoundingClientRect();
      const sr = svg.getBoundingClientRect();
      // Horizontal extent of the drawing itself; the free space beside it holds the labels when wide enough.
      const c = drawnExtent(svg) ?? { left: sr.left, right: sr.right };
      const cx0 = Math.max(c.left, sr.left) - wr.left;
      const cx1 = Math.min(c.right, sr.right) - wr.left;
      const mid = (cx0 + cx1) / 2;
      const room = { left: cx0 - LABEL_GAP - EDGE, right: wr.width - cx1 - LABEL_GAP - EDGE };
      const fits = (s: Side) => room[s] >= MIN_GUTTER;
      if (!insetRef.current && labels.length > 0 && !fits('left') && !fits('right')) {
        setInset(true); // the effect runs again with the narrower figure
        return;
      }
      const maxW = new Map<string, number>();
      const pre = labels.map((l) => {
        const p = new DOMPoint(l.x, l.y).matrixTransform(ctm);
        const ax = p.x - wr.left;
        const near: Side = insetRef.current ? 'right' : ax < mid ? 'left' : 'right';
        const far: Side = near === 'left' ? 'right' : 'left';
        // Prefer the gutter on the anchor's side, then the other one, else sit next to the anchor.
        const side: Side = fits(near) || !fits(far) ? near : far;
        const gutter = fits(side);
        const el = labelEls.current.get(l.key);
        if (gutter) maxW.set(l.key, Math.floor(Math.min(room[side], MAX_LABEL_W)));
        // Set all widths first, then measure (one reflow).
        if (el) el.style.maxWidth = gutter ? `${maxW.get(l.key)}px` : '';
        return { key: l.key, ax, ay: p.y - wr.top, side, gutter, el };
      });
      // A label never gets narrower than its longest word (CSS min-width). If that is wider than the
      // gutter, the label sits against the panel's edge and overlaps the drawing only by the difference.
      const items = pre.map(({ key, ax, ay, side, gutter, el }) => {
        const w = el?.offsetWidth ?? 120;
        const h = el?.offsetHeight ?? 32;
        const gutterX = side === 'left' ? Math.max(EDGE, cx0 - LABEL_GAP - w) : Math.min(wr.width - EDGE - w, cx1 + LABEL_GAP);
        return { key, ax, ay, w, h, side, gutterX: gutter ? gutterX : undefined };
      });
      const res = layoutLabels(items, wr.width);
      setLayout({ placed: new Map(res.placed.map((p) => [p.key, p])), maxW, bottom: res.bottom });
    };
    compute();
    let lastW = wrap.getBoundingClientRect().width;
    const ro = new ResizeObserver(() => {
      const w = wrap.getBoundingClientRect().width;
      if (Math.abs(w - lastW) < 0.5) return;
      lastW = w;
      // New width (e.g. phone rotated): start again from the full-width figure.
      if (insetRef.current) setInset(false);
      else compute();
    });
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [html, labels, inset]);

  return (
    <figure className={`dpanel${inset ? ' is-inset' : ''}`} ref={wrapRef} style={layout ? { minHeight: Math.ceil(layout.bottom) + 4 } : undefined}>
      <div className="dpanel-fig" ref={figRef} style={{ aspectRatio: String(aspect) }}>
        <AnatomyFigure html={html} onMuscle={onSelect} selected={selected} />
      </div>
      {layout && (
        <svg className="dleaders" aria-hidden="true" focusable="false">
          {labels.map((l) => {
            const p = layout.placed.get(l.key);
            if (!p) return null;
            const [x2, y2] = leaderEnd(p);
            return (
              <g key={l.key} className={`${l.kind}${l.muscleId === selected ? ' is-selected' : ''}`}>
                <line x1={p.ax} y1={p.ay} x2={x2} y2={y2} />
                <circle cx={p.ax} cy={p.ay} r={l.kind === 'part' ? 2.5 : 3.5} />
              </g>
            );
          })}
        </svg>
      )}
      {labels.map((l) => {
        const p = layout?.placed.get(l.key);
        return (
          <div
            key={l.key}
            ref={(el) => {
              if (el) labelEls.current.set(l.key, el);
              else labelEls.current.delete(l.key);
            }}
            className={`dlabel dlabel-${l.kind}${l.muscleId === selected ? ' is-selected' : ''}${p ? ` side-${p.side}` : ''}`}
            style={p ? { transform: `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px)`, maxWidth: layout?.maxW.get(l.key) } : { visibility: 'hidden' }}
            onClick={() => onSelect(l.muscleId)}
            aria-hidden="true"
          >
            {l.role && <RoleSwatch kind={l.role} deep={l.deep} />}
            <span className="dlabel-text">
              <span className="dlabel-common">{l.common}</span>
              {l.anatomical && <span className="dlabel-anat">({l.anatomical})</span>}
            </span>
          </div>
        );
      })}
      {caption && <figcaption className="dpanel-cap">{caption}</figcaption>}
    </figure>
  );
}

// ------------------------------------------------------------------------------------ card

function MuscleCard({ muscle, exercise, role, onClose }: { muscle: Muscle; exercise: Exercise; role?: Role; onClose: () => void }) {
  const usage = usageOf(muscle.id);
  const others = ROLES.map((r) => ({ role: r, list: usage[r].filter((e) => e.id !== exercise.id) })).filter((g) => g.list.length > 0);
  return (
    <section className="mcard" aria-labelledby="mcard-title">
      <div className="mcard-head">
        <h3 id="mcard-title">
          <MuscleNameView muscle={muscle} stacked />
        </h3>
        <button type="button" className="icon-btn" onClick={onClose} aria-label={en.detail.closeCard}>
          <span aria-hidden="true">✕</span>
        </button>
      </div>
      <p className="tags">
        <span className="tag">{muscle.layer === 'deep' ? en.muscle.layerDeep : en.muscle.layerSurface}</span>
        <span className="tag">{muscle.parentGroup}</span>
      </p>
      <p className="mcard-fn">{muscle.function}</p>
      {muscle.advancedNote && (
        <More summary={en.muscle.moreDetail} className="mcard-adv">
          <p>{muscle.advancedNote}</p>
        </More>
      )}
      <p className="mcard-role">
        <strong>{en.detail.roleInExercise}:</strong>{' '}
        {role ? (
          <span className="role-inline">
            <RoleSwatch kind={role} deep={muscle.layer === 'deep'} />
            {en.roles[role]} · {en.roleHelp[role].toLowerCase()}
          </span>
        ) : (
          en.detail.notUsed
        )}
      </p>
      <h4 className="mcard-sub">{en.detail.otherExercises}</h4>
      {others.length ? (
        others.map((g) => (
          <div key={g.role} className="mcard-group">
            <p className="mcard-group-title">
              <RoleSwatch kind={g.role} />
              {en.roleGroups[g.role]}
            </p>
            <ul className="link-list">
              {g.list.map((e) => (
                <li key={e.id}>
                  <a href={exerciseHref(e.id)}>{e.name}</a>
                </li>
              ))}
            </ul>
          </div>
        ))
      ) : (
        <p className="hint">{en.detail.noOther}</p>
      )}
      <a className="mcard-more" href={muscleHref(muscle.id)}>
        {en.detail.openMusclePage} <span aria-hidden="true">→</span>
      </a>
    </section>
  );
}
