import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BellRing, 
  GraduationCap,
  ListChecks,
  NotebookPen,
  Repeat,
  SkipForward,
  Sparkles,
  Utensils,
  Wallet,
  X,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { tourSpots, type AiSetupTourState } from '@/features/aiSetup/aiSetupTourState';
import type { AppModule } from '@/config/appModules';
import { useAccountToday } from '@/features/time/useAccountToday';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { scaled } from '@/utils/rem';

const MODULE_ICONS: Record<AppModule, LucideIcon> = {
  tasks: ListChecks,
  habits: Repeat,
  nutrition: Utensils,
  notes: NotebookPen,
  review: GraduationCap,
  finance: Wallet,
};

/** Space around the lit element, gap to the hint, hint width, screen margin. */
const PAD = 8;
const GAP = 16;
const CARD_WIDTH = 368;
const MARGIN = 12;
/** How long to wait for the element (the page may still be loading) before showing the hint centred. */
const FIND_TIMEOUT_MS = 1500;

type Box = { top: number; left: number; width: number; height: number };
type Side = 'below' | 'above' | 'left' | 'right' | 'center';

function sameBox(a: Box | null, b: Box | null): boolean {
  if (!a || !b) return a === b;
  return (
    Math.abs(a.top - b.top) < 0.5 &&
    Math.abs(a.left - b.left) < 0.5 &&
    Math.abs(a.width - b.width) < 0.5 &&
    Math.abs(a.height - b.height) < 0.5
  );
}

function findTarget(selectors: string[]): HTMLElement | null {
  for (const selector of selectors) {
    for (const node of Array.from(document.querySelectorAll<HTMLElement>(selector))) {
      const rect = node.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) return node;
    }
  }
  return null;
}

/** The lit area: the element plus padding, kept inside the screen. */
function holeFor(rect: DOMRect): Box {
  const top = Math.max(MARGIN / 2, rect.top - PAD);
  const left = Math.max(MARGIN / 2, rect.left - PAD);
  const bottom = Math.min(window.innerHeight - MARGIN / 2, rect.bottom + PAD);
  const right = Math.min(window.innerWidth - MARGIN / 2, rect.right + PAD);
  return { top, left, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
}

type Placement = { side: Side; top: number; left: number; width: number; arrow: number; hole: Box | null };

/** The element stops this far from the top of the screen. */
const SCROLL_TOP = 24;
/** Opening the page can still reset its scroll for this long after the element was brought into view. */
const SETTLE_MS = 2500;
/** On a phone turned on its side the hint is wider, so it stays low. */
const LOW_SCREEN = 500;
const LOW_CARD_WIDTH = 600;
/** A lit area cut by the hint keeps at least this much. */
const MIN_LIT = 40;

/**
 * Brings the element into view with room for the hint: in the middle if the hint fits next to it
 * there, else near the top of the screen, so the hint goes under it.
 */
function bringIntoView(node: HTMLElement, cardHeight: number) {
  const rect = node.getBoundingClientRect();
  const place = placeCard(holeFor(rect), cardHeight);
  const inView = rect.top >= SCROLL_TOP - 1 && rect.bottom <= window.innerHeight - SCROLL_TOP + 1;
  if (inView && place.fits) return;
  const beside = PAD + GAP + place.width + MARGIN;
  const roomBeside = rect.left >= beside || window.innerWidth - rect.right >= beside;
  const roomBelow = (window.innerHeight - rect.height) / 2 >= PAD + GAP + cardHeight + MARGIN;
  if (rect.height <= window.innerHeight * 0.6 && (roomBeside || roomBelow)) {
    node.scrollIntoView({ block: 'center', behavior: 'smooth' });
    return;
  }
  const before = node.style.scrollMarginTop;
  node.style.scrollMarginTop = `${SCROLL_TOP}px`;
  node.scrollIntoView({ block: 'start', behavior: 'smooth' });
  node.style.scrollMarginTop = before;
}

/** Where the hint goes: below or above the lit area if it fits, else beside it, else centred. */
function placeCard(hole: Box | null, cardHeight: number): Placement & { fits: boolean } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = Math.min(scaled(vh <= LOW_SCREEN ? LOW_CARD_WIDTH : CARD_WIDTH), vw - MARGIN * 2);
  const centred = { side: 'center' as const, top: (vh - cardHeight) / 2, left: (vw - width) / 2, width, arrow: 0, hole, fits: true };
  if (!hole) return centred;

  const centerX = hole.left + hole.width / 2;
  const clampX = (x: number) => Math.min(vw - width - MARGIN, Math.max(MARGIN, x));
  const clampY = (y: number) => Math.min(vh - cardHeight - MARGIN, Math.max(MARGIN, y));
  const arrowX = (left: number) => Math.min(width - 24, Math.max(12, centerX - left - 6));

  if (hole.top + hole.height + GAP + cardHeight <= vh - MARGIN) {
    const left = clampX(centerX - width / 2);
    return { ...centred, side: 'below', top: hole.top + hole.height + GAP, left, arrow: arrowX(left) };
  }
  if (hole.top - GAP - cardHeight >= MARGIN) {
    const left = clampX(centerX - width / 2);
    return { ...centred, side: 'above', top: hole.top - GAP - cardHeight, left, arrow: arrowX(left) };
  }
  const centerY = hole.top + hole.height / 2;
  const arrowY = (top: number) => Math.min(cardHeight - 24, Math.max(12, centerY - top - 6));
  if (hole.left - GAP - width >= MARGIN) {
    const top = clampY(centerY - cardHeight / 2);
    return { ...centred, side: 'left', top, left: hole.left - GAP - width, arrow: arrowY(top) };
  }
  if (hole.left + hole.width + GAP + width <= vw - MARGIN) {
    const top = clampY(centerY - cardHeight / 2);
    return { ...centred, side: 'right', top, left: hole.left + hole.width + GAP, arrow: arrowY(top) };
  }
  // The element fills the screen: the hint stays at the bottom, and only the part above it is lit.
  const top = vh - cardHeight - MARGIN;
  const lit = top - GAP - hole.top;
  if (lit < MIN_LIT) return { ...centred, top, fits: false };
  const left = clampX(centerX - width / 2);
  return { side: 'below', top, left, width, arrow: arrowX(left), hole: { ...hole, height: lit }, fits: false };
}

const ARROW: Record<Exclude<Side, 'center'>, (offset: number) => React.CSSProperties> = {
  below: (offset) => ({ top: -6, left: offset, transform: 'rotate(45deg)' }),
  above: (offset) => ({ bottom: -6, left: offset, transform: 'rotate(225deg)' }),
  left: (offset) => ({ right: -6, top: offset, transform: 'rotate(135deg)' }),
  right: (offset) => ({ left: -6, top: offset, transform: 'rotate(-45deg)' }),
};

type AiSetupTourProps = {
  tour: AiSetupTourState;
  onChange: (tour: AiSetupTourState | null) => void;
};

/**
 * Coach marks after Approve: the screen is dimmed, the element that matters stays lit, and a hint
 * with an arrow explains it. Each saved section gets a few stops; the last one shows where AI setup
 * lives. If an element is not on screen (narrow window, empty page), the hint shows centred.
 */
export function AiSetupTour({ tour, onChange }: AiSetupTourProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { today } = useAccountToday();
  // The tasks page switches its layout at the same width.
  const phone = !useMediaQuery('(min-width: 768px)');
  const spots = tourSpots(tour, phone);
  const index = Math.min(tour.index, spots.length - 1);
  const spot = spots[index]!;
  const last = index >= spots.length - 1;

  const [hole, setHole] = useState<Box | null>(null);
  const [gaveUp, setGaveUp] = useState(false);
  const [cardHeight, setCardHeight] = useState(220);
  const [, setViewport] = useState(0);
  const cardRef = useRef<HTMLDivElement | null>(null);

  // A new stop starts by looking for its element again (adjusted during render).
  const [shownIndex, setShownIndex] = useState(index);
  if (shownIndex !== index) {
    setShownIndex(index);
    setHole(null);
    setGaveUp(false);
  }

  // Open the section page of the stop.
  useEffect(() => {
    if (spot.path && spot.day) void navigate(spot.path, { state: { date: today }, replace: pathname === spot.path });
    else if (spot.path && !pathname.startsWith(spot.path)) void navigate(spot.path);
    // Only when the stop changes; the person may browse inside the section meanwhile.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  // Find the element, bring it into view, and follow it while the page moves.
  const targets = spot.targets.join(',');
  useEffect(() => {
    const selectors = targets ? targets.split(',') : [];
    let scrolled = false;
    let lastTop: number | null = null;
    let started = Date.now();
    let width = window.innerWidth;
    const update = () => {
      if (selectors.length === 0) {
        setGaveUp(true);
        return;
      }
      const node = findTarget(selectors);
      if (!node) {
        if (Date.now() - started > FIND_TIMEOUT_MS) setGaveUp(true);
        setHole((current) => (current === null ? current : null));
        return;
      }
      if (!scrolled) {
        scrolled = true;
        bringIntoView(node, cardRef.current?.offsetHeight ?? 220);
      }
      const rect = node.getBoundingClientRect();
      // Standing still outside the screen soon after the scroll: the page was reset under it.
      const away = rect.top > window.innerHeight - 40 || rect.bottom < 40;
      if (away && rect.top === lastTop && Date.now() - started < SETTLE_MS) scrolled = false;
      lastTop = rect.top;
      const next = holeFor(rect);
      setHole((current) => (sameBox(current, next) ? current : next));
    };
    const onResize = () => {
      // A turned phone lays the page out anew. The height alone changes with the browser's bars.
      if (window.innerWidth !== width) {
        width = window.innerWidth;
        scrolled = false;
        started = Date.now();
      }
      setViewport(window.innerWidth * 10_000 + window.innerHeight);
      update();
    };
    const timer = window.setInterval(update, 150);
    const frame = window.requestAnimationFrame(update);
    window.addEventListener('scroll', update, true);
    window.addEventListener('resize', onResize);
    return () => {
      window.clearInterval(timer);
      window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', update, true);
      window.removeEventListener('resize', onResize);
    };
  }, [targets, index]);

  // Measure the hint so it can sit right next to the element: at once when its text changes…
  useLayoutEffect(() => {
    if (cardRef.current) setCardHeight(cardRef.current.offsetHeight);
  }, [index, gaveUp]);
  // …and when it changes by itself (fonts, text size).
  useLayoutEffect(() => {
    const node = cardRef.current;
    if (!node) return undefined;
    const observer = new ResizeObserver(() => setCardHeight(node.offsetHeight));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const finish = () => onChange(null);
  const go = (next: number) => onChange({ ...tour, index: Math.max(0, Math.min(spots.length - 1, next)) });

  // Keyboard: Escape closes, arrows move between stops.
  const keys = useRef({ finish, go, index, last });
  useEffect(() => {
    keys.current = { finish, go, index, last };
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const current = keys.current;
      if (event.key === 'Escape') current.finish();
      else if (event.key === 'ArrowRight') {
        if (current.last) current.finish();
        else current.go(current.index + 1);
      } else if (event.key === 'ArrowLeft') current.go(current.index - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const searching = !hole && !gaveUp;
  const sectionIndex = spot.module ? tour.steps.indexOf(spot.module) : tour.steps.length;
  const sectionSpots = spots.filter((item) => item.module === spot.module);
  const stepInSection = sectionSpots.indexOf(spot);
  const nextSectionStart = spots.findIndex(
    (item, position) => position > index && item.module !== spot.module,
  );
  const nextModule = nextSectionStart >= 0 ? spots[nextSectionStart]!.module : null;
  const place = placeCard(hole, cardHeight);
  const lit = place.hole;
  const Icon = spot.module ? MODULE_ICONS[spot.module] : spot.key === 'reminders' ? BellRing : Sparkles;
  const textKey = spot.module ? `aiSetup.tour.spots.${spot.module}.${spot.key}` : `aiSetup.tour.spots.${spot.key}`;
  // Hints share the tour's titles but have shorter texts.
  const forPhone = phone && spot.phoneText;
  const hintKey = `aiSetup.tour.hints.${spot.module}.${spot.key}`;
  const text = tour.hints
    ? t(forPhone ? [`${hintKey}Phone`, hintKey] : hintKey)
    : t(`${textKey}.${forPhone ? 'phone' : 'text'}`);
  const moduleLabel = (module: AppModule) => t(`aiSetup.tour.sections.${module}`);

  const { created } = tour;
  const summary = created
    ? [
        created.tasks > 0 ? t('aiSetup.tour.savedTasks', { count: created.tasks }) : null,
        created.habits > 0 ? t('aiSetup.tour.savedHabits', { count: created.habits }) : null,
        created.nutrition || created.weight ? t('aiSetup.tour.savedGoals') : null,
        created.notes > 0 ? t('aiSetup.tour.savedNotes', { count: created.notes }) : null,
      ].filter(Boolean)
    : [];

  return createPortal(
    <div className="fixed inset-0 z-[85]">
      {/* Dimmed screen with a lit window around the element. Clicks on the dim do nothing. */}
      {lit ? (
        <div
          aria-hidden
          className="ai-tour-hole"
          style={{ top: lit.top, left: lit.left, width: lit.width, height: lit.height }}
        />
      ) : (
        <div aria-hidden className="absolute inset-0 bg-black/55" />
      )}

      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ai-tour-title"
        aria-describedby="ai-tour-text"
        className={`absolute rounded-3xl border border-brand-400/50 bg-panel p-5 shadow-2xl sideways:max-h-[calc(100dvh-1.5rem)] sideways:overflow-y-auto sideways:py-4 transition-[top,left,opacity] duration-300 ${
          searching ? 'pointer-events-none opacity-0' : 'opacity-100'
        }`}
        style={{ top: place.top, left: place.left, width: place.width }}
      >
        {place.side !== 'center' ? (
          <span
            aria-hidden
            className="absolute h-3 w-3 sideways:hidden border-t border-l border-brand-400/50 bg-panel"
            style={ARROW[place.side](place.arrow)}
          />
        ) : null}

        <div className="flex items-start justify-between gap-3">
          <p className="inline-flex min-w-0 items-center gap-1.5 text-xs font-semibold text-brand-500">
            <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden />
            <span className="truncate">
              {tour.hints && spot.module
                ? t('aiSetup.tour.hintBadge', { section: moduleLabel(spot.module), step: index + 1, steps: spots.length })
                : spot.module
                ? t('aiSetup.tour.sectionBadge', {
                    section: moduleLabel(spot.module),
                    current: sectionIndex + 1,
                    total: tour.steps.length,
                    step: stepInSection + 1,
                    steps: sectionSpots.length,
                  })
                : last
                ? t('aiSetup.tour.finalBadge')
                : t('settings.title')}
            </span>
          </p>
          <button
            type="button"
            aria-label={t('aiSetup.tour.skip')}
            className="-mt-1 -mr-1 rounded-full p-1.5 text-muted transition hover:bg-brand-500/10 hover:text-ink"
            onClick={finish}
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        {index === 0 && summary.length > 0 ? (
          <p className="mt-2 rounded-xl bg-brand-500/10 px-3 py-2 text-sm font-medium text-ink">
            ✓ {t('aiSetup.tour.saved')} {summary.join(' · ')}
          </p>
        ) : null}

        <h2 id="ai-tour-title" className="mt-3 flex items-center gap-2 text-base font-semibold text-ink">
          <Icon className="h-5 w-5 shrink-0 text-brand-500" aria-hidden />
          {t(`${textKey}.title`)}
        </h2>
        <p id="ai-tour-text" className="mt-1.5 text-sm leading-relaxed text-muted">
          {text}
        </p>
        {gaveUp && !hole && spot.key !== 'intro' && spot.module ? (
          <p className="mt-2 rounded-lg bg-brand-500/[0.07] px-2.5 py-1.5 text-xs text-muted">
            {t('aiSetup.tour.notOnScreen')}
          </p>
        ) : null}
        {spot.module && nextSectionStart >= 0 ? (
          <button
            type="button"
            className="mt-3 inline-flex min-h-9 items-center gap-2 rounded-full bg-brand-500/15 px-4 py-2 text-sm font-semibold text-ink ring-1 ring-brand-500/55 transition hover:bg-brand-500/25 hover:ring-brand-500"
            onClick={() => go(nextSectionStart)}
          >
            <SkipForward className="h-4 w-4 shrink-0 text-brand-500" aria-hidden />
            {nextModule
              ? t('aiSetup.tour.skipSection', { section: moduleLabel(nextModule) })
              : t('aiSetup.tour.skipToEnd')}
          </button>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-2 gap-y-3">
          <div className="flex flex-wrap items-center gap-1" aria-hidden>
            {(tour.hints ? [] : tour.steps).map((module, position) => {
              const ModuleIcon = MODULE_ICONS[module];
              return (
                <span
                  key={module}
                  className={`grid h-6 w-6 place-items-center rounded-full transition ${
                    position === sectionIndex
                      ? 'bg-brand-500 text-on-brand'
                      : position < sectionIndex
                        ? 'bg-brand-500/20 text-brand-500'
                        : 'bg-line/60 text-muted'
                  }`}
                >
                  <ModuleIcon className="h-3.5 w-3.5" />
                </span>
              );
            })}
          </div>
          <div className="ml-auto flex shrink-0 gap-2 whitespace-nowrap">
            {index > 0 ? (
              <Button type="button" variant="ghost" size="sm" className="!w-auto whitespace-nowrap" onClick={() => go(index - 1)}>
                {t('aiSetup.tour.back')}
              </Button>
            ) : last ? null : (
              <Button type="button" variant="ghost" size="sm" className="!w-auto whitespace-nowrap" onClick={finish}>
                {t('aiSetup.tour.skip')}
              </Button>
            )}
            <Button type="button" size="sm" className="!w-auto whitespace-nowrap" onClick={() => (last ? finish() : go(index + 1))}>
              {last ? t('aiSetup.tour.done') : t('aiSetup.tour.next')}
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
