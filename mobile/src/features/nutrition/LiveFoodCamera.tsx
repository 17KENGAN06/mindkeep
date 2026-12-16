import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../components/AppIcon';
import { AppButton } from '../../components/ui';
import { fonts } from '../../config/fonts';
import { useTheme } from '../theme/useTheme';
import type { PickedPhoto } from './compressMealPhoto';

const RADIUS = 34;
const CORNER = 34;

type LiveFoodCameraProps = {
  /** Paused while estimating, so the preview does not run under the spinner. */
  disabled?: boolean;
  /** The estimate is on its way: the frame says so instead of showing a frozen preview. */
  analyzing?: boolean;
  /** Photos already added; shown on the frame so a shot never seems lost. */
  count?: number;
  onCapture: (photo: PickedPhoto) => void;
};

/**
 * The meal scan's live camera, like modern food apps: the preview sits in a rounded frame inside
 * the scan sheet, so the MindKeep screen (note, photos, buttons) stays around it. One tap on the
 * shutter adds the photo to the estimate.
 */
export function LiveFoodCamera({ disabled = false, analyzing = false, count = 0, onCapture }: LiveFoodCameraProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  // "Photo added" toast on the frame after each shot: the thumbnails sit below, out of sight.
  const [addedAt, setAddedAt] = useState(0);

  useEffect(() => {
    if (!addedAt) return;
    const timer = setTimeout(() => setAddedAt(0), 1800);
    return () => clearTimeout(timer);
  }, [addedAt]);

  if (!permission) {
    return (
      <View style={[styles.frame, styles.center, { backgroundColor: colors.panel, borderColor: colors.line }]}>
        <ActivityIndicator color={colors.brand} />
      </View>
    );
  }

  if (!permission.granted || failed) {
    // Not asked yet: one tap asks. Refused for good: the system settings are the only way back.
    const blocked = !permission.canAskAgain || failed;
    return (
      <View style={[styles.frame, styles.center, styles.ask, { backgroundColor: colors.panel, borderColor: colors.line }]}>
        <View style={[styles.askIcon, { backgroundColor: `${colors.brand}1f` }]}>
          <AppIcon name="camera-outline" color={colors.brand} size={26} />
        </View>
        <Text style={[styles.askText, { color: colors.muted }]}>
          {blocked ? t('fuel.scan.cameraDenied') : t('fuel.scan.liveAllowHint')}
        </Text>
        <AppButton
          variant="secondary"
          label={blocked ? t('fuel.scan.liveSettings') : t('fuel.scan.liveAllow')}
          onPress={() => (blocked ? void Linking.openSettings() : void requestPermission())}
        />
      </View>
    );
  }

  const shoot = async () => {
    if (!camera.current || !ready || busy || disabled) return;
    setBusy(true);
    try {
      const picture = await camera.current.takePictureAsync({ quality: 0.8, skipProcessing: false });
      if (picture?.uri) {
        onCapture({ uri: picture.uri, width: picture.width, height: picture.height });
        setAddedAt(Date.now());
      }
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <View style={[styles.frame, { backgroundColor: '#000', borderColor: `${colors.brand}55` }]}>
        <CameraView
          ref={camera}
          style={StyleSheet.absoluteFill}
          facing="back"
          active={!disabled}
          animateShutter
          onCameraReady={() => setReady(true)}
          onMountError={() => setFailed(true)}
        />
        {/* Brand-green corner marks: where to put the plate. */}
        <View pointerEvents="none" style={styles.overlay}>
          <View style={[styles.corner, styles.topLeft, { borderColor: colors.brand }]} />
          <View style={[styles.corner, styles.topRight, { borderColor: colors.brand }]} />
          <View style={[styles.corner, styles.bottomLeft, { borderColor: colors.brand }]} />
          <View style={[styles.corner, styles.bottomRight, { borderColor: colors.brand }]} />
          <View style={styles.aim}>
            <Text style={styles.aimText}>{t('fuel.scan.liveAim')}</Text>
          </View>
        </View>
        {!ready && !analyzing ? (
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center]}>
            <ActivityIndicator color="#ffffff" />
          </View>
        ) : null}
        {count > 0 && !analyzing ? (
          <View pointerEvents="none" style={[styles.counter, { backgroundColor: colors.brand }]}>
            <AppIcon name="images-outline" color={colors.onBrand} size={14} />
            <Text style={[styles.counterText, { color: colors.onBrand }]}>
              {t('fuel.scan.prepareCount', { count })}
            </Text>
          </View>
        ) : null}
        {addedAt > 0 && !analyzing ? (
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center]}>
            <View style={styles.toast}>
              <View style={[styles.toastIcon, { backgroundColor: colors.brand }]}>
                <AppIcon name="checkmark" color={colors.onBrand} size={14} />
              </View>
              <Text style={styles.toastText}>{t('fuel.scan.livePhotoAdded', { count })}</Text>
            </View>
          </View>
        ) : null}
        {analyzing ? (
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center, styles.analyzing]}>
            <ActivityIndicator color="#ffffff" size="large" />
            <Text style={styles.analyzingText}>{t('fuel.scan.analyzing')}</Text>
          </View>
        ) : null}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('fuel.scan.liveShutter')}
        disabled={!ready || busy || disabled}
        onPress={() => void shoot()}
        style={({ pressed }) => [
          styles.shutter,
          { borderColor: colors.brand },
          (pressed || busy) && styles.shutterPressed,
          (!ready || disabled) && styles.shutterOff,
        ]}
      >
        <View style={[styles.shutterInner, { backgroundColor: colors.brand }]}>
          {busy ? <ActivityIndicator color={colors.onBrand} /> : null}
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 14 },
  frame: {
    alignSelf: 'stretch',
    aspectRatio: 1,
    borderRadius: RADIUS,
    borderWidth: 1,
    maxHeight: 420,
    overflow: 'hidden',
  },
  center: { alignItems: 'center', justifyContent: 'center' },
  ask: { gap: 12, padding: 20 },
  askIcon: { alignItems: 'center', borderRadius: 999, height: 56, justifyContent: 'center', width: 56 },
  askText: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  overlay: { bottom: 18, left: 18, position: 'absolute', right: 18, top: 18 },
  corner: { height: CORNER, position: 'absolute', width: CORNER },
  topLeft: { borderLeftWidth: 3, borderTopLeftRadius: 18, borderTopWidth: 3, left: 0, top: 0 },
  topRight: { borderRightWidth: 3, borderTopRightRadius: 18, borderTopWidth: 3, right: 0, top: 0 },
  bottomLeft: { borderBottomLeftRadius: 18, borderBottomWidth: 3, borderLeftWidth: 3, bottom: 0, left: 0 },
  bottomRight: { borderBottomRightRadius: 18, borderBottomWidth: 3, borderRightWidth: 3, bottom: 0, right: 0 },
  aim: {
    alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: 999,
    bottom: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    position: 'absolute',
  },
  aimText: { color: '#ffffff', fontFamily: fonts.medium, fontSize: 13 },
  counter: {
    alignItems: 'center',
    borderRadius: 999,
    flexDirection: 'row',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    position: 'absolute',
    right: 14,
    top: 14,
  },
  counterText: { fontFamily: fonts.semibold, fontSize: 12 },
  toast: {
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.72)',
    borderRadius: 999,
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  toastIcon: { alignItems: 'center', borderRadius: 999, height: 22, justifyContent: 'center', width: 22 },
  toastText: { color: '#ffffff', fontFamily: fonts.semibold, fontSize: 14 },
  analyzing: { backgroundColor: 'rgba(0,0,0,0.6)', gap: 12 },
  analyzingText: { color: '#ffffff', fontFamily: fonts.semibold, fontSize: 15 },
  shutter: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 3,
    height: 74,
    justifyContent: 'center',
    width: 74,
  },
  shutterInner: { alignItems: 'center', borderRadius: 999, height: 58, justifyContent: 'center', width: 58 },
  shutterPressed: { transform: [{ scale: 0.94 }] },
  shutterOff: { opacity: 0.5 },
});
