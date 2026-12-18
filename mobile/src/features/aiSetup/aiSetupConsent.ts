import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert } from 'react-native';

/**
 * AI setup sends what the person wrote (and the answers) through our server to Google Gemini.
 * App Store guideline 5.1.2(i): name the third-party AI and get permission before the first
 * transfer. Same pattern as the food/receipt scans (features/scan/aiScanConsent.ts), its own key
 * because it sends different data. "Cancel" sends nothing and asks again next time.
 */
const CONSENT_KEY = 'mindkeep.aiSetupConsent.v1';

let granted = false;

type Translate = (key: string) => string;

export async function ensureAiSetupConsent(t: Translate): Promise<boolean> {
  if (granted) return true;
  try {
    if ((await AsyncStorage.getItem(CONSENT_KEY)) === '1') {
      granted = true;
      return true;
    }
  } catch {
    // Storage unavailable: fall through and ask.
  }
  return new Promise((resolve) => {
    let answered = false;
    const answer = (value: boolean) => {
      if (answered) return;
      answered = true;
      resolve(value);
    };
    Alert.alert(
      t('aiSetup.consent.title'),
      t('aiSetup.consent.body'),
      [
        { text: t('common.cancel'), style: 'cancel', onPress: () => answer(false) },
        {
          text: t('aiSetup.consent.allow'),
          onPress: () => {
            granted = true;
            void AsyncStorage.setItem(CONSENT_KEY, '1').catch(() => undefined);
            answer(true);
          },
        },
      ],
      { cancelable: true, onDismiss: () => answer(false) },
    );
  });
}
