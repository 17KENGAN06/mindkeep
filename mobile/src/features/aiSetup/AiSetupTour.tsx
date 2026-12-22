import { useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppIcon, type AppIconName } from '../../components/AppIcon';
import { AppButton } from '../../components/ui';
import { useLayout } from '../../components/layout';
import type { AppModule } from '../../config/appModules';
import { fonts } from '../../config/fonts';
import type { AppTabParamList } from '../../navigation/types';
import { useTheme } from '../theme/useTheme';
import { tourSpots, type AiSetupTourState } from './aiSetupTourState';
import { findTourTarget } from './TourTarget';

const MODULE_ICONS: Record<AppModule, AppIconName> = {
  tasks: 'checkbox-outline',
  habits: 'repeat-outline',
  nutrition: 'restaurant-outline',
  notes: 'journal-outline',
  review: 'school-outline',
  finance: 'wallet-outline',
};

/** Space around the lit element, gap to the hint, hint width, screen margin. */
const PAD = 6;
const GAP = 14;
const CARD_WIDTH = 400;
const MARGIN = 12;
/** How long to wait for the element (the screen may still be loading) before showing the hint centred. */
const FIND_TIMEOUT_MS = 1600;
const POLL_MS = 180;
/** When to bring the element into view: at once, then again as a loading or moving screen settles. */
const REVEAL_AT_MS = [0, 700, 1500, 2600];

type Box = { top: number; left: number; width: number; height: number };

function sameBox(a: Box | null, b: Box | null): boolean {
  if (!a || !b) return a === b;
  return (
    Math.abs(a.top - b.top) < 1 &&
    Math.abs(a.left - b.left) < 1 &&
    Math.abs(a.width - b.width) < 1 &&
    Math.abs(a.height - b.height) < 1
  );
}

type AiSetupTourProps = {
  tour: AiSetupTourState;
  onChange: (tour: AiSetupTourState | null) => void;
};

/**
 * Coach marks over the app (site: AiSetupTour): the screen is dimmed, the element that matters
 * stays lit, and a hint explains it. Each section opens on its own screen; the last stop shows
 * where AI setup lives. An element that is not on screen (empty section) gets a centred hint.
 */
export function AiSetupTour({ tour, onChange }: AiSetupTourProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const layout = useLayout();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<BottomTabNavigationProp<AppTabParamList>>();
  const spots = tourSpots(tour);
  const index = Math.min(tour.index, spots.length - 1);
  const spot = spots[index]!;
  const last = index >= spots.length - 1;

  const rootRef = useRef<View | null>(null);
  // The lit box, tagged with its stop: a late measurement of the previous stop never shows on this one.
  const [lit, setLit] = useState<{ index: number; box: Box | null }>({ index, box: null });
  const hole = lit.index === index ? lit.box : null;
  const [gaveUp, setGaveUp] = useState(false);
  const [cardHeight, setCardHeight] = useState(240);
  // The overlay's own size (the window can differ from it on Android edge-to-edge).
  const [size, setSize] = useState({ width: layout.width, height: layout.height });

  // A new stop starts by looking for its element again (adjusted during render).
  const [shownIndex, setShownIndex] = useState(index);
  if (shownIndex !== index) {
    setShownIndex(index);
    setGaveUp(false);
  }

  // Open the stop's screen. The Sections hub stays underneath, so back still works after the tour.
  useEffect(() => {
    // Hints explain the screen the person has just opened.
    if (tour.hints) return;
    if (spot.screen === 'MoreHome') navigation.navigate('More', { screen: 'MoreHome' } as never);
    else navigation.navigate('More', { screen: spot.screen, initial: false } as never);
    // Only when the stop changes; the person may scroll the screen meanwhile.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  // Find the element, bring it into view, and follow it while the screen moves.
  const targets = spot.targets.join(',');
  const roomRef = useRef(0);
  roomRef.current = cardHeight + GAP + Math.max(insets.bottom, MARGIN);
  useEffect(() => {
    const setHole = (next: Box | null) =>
      setLit((current) => (current.index === index && sameBox(current.box, next) ? current : { index, box: next }));
    const ids = targets ? targets.split(',') : [];
    if (ids.length === 0) {
      setGaveUp(true);
      return undefined;
    }
    let reveals = 0;
    let foundAt = 0;
    let alive = true;
    const started = Date.now();
    const update = () => {
      const entry = findTourTarget(ids);
      if (!entry) {
        if (Date.now() - started > FIND_TIMEOUT_MS) setGaveUp(true);
        setHole(null);
        return;
      }
      const scroll = entry.scroll();
      foundAt ||= Date.now();
      // Does nothing when the element is already in view.
      if (reveals < REVEAL_AT_MS.length && Date.now() - foundAt >= REVEAL_AT_MS[reveals]!) {
        reveals += 1;
        scroll?.reveal(entry.view, roomRef.current);
      }
      const root = rootRef.current;
      if (!root) return;
      const measure = (visibleTop: number | null) => root.measureInWindow((rootX, rootY) => {
        entry.view.measureInWindow((x, y, width, height) => {
          if (!alive) return;
          if (width <= 0 || height <= 0) {
            if (Date.now() - started > FIND_TIMEOUT_MS) setGaveUp(true);
            return;
          }
          // What sits behind the header is not visible: the frame never goes over the header.
          const topLimit = visibleTop === null ? insets.top : Math.max(insets.top, visibleTop - rootY);
          const top = Math.max(topLimit, y - rootY - PAD);
          const left = Math.max(MARGIN / 2, x - rootX - PAD);
          const bottom = Math.min(size.height - MARGIN / 2, y - rootY + height + PAD);
          const right = Math.min(size.width - MARGIN / 2, x - rootX + width + PAD);
          // A sliver of an element is worse than none: wait for the scroll, else show the hint centred.
          const enough = bottom - top >= Math.min(height, 44) * 0.8;
          const next = enough ? { top, left, width: right - left, height: bottom - top } : null;
          setHole(next);
          if (!next && Date.now() - started > FIND_TIMEOUT_MS) setGaveUp(true);
        });
      });
      if (scroll) scroll.measureTop(measure);
      else measure(null);
    };
    const timer = setInterval(update, POLL_MS);
    const first = setTimeout(update, 60);
    return () => {
      alive = false;
      clearInterval(timer);
      clearTimeout(first);
    };
  }, [targets, index, insets.top, size.height, size.width]);

  const finish = () => {
    onChange(null);
    // A plan was just saved: end on Home, where it shows up.
    if (tour.created) navigation.navigate('Today');
  };
  const go = (next: number) => onChange({ ...tour, index: Math.max(0, Math.min(spots.length - 1, next)) });

  // Android back: closes the tour (as Escape on the site).
  const finishRef = useRef(finish);
  finishRef.current = finish;
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      finishRef.current();
      return true;
    });
    return () => sub.remove();
  }, []);

  const searching = !hole && !gaveUp;
  const sectionIndex = spot.module ? tour.steps.indexOf(spot.module) : tour.steps.length;
  const sectionSpots = spots.filter((item) => item.module === spot.module);
  const stepInSection = sectionSpots.indexOf(spot);
  const nextSectionStart = spots.findIndex((item, position) => position > index && item.module !== spot.module);
  const nextModule = nextSectionStart >= 0 ? spots[nextSectionStart]!.module : null;
  const icon: AppIconName = spot.module ? MODULE_ICONS[spot.module] : 'sparkles-outline';
  const textKey = spot.module ? `aiSetup.tour.spots.${spot.module}.${spot.key}` : 'aiSetup.tour.spots.again';
  // Hints share the tour's titles but have shorter texts.
  const text = tour.hints ? t(`aiSetup.tour.hints.${spot.module}.${spot.key}`) : t(`${textKey}.text`);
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

  // The hint: under the lit element if it fits, else above, else at the bottom over it.
  const width = Math.min(CARD_WIDTH, size.width - MARGIN * 2);
  const left = (size.width - width) / 2;
  const bottomLimit = size.height - Math.max(insets.bottom, MARGIN);
  let cardTop = (size.height - cardHeight) / 2;
  if (hole) {
    if (hole.top + hole.height + GAP + cardHeight <= bottomLimit) cardTop = hole.top + hole.height + GAP;
    else if (hole.top - GAP - cardHeight >= insets.top + MARGIN) cardTop = hole.top - GAP - cardHeight;
    else cardTop = bottomLimit - cardHeight;
  }

  const dim = 'rgba(0,0,0,0.58)';
  const onCardLayout = (event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.height);
    if (Math.abs(next - cardHeight) > 1) setCardHeight(next);
  };

  return (
    <View
      ref={rootRef}
      style={StyleSheet.absoluteFill}
      collapsable={false}
      onLayout={(event) => {
        const { width: w, height: h } = event.nativeEvent.layout;
        if (Math.abs(w - size.width) > 1 || Math.abs(h - size.height) > 1) setSize({ width: w, height: h });
      }}
    >
      {/* Dimmed screen with a lit window around the element. Touches on the dim do nothing. */}
      {hole ? (
        <>
          <View style={[styles.dim, { backgroundColor: dim, top: 0, left: 0, right: 0, height: hole.top }]} />
          <View
            style={[styles.dim, { backgroundColor: dim, top: hole.top + hole.height, left: 0, right: 0, bottom: 0 }]}
          />
          <View style={[styles.dim, { backgroundColor: dim, top: hole.top, left: 0, width: hole.left, height: hole.height }]} />
          <View
            style={[
              styles.dim,
              { backgroundColor: dim, top: hole.top, left: hole.left + hole.width, right: 0, height: hole.height },
            ]}
          />
          <View
            pointerEvents="none"
            style={[
              styles.frame,
              { borderColor: colors.brand, top: hole.top, left: hole.left, width: hole.width, height: hole.height },
            ]}
          />
        </>
      ) : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: dim }]} />
      )}

      <View
        accessibilityViewIsModal
        onLayout={onCardLayout}
        style={[
          styles.card,
          {
            backgroundColor: colors.panel,
            borderColor: `${colors.brand}80`,
            top: cardTop,
            left,
            width,
            opacity: searching ? 0 : 1,
          },
        ]}
        pointerEvents={searching ? 'none' : 'auto'}
      >
        <View style={styles.head}>
          <AppIcon name="sparkles-outline" size={14} color={colors.brand} />
          <Text style={[styles.badge, { color: colors.brand }]} numberOfLines={1}>
            {tour.hints && spot.module
              ? t('aiSetup.tour.hintBadge', {
                  section: moduleLabel(spot.module),
                  step: index + 1,
                  steps: spots.length,
                })
              : spot.module
              ? t('aiSetup.tour.sectionBadge', {
                  section: moduleLabel(spot.module),
                  current: sectionIndex + 1,
                  total: tour.steps.length,
                  step: stepInSection + 1,
                  steps: sectionSpots.length,
                })
              : t('aiSetup.tour.finalBadge')}
          </Text>
          <Pressable accessibilityRole="button" accessibilityLabel={t('aiSetup.tour.skip')} hitSlop={10} onPress={finish}>
            <AppIcon name="close" size={20} color={colors.muted} />
          </Pressable>
        </View>

        {index === 0 && summary.length > 0 ? (
          <Text style={[styles.saved, { color: colors.ink, backgroundColor: `${colors.brand}1a` }]}>
            ✓ {t('aiSetup.tour.saved')} {summary.join(' · ')}
          </Text>
        ) : null}

        <View style={styles.titleRow}>
          <AppIcon name={icon} size={20} color={colors.brand} />
          <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>
            {t(`${textKey}.title`)}
          </Text>
        </View>
        <Text style={[styles.text, { color: colors.muted }]}>{text}</Text>

        {gaveUp && !hole && spot.key !== 'intro' && spot.module ? (
          <Text style={[styles.notOnScreen, { color: colors.muted, backgroundColor: `${colors.brand}12` }]}>
            {t('aiSetup.tour.notOnScreen')}
          </Text>
        ) : null}

        {spot.module && nextSectionStart >= 0 ? (
          <Pressable
            accessibilityRole="button"
            hitSlop={6}
            onPress={() => go(nextSectionStart)}
            style={({ pressed }) => [
              styles.skipPill,
              { borderColor: `${colors.brand}73`, backgroundColor: `${colors.brand}${pressed ? '33' : '1F'}` },
            ]}
          >
            <Text style={[styles.skipSection, { color: colors.brand }]}>
              {nextModule
                ? t('aiSetup.tour.skipSection', { section: moduleLabel(nextModule) })
                : t('aiSetup.tour.skipToEnd')}
            </Text>
          </Pressable>
        ) : null}

        <View style={[styles.progress, tour.hints && styles.none]}>
          {tour.steps.map((module, position) => (
            <View
              key={module}
              style={[
                styles.dot,
                {
                  backgroundColor:
                    position === sectionIndex
                      ? colors.brand
                      : position < sectionIndex
                        ? `${colors.brand}33`
                        : `${colors.line}`,
                },
              ]}
            >
              <AppIcon
                name={MODULE_ICONS[module]}
                size={13}
                color={position === sectionIndex ? colors.onBrand : position < sectionIndex ? colors.brand : colors.muted}
              />
            </View>
          ))}
        </View>

        <View style={styles.buttons}>
          {index > 0 || !last ? (
            <View style={styles.flex}>
              <AppButton
                size="small"
                variant="secondary"
                label={index > 0 ? t('aiSetup.tour.back') : t('aiSetup.tour.skip')}
                onPress={() => (index > 0 ? go(index - 1) : finish())}
              />
            </View>
          ) : null}
          <View style={styles.flex}>
            <AppButton
              size="small"
              label={last ? t('aiSetup.tour.done') : t('aiSetup.tour.next')}
              onPress={() => (last ? finish() : go(index + 1))}
            />
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dim: { position: 'absolute' },
  frame: { borderRadius: 16, borderWidth: 2, position: 'absolute' },
  card: {
    borderRadius: 24,
    borderWidth: 1,
    elevation: 12,
    gap: 10,
    padding: 16,
    position: 'absolute',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 24,
  },
  head: { alignItems: 'center', flexDirection: 'row', gap: 6 },
  badge: { flex: 1, fontFamily: fonts.semibold, fontSize: 12.5 },
  saved: { borderRadius: 12, fontFamily: fonts.medium, fontSize: 13.5, overflow: 'hidden', padding: 10 },
  titleRow: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  title: { flex: 1, fontFamily: fonts.bold, fontSize: 17, lineHeight: 22 },
  text: { fontFamily: fonts.regular, fontSize: 14.5, lineHeight: 21 },
  notOnScreen: { borderRadius: 10, fontFamily: fonts.regular, fontSize: 13, overflow: 'hidden', padding: 8 },
  skipPill: { alignSelf: 'flex-start', borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
  skipSection: { fontFamily: fonts.semibold, fontSize: 13.5 },
  progress: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  dot: { alignItems: 'center', borderRadius: 999, height: 26, justifyContent: 'center', width: 26 },
  none: { display: 'none' },
  buttons: { flexDirection: 'row', gap: 10 },
  flex: { flex: 1 },
});
