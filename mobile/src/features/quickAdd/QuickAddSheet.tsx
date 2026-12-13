import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  Keyboard,
  LayoutAnimation,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { AppIcon, type AppIconName } from '../../components/AppIcon';
import { CardSheen } from '../../components/CardSheen';
import { GradientIcon } from '../../components/GradientIcon';
import { formatDateLong } from '../../utils/date';
import type { AppLanguage } from '../../i18n';
import { QuickAddToast, TaskComposer } from './TaskComposer';
import { ThoughtComposer } from '../notes/ThoughtComposer';

const TILE_RADIUS = 18;
const SHEET_RADIUS = 30;
import { userHasModule } from '../../config/appModules';
import { useAuth } from '../auth/useAuth';
import { mapAuthError } from '../auth/mapAuthError';
import { useCreateTask } from '../tasks/useDailyTasks';
import { useTheme } from '../theme/useTheme';
import { isReduceMotion } from '../a11y/reduceMotion';
import { useAccountToday } from '../time/useAccountToday';
import type { MoreStackParamList } from '../../navigation/types';
import { fonts } from '../../config/fonts';
import { FORM_MAX_WIDTH, useLayout } from '../../components/layout';

/** Where an action sends the user inside the Sections stack. */
export type QuickAddTarget =
  | { screen: 'Fuel'; params?: MoreStackParamList['Fuel'] }
  | { screen: 'TasksHome'; params?: MoreStackParamList['TasksHome'] }
  | { screen: 'NoteCreate' | 'MaterialCreate' | 'Finance' };

type QuickAddSheetProps = {
  visible: boolean;
  /** Open with the task form already unfolded (Home's "Task" shortcut). */
  startWithTask?: boolean;
  onClose: () => void;
  onOpen: (target: QuickAddTarget) => void;
};

type Action = {
  key: string;
  icon: AppIconName;
  title: string;
  hint?: string;
  onPress: () => void;
};

/**
 * Center "+" of the bottom bar: the things people add most, one tap away. Only actions for
 * enabled modules are shown. A task is added right here; water is logged instantly; the rest
 * open their form.
 */
export function QuickAddSheet(props: QuickAddSheetProps) {
  return (
    <Modal
      visible={props.visible}
      animationType="fade"
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={props.onClose}
    >
      <SafeAreaProvider>
        <QuickAddBody {...props} />
      </SafeAreaProvider>
    </Modal>
  );
}

function QuickAddBody({ visible, startWithTask = false, onClose, onOpen }: QuickAddSheetProps) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const { isTablet } = useLayout();
  const { today } = useAccountToday();
  const showTasks = userHasModule(user, 'tasks');
  const showNutrition = userHasModule(user, 'nutrition');
  const createTask = useCreateTask();
  const [taskOpen, setTaskOpen] = useState(startWithTask);
  const [thoughtOpen, setThoughtOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [minutes, setMinutes] = useState('30');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // The Modal mounts the body on open: slide the sheet up from below while the backdrop fades in.
  const rise = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(rise, {
      toValue: 1,
      duration: 380,
      easing: Easing.bezier(0.22, 1, 0.36, 1),
      useNativeDriver: true,
    }).start();
  }, [rise]);

  // Start clean each time the sheet opens (adjusted during render).
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setThoughtOpen(false);
      setTaskOpen(startWithTask);
      setTitle('');
      setMinutes('30');
      setMessage(null);
      setError(null);
    }
  }

  const bottom = Math.max(insets.bottom, 12);
  const top = Math.max(insets.top, Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) : 0);

  // A transparent Modal is not resized for the keyboard (Android): lift the sheet by its height.
  const [keyboard, setKeyboard] = useState(0);
  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const show = Keyboard.addListener(showEvent, (event) => {
      LayoutAnimation.configureNext(LayoutAnimation.create(220, 'easeInEaseOut', 'opacity'));
      // Edge-to-edge Android reports the keyboard without the system navigation bar under it, so
      // the sheet ended a bar's height too low; measure from the keyboard's real top edge instead.
      const fromTop = Dimensions.get('screen').height - event.endCoordinates.screenY;
      // iPad: a floating or split keyboard, or a hardware keyboard's slim bar, covers only part of
      // the window (or none of it): lift the sheet by what really overlaps the window.
      const iPadOverlap = Math.max(0, Dimensions.get('window').height - event.endCoordinates.screenY);
      setKeyboard(
        Platform.OS === 'android'
          ? Math.max(event.endCoordinates.height, fromTop)
          : Platform.OS === 'ios' && Platform.isPad
            ? iPadOverlap
            : event.endCoordinates.height,
      );
    });
    const hide = Keyboard.addListener(hideEvent, () => {
      LayoutAnimation.configureNext(LayoutAnimation.create(220, 'easeInEaseOut', 'opacity'));
      setKeyboard(0);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const go = (target: QuickAddTarget) => {
    onClose();
    onOpen(target);
  };

  const onAddTask = async () => {
    setError(null);
    const value = Number(minutes);
    if (!title.trim()) {
      setError(t('tasks.errors.title'));
      return;
    }
    if (!Number.isFinite(value) || value < 1) {
      setError(t('tasks.errors.minutes'));
      return;
    }
    try {
      await createTask.mutateAsync({ title: title.trim(), minutes: Math.round(value), date: today });
      setTitle('');
      setMinutes('30');
      if (!isReduceMotion()) LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setTaskOpen(false);
      setMessage(t('quickAdd.taskDone'));
    } catch (caught) {
      setError(mapAuthError(caught, t));
    }
  };

  const actions: Action[] = [];
  if (showTasks) {
    actions.push({
      key: 'task',
      icon: 'checkbox-outline',
      title: t('quickAdd.task'),
      onPress: () => {
        // The form unfolds smoothly instead of popping in.
        LayoutAnimation.configureNext(LayoutAnimation.create(260, 'easeInEaseOut', 'opacity'));
        setTaskOpen((open) => !open);
      },
    });
  }
  if (showNutrition) {
    // One way into the section; meals, water, the photo scan, weight and steps are all inside it.
    actions.push({ key: 'nutrition', icon: 'restaurant-outline', title: t('quickAdd.nutrition'), onPress: () => go({ screen: 'Fuel' }) });
  }
  if (userHasModule(user, 'notes')) {
    actions.push({
      key: 'thought',
      icon: 'chatbubble-ellipses-outline',
      title: t('quickAdd.thought'),
      onPress: () => {
        LayoutAnimation.configureNext(LayoutAnimation.create(260, 'easeInEaseOut', 'opacity'));
        setThoughtOpen(true);
      },
    });
    actions.push({ key: 'note', icon: 'document-text-outline', title: t('quickAdd.note'), onPress: () => go({ screen: 'NoteCreate' }) });
  }
  if (userHasModule(user, 'review')) {
    actions.push({ key: 'material', icon: 'school-outline', title: t('quickAdd.material'), onPress: () => go({ screen: 'MaterialCreate' }) });
  }
  if (userHasModule(user, 'finance')) {
    actions.push({ key: 'expense', icon: 'wallet-outline', title: t('quickAdd.expense'), onPress: () => go({ screen: 'Finance' }) });
  }

  // While typing, the card sits at the top of the screen: the keyboard can never cover it, even
  // where its height is not reported (Android Modal windows, iPad floating keyboards). Without a
  // form it stays at the bottom, by the "+" that opened it.
  const typing = taskOpen || thoughtOpen;

  return (
    // A floating card: kept off the screen edges and above the system bar / keyboard.
    <View
      style={[
        styles.backdrop,
        isTablet && styles.backdropTablet,
        typing && styles.backdropTyping,
        { paddingTop: top + 12, paddingBottom: keyboard > 0 ? keyboard + 16 : bottom + 12 },
      ]}
    >
      <Pressable accessibilityRole="button" accessibilityLabel={t('common.close')} style={StyleSheet.absoluteFill} onPress={onClose} />
      <Animated.View
        style={[
          styles.sheet,
          isTablet && styles.sheetTablet,
          { backgroundColor: colors.bg, borderColor: colors.line, shadowColor: '#000' },
          {
            opacity: rise,
            transform: [
              { translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [isReduceMotion() ? 0 : 360, 0] }) },
              { scale: rise.interpolate({ inputRange: [0, 1], outputRange: [isReduceMotion() ? 1 : 0.96, 1] }) },
            ],
          },
        ]}
      >
        <CardSheen glow={0.1} radius={SHEET_RADIUS} />
        <View style={styles.head}>
          {taskOpen || thoughtOpen ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.back')}
              hitSlop={8}
              onPress={() => {
                LayoutAnimation.configureNext(LayoutAnimation.create(260, 'easeInEaseOut', 'opacity'));
                setTaskOpen(false);
                setThoughtOpen(false);
              }}
              style={[styles.close, { backgroundColor: `${colors.panel}e6`, borderColor: colors.line }]}
            >
              <AppIcon name="chevron-back" color={colors.ink} size={20} />
            </Pressable>
          ) : null}
          <View style={styles.headCopy}>
            <Text style={[styles.eyebrow, { color: colors.brand }]}>Mindkeep</Text>
            <Text style={[styles.title, { color: colors.ink }]}>{t('quickAdd.title')}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
            hitSlop={8}
            onPress={onClose}
            style={[styles.close, { backgroundColor: `${colors.panel}e6`, borderColor: colors.line }]}
          >
            <AppIcon name="close" color={colors.ink} size={20} />
          </Pressable>
        </View>

        {/* A short screen with the keyboard up: the form scrolls inside the card. */}
        <ScrollView
          style={styles.body}
          contentContainerStyle={styles.bodyContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
        {/* The task form takes the tiles' place, so the card never grows past the keyboard. */}
        {taskOpen || thoughtOpen ? null : (
          <View style={styles.grid}>
            {actions.map((action) => (
              <Pressable
                key={action.key}
                accessibilityRole="button"
                onPress={action.onPress}
                style={({ pressed }) => [
                  styles.tile,
                  { backgroundColor: colors.panel },
                  pressed && { transform: [{ scale: 0.97 }] },
                ]}
              >
                {({ pressed }) => (
                  <>
                    <CardSheen glow={pressed ? 0.34 : 0.16} radius={TILE_RADIUS} />
                    <View style={styles.tileTop}>
                      <GradientIcon name={action.icon} size={40} />
                      <View style={[styles.tileArrow, { borderColor: colors.line }]}>
                        <View style={styles.tileArrowIcon}>
                          <AppIcon name="arrow-forward" color={pressed ? colors.brand : colors.muted} size={13} />
                        </View>
                      </View>
                    </View>
                    <View style={styles.tileCopy}>
                      <Text style={[styles.tileTitle, { color: colors.ink }]} numberOfLines={1}>
                        {action.title}
                      </Text>
                      <Text
                        style={[styles.tileHint, { color: action.key === 'water' ? colors.brand : colors.muted }]}
                        numberOfLines={1}
                      >
                        {action.hint ?? t(`quickAdd.hints.${action.key}`)}
                      </Text>
                    </View>
                  </>
                )}
              </Pressable>
            ))}
          </View>
        )}

        {taskOpen ? (
          <TaskComposer
            title={title}
            onTitle={setTitle}
            minutes={minutes}
            onMinutes={setMinutes}
            dateLabel={formatDateLong(today, (i18n.resolvedLanguage ?? 'en').slice(0, 2) as AppLanguage)}
            pending={createTask.isPending}
            onSubmit={() => void onAddTask()}
            // The Tasks screen's bulk tools, one tap from here.
            onTool={(tool) => go({ screen: 'TasksHome', params: { open: tool, at: Date.now() } })}
          />
        ) : null}

        {thoughtOpen ? (
          <ThoughtComposer
            autoFocus
            onSaved={() => {
              setThoughtOpen(false);
              setMessage(t('notes.thought.saved'));
            }}
          />
        ) : null}

        {message ? <QuickAddToast text={message} tone="ok" /> : null}
        {error ? <QuickAddToast text={error} tone="error" /> : null}
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(3,8,6,0.7)', flex: 1, justifyContent: 'flex-end', paddingHorizontal: 12 },
  // Tablets: a card in the lower middle of the screen instead of one spanning the width.
  backdropTablet: { alignItems: 'center', paddingHorizontal: 24 },
  backdropTyping: { justifyContent: 'flex-start' },
  sheetTablet: { maxWidth: FORM_MAX_WIDTH + 40, width: '100%' },
  // The card never grows past the space between the top bar and the keyboard; the body scrolls.
  body: { flexGrow: 0, flexShrink: 1 },
  bodyContent: { gap: 16 },
  sheet: {
    flexShrink: 1,
    borderRadius: SHEET_RADIUS,
    borderWidth: 1,
    elevation: 24,
    gap: 16,
    overflow: 'hidden',
    padding: 18,
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.3,
    shadowRadius: 32,
  },
  head: { alignItems: 'center', flexDirection: 'row', gap: 12, minHeight: 48 },
  headCopy: { flex: 1 },
  eyebrow: { fontFamily: fonts.display, fontSize: 11, letterSpacing: 2.4, textTransform: 'uppercase' },
  title: { fontFamily: fonts.display, fontSize: 22, letterSpacing: -0.3, marginTop: 4 },
  close: { alignItems: 'center', borderRadius: 14, borderWidth: 1, height: 42, justifyContent: 'center', width: 42 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: {
    borderRadius: TILE_RADIUS,
    flexBasis: '47%',
    flexGrow: 1,
    minHeight: 112,
    overflow: 'hidden',
    padding: 14,
  },
  tileTop: { alignItems: 'flex-start', flexDirection: 'row', justifyContent: 'space-between' },
  tileArrow: { alignItems: 'center', borderRadius: 999, borderWidth: 1, height: 26, justifyContent: 'center', width: 26 },
  // Diagonal "open" arrow, like the site's external-link hints.
  tileArrowIcon: { transform: [{ rotate: '-45deg' }] },
  tileCopy: { gap: 3, marginTop: 14 },
  tileTitle: { fontSize: 14, fontFamily: fonts.bold },
  tileHint: { fontSize: 12, fontFamily: fonts.medium },
});
