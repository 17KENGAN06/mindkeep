import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { AdminAuditAction, AdminAuditEvent } from '../../api/admin';
import { fonts } from '../../config/fonts';
import { useTheme } from '../theme/useTheme';
import type { AppLanguage } from '../../i18n';
import { formatDate } from '../../utils/date';

const FAILED: ReadonlySet<AdminAuditAction> = new Set([
  'LOGIN_FAILURE',
  'REGISTER_FAILED',
  'GOOGLE_LOGIN_FAILED',
  'APPLE_LOGIN_FAILED',
]);
/** A step that should be followed by another one (code typed in, email confirmed, Google back). */
const HALFWAY: ReadonlySet<AdminAuditAction> = new Set([
  'LOGIN_CODE_SENT',
  'REGISTER_STARTED',
  'GOOGLE_STARTED',
]);
const AMBER = '#f59e0b';
const GREEN = '#10b981';

/** Sign-in log in the admin screen, same content as the site's: who, what, why, which app, when. */
export function AuthLogList({ events }: { events: AdminAuditEvent[] }) {
  const { t, i18n } = useTranslation();
  const language = (i18n.resolvedLanguage ?? 'en') as AppLanguage;
  const { colors } = useTheme();
  const [problemsOnly, setProblemsOnly] = useState(false);

  const shown = problemsOnly ? events.filter((event) => FAILED.has(event.action)) : events;

  const clientLabel = (client: string | null | undefined): string | null => {
    if (!client) return null;
    const ios = /^ios:(\d+)$/.exec(client);
    if (ios) return t('admin.auditClients.ios', { build: ios[1] });
    return t(`admin.auditClients.${client}`, { defaultValue: client });
  };
  const reasonLabel = (reason: string | null | undefined): string | null =>
    reason ? t(`admin.auditReasons.${reason}`, { defaultValue: reason }) : null;
  const time = (value: string) => {
    const date = new Date(value);
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  };
  const tone = (action: AdminAuditAction) =>
    FAILED.has(action) ? colors.danger : HALFWAY.has(action) ? AMBER : GREEN;

  return (
    <View style={styles.wrap}>
      <View style={styles.filters}>
        {[false, true].map((value) => {
          const active = problemsOnly === value;
          return (
            <Pressable
              key={String(value)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setProblemsOnly(value)}
              style={[
                styles.chip,
                { borderColor: active ? colors.ink : colors.line, backgroundColor: active ? colors.ink : 'transparent' },
              ]}
            >
              <Text style={[styles.chipText, { color: active ? colors.panel : colors.muted }]}>
                {value ? t('admin.auditFilterProblems') : t('admin.auditFilterAll')}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {shown.length === 0 ? (
        <Text style={[styles.text, { color: colors.muted }]}>{t('admin.auditEmpty')}</Text>
      ) : (
        <View style={[styles.card, { backgroundColor: colors.panel, borderColor: colors.line }]}>
          {shown.map((event) => {
            const details = [
              reasonLabel(event.reason),
              clientLabel(event.client),
              event.emailDomain ? `@${event.emailDomain}` : null,
            ].filter(Boolean);
            return (
              <View key={event.id} style={styles.row}>
                <View style={[styles.dot, { backgroundColor: tone(event.action) }]} />
                <View style={styles.copy}>
                  <Text style={[styles.text, { color: colors.ink }]}>
                    <Text style={styles.name}>{event.actor?.name ?? t('admin.auditAnonymous')}</Text>
                    {event.actor?.email ? (
                      <Text style={{ color: colors.muted }}> ({event.actor.email})</Text>
                    ) : null}
                    <Text style={{ color: colors.muted }}> · {t(`admin.auditActions.${event.action}`)}</Text>
                  </Text>
                  {details.length > 0 ? (
                    <Text
                      style={[
                        styles.small,
                        { color: FAILED.has(event.action) ? colors.danger : colors.muted },
                      ]}
                    >
                      {details.join(' · ')}
                    </Text>
                  ) : null}
                  <Text style={[styles.small, { color: colors.muted }]}>
                    {formatDate(event.createdAt, language)}, {time(event.createdAt)}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  filters: { flexDirection: 'row', gap: 8 },
  chip: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6 },
  chipText: { fontFamily: fonts.semibold, fontSize: 12 },
  card: { borderRadius: 16, borderWidth: 1, gap: 12, padding: 14 },
  row: { flexDirection: 'row', gap: 10 },
  dot: { borderRadius: 4, height: 8, marginTop: 6, width: 8 },
  copy: { flex: 1, gap: 2, minWidth: 0 },
  name: { fontFamily: fonts.semibold },
  text: { fontFamily: fonts.regular, fontSize: 13 },
  small: { fontFamily: fonts.regular, fontSize: 12 },
});
