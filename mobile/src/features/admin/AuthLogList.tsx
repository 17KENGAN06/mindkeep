import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { AdminAuditEvent } from '../../api/admin';
import { fonts } from '../../config/fonts';
import { useTheme } from '../theme/useTheme';
import type { AppLanguage } from '../../i18n';
import { formatDate } from '../../utils/date';
import { groupAuthAttempts, type AuthAttempt, type AuthLogEntry } from './authAttempts';
import { clampPage, Pager } from './Pager';

type LogFilter = 'users' | 'test' | 'problems' | 'all';
const FILTERS: LogFilter[] = ['users', 'test', 'problems', 'all'];
const PAGE_SIZE = 10;

const audienceOf = (entry: AuthLogEntry) =>
  entry.kind === 'attempt' ? entry.audience : entry.event.audience;
const isTest = (entry: AuthLogEntry) => {
  const audience = audienceOf(entry);
  return audience === 'review' || audience === 'team';
};

function matches(entry: AuthLogEntry, filter: LogFilter): boolean {
  switch (filter) {
    case 'users':
      return !isTest(entry);
    case 'test':
      return isTest(entry);
    // Attempts that did not end in a sign-in; other events (password changed…) are never problems.
    case 'problems':
      return entry.kind === 'attempt' && entry.outcome !== 'success';
    default:
      return true;
  }
}

/** Sign-in log in the admin screen, as on the site: one row per attempt, ten a page. */
export function AuthLogList({ events }: { events: AdminAuditEvent[] }) {
  const { t, i18n } = useTranslation();
  const language = (i18n.resolvedLanguage ?? 'en') as AppLanguage;
  const { colors } = useTheme();
  const [filter, setFilter] = useState<LogFilter>('users');
  const [open, setOpen] = useState<string | null>(null);
  const [page, setPage] = useState(0);

  const entries = useMemo(() => groupAuthAttempts(events), [events]);
  const matching = entries.filter((entry) => matches(entry, filter));
  const current = clampPage(page, PAGE_SIZE, matching.length);
  const shown = matching.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE);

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

  const outcomeLabel = (attempt: AuthAttempt) =>
    t(
      attempt.outcome === 'success' && attempt.method === 'register'
        ? 'admin.auditOutcomes.registered'
        : `admin.auditOutcomes.${attempt.outcome}`,
    );
  const toneOf = (attempt: AuthAttempt) =>
    attempt.outcome === 'success'
      ? colors.brand
      : attempt.outcome === 'failed'
        ? colors.danger
        : colors.muted;

  /** Why it failed, what was left undone, earlier failed tries, notes. */
  const attemptDetails = (attempt: AuthAttempt): string[] => {
    const lines: (string | null)[] = [];
    if (attempt.outcome === 'failed') lines.push(reasonLabel(attempt.reason));
    if (attempt.outcome === 'unfinished') lines.push(t(`admin.auditUnfinished.${attempt.method}`));
    if (attempt.outcome === 'success' && attempt.failures > 0) {
      lines.push(
        t('admin.auditFailuresBefore', {
          n: attempt.failures,
          reason: reasonLabel(attempt.reason) ?? '',
        }),
      );
    } else if (attempt.outcome === 'failed' && attempt.failures > 1) {
      lines.push(t('admin.auditFailedTimes', { n: attempt.failures }));
    }
    lines.push(reasonLabel(attempt.note));
    return lines.filter((line): line is string => Boolean(line));
  };

  const row = (entry: AuthLogEntry) => {
    const attempt = entry.kind === 'attempt' ? entry : null;
    const actor = entry.kind === 'attempt' ? entry.actor : entry.event.actor;
    const client = entry.kind === 'attempt' ? entry.client : entry.event.client;
    const tone = attempt ? toneOf(attempt) : colors.muted;
    const expanded = open === entry.id;
    const meta = [
      attempt ? t(`admin.auditMethods.${attempt.method}`) : null,
      clientLabel(client),
      `${formatDate(entry.endedAt, language)}, ${time(entry.endedAt)}`,
    ].filter(Boolean);
    return (
      <View key={entry.id} style={styles.row}>
        <View style={[styles.dot, { backgroundColor: tone }]} />
        <View style={styles.copy}>
          <Text style={[styles.text, { color: colors.ink }]}>
            <Text style={styles.name}>{actor?.name ?? t('admin.auditAnonymous')}</Text>
            {actor?.email ? (
              <Text style={{ color: colors.muted }}> ({actor.email})</Text>
            ) : attempt?.emailDomain ? (
              <Text style={{ color: colors.muted }}> (…@{attempt.emailDomain})</Text>
            ) : null}
            {isTest(entry) ? (
              <Text style={[styles.name, { color: colors.muted }]}>
                {' · '}
                {t(`admin.audience.${audienceOf(entry)}`)}
              </Text>
            ) : null}
          </Text>
          <Text style={[styles.text, styles.name, { color: tone }]}>
            {attempt
              ? outcomeLabel(attempt)
              : entry.kind === 'other'
                ? t(`admin.auditActions.${entry.event.action}`)
                : null}
          </Text>
          {attempt
            ? attemptDetails(attempt).map((line) => (
                <Text
                  key={line}
                  style={[
                    styles.small,
                    { color: attempt.outcome === 'failed' ? colors.danger : colors.muted },
                  ]}
                >
                  {line}
                </Text>
              ))
            : null}
          <Text style={[styles.small, { color: colors.muted }]}>{meta.join(' · ')}</Text>
          {attempt && attempt.events.length > 1 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded }}
              hitSlop={8}
              onPress={() => setOpen(expanded ? null : entry.id)}
              style={styles.steps}
            >
              <Text style={[styles.small, styles.name, { color: colors.brand }]}>
                {t('admin.auditSteps', { n: attempt.events.length })}
              </Text>
            </Pressable>
          ) : null}
          {attempt && expanded
            ? attempt.events.map((event) => (
                <Text key={event.id} style={[styles.small, { color: colors.muted }]}>
                  {time(event.createdAt)} · {t(`admin.auditActions.${event.action}`)}
                  {event.reason ? ` · ${reasonLabel(event.reason)}` : ''}
                </Text>
              ))
            : null}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.filters}>
        {FILTERS.map((value) => {
          const active = filter === value;
          return (
            <Pressable
              key={value}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => {
                setFilter(value);
                setPage(0);
              }}
              style={[
                styles.chip,
                {
                  borderColor: active ? colors.ink : colors.line,
                  backgroundColor: active ? colors.ink : 'transparent',
                },
              ]}
            >
              <Text style={[styles.chipText, { color: active ? colors.panel : colors.muted }]}>
                {t(`admin.auditFilters.${value}`)}{' '}
                {entries.filter((entry) => matches(entry, value)).length}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {shown.length === 0 ? (
        <Text style={[styles.text, { color: colors.muted }]}>{t('admin.auditEmpty')}</Text>
      ) : (
        <>
          <View style={styles.list}>{shown.map(row)}</View>
          <Pager page={current} pageSize={PAGE_SIZE} total={matching.length} onChange={setPage} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 14 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderRadius: 999, borderWidth: 1, justifyContent: 'center', minHeight: 36, paddingHorizontal: 12 },
  chipText: { fontFamily: fonts.semibold, fontSize: 12.5 },
  list: { gap: 16 },
  row: { flexDirection: 'row', gap: 10 },
  dot: { borderRadius: 4, height: 8, marginTop: 6, width: 8 },
  copy: { flex: 1, gap: 2, minWidth: 0 },
  name: { fontFamily: fonts.semibold },
  text: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 19 },
  small: { fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 17 },
  steps: { alignSelf: 'flex-start', paddingVertical: 4 },
});
