import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { PullRefreshControl } from '../../components/PullRefreshControl';
import { SectionScrollView } from '../../components/SectionScrollView';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { AppButton, Badge, ChoiceChip } from '../../components/ui';
import { useCategories } from '../../features/categories/useCategories';
import { useMaterials } from '../../features/materials/useMaterials';
import { useRefreshOnFocus } from '../../features/sync/useRefreshOnFocus';
import { ReviewTabs } from '../../features/reminders/ReviewTabs';
import { ReviewTrail } from '../../features/reminders/ReviewTrail';
import { stepsFromReminders } from '../../features/reminders/reviewTrailSteps';
import { useTheme } from '../../features/theme/useTheme';
import type { AppLanguage } from '../../i18n';
import type { ReviewStackParamList } from '../../navigation/types';
import type { MaterialStatus } from '../../types/material';
import { previewContent } from '../../utils/contentBlocks';
import { formatDate } from '../../utils/date';
import { fonts } from '../../config/fonts';

export function MaterialsScreen() {
  const { t, i18n } = useTranslation();
  useRefreshOnFocus('materials', 'categories');
  const { colors } = useTheme();
  const language = (i18n.resolvedLanguage ?? 'en').slice(0, 2) as AppLanguage;
  const navigation = useNavigation<NativeStackNavigationProp<ReviewStackParamList>>();
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [status, setStatus] = useState<MaterialStatus | ''>('ACTIVE');
  const { data: categories = [] } = useCategories();
  const materialsQuery = useMaterials({
    search: debounced || undefined,
    categoryId: categoryId || undefined,
    status: status || undefined,
  });

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const materials = materialsQuery.data ?? [];

  return (
    <SectionScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <PullRefreshControl
          busy={materialsQuery.isRefetching && !materialsQuery.isLoading}
          onRefresh={() => void materialsQuery.refetch()}
          tintColor={colors.brand}
        />
      }
    >
      <ReviewTabs active="Materials" />
      <Text style={[styles.subtitle, { color: colors.muted }]}>{t('materials.subtitle')}</Text>
      <AppButton icon="add" label={t('materials.create')} onPress={() => navigation.navigate('MaterialCreate')} />

      <TextInput
        placeholder={t('materials.filters.search')}
        placeholderTextColor={colors.muted}
        style={[
          styles.input,
          { backgroundColor: colors.panel, borderColor: colors.line, color: colors.ink },
        ]}
        value={search}
        onChangeText={setSearch}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <FilterChip
          label={t('materials.filters.allCategories')}
          active={!categoryId}
          onPress={() => setCategoryId('')}
        />
        {categories.map((category) => (
          <FilterChip
            key={category.id}
            label={category.name}
            active={categoryId === category.id}
            onPress={() => setCategoryId(category.id)}
          />
        ))}
      </ScrollView>

      <View style={styles.chips}>
        <FilterChip
          label={t('materials.filters.allStatuses')}
          active={status === ''}
          onPress={() => setStatus('')}
        />
        <FilterChip
          label={t('materials.status.ACTIVE')}
          active={status === 'ACTIVE'}
          onPress={() => setStatus('ACTIVE')}
        />
        <FilterChip
          label={t('materials.status.ARCHIVED')}
          active={status === 'ARCHIVED'}
          onPress={() => setStatus('ARCHIVED')}
        />
      </View>

      {materialsQuery.isLoading ? <ActivityIndicator color={colors.brand} /> : null}
      {materialsQuery.isError ? (
        <Text style={{ color: colors.danger }}>{t('auth.errors.generic')}</Text>
      ) : null}
      {!materialsQuery.isLoading && !materialsQuery.isError && materials.length === 0 ? (
        <Text style={[styles.empty, { color: colors.muted }]}>{t('materials.emptyDescription')}</Text>
      ) : null}

      {materials.map((material) => (
        <Pressable accessibilityRole="button"
          key={material.id}
          onPress={() => navigation.navigate('MaterialDetail', { id: material.id })}
          style={[styles.card, { backgroundColor: colors.panel, borderColor: colors.line }]}
        >
          <View style={styles.cardHead}>
            <Text style={[styles.category, { color: colors.muted }]} numberOfLines={1}>
              {material.category?.name ?? t('materials.fields.noCategory')}
            </Text>
            {material.status === 'ARCHIVED' ? (
              <Badge tone="neutral" label={t('materials.status.ARCHIVED')} />
            ) : null}
          </View>
          <Text style={[styles.cardTitle, { color: colors.ink }]} numberOfLines={2}>
            {material.title}
          </Text>
          {previewContent(material.content) ? (
            <Text style={[styles.preview, { color: colors.muted }]} numberOfLines={2}>
              {previewContent(material.content).replaceAll('**', '').trim()}
            </Text>
          ) : material.content?.trim() ? (
            <Text style={[styles.preview, { color: colors.muted }]} numberOfLines={2}>
              {t('materials.fields.codeBlock')}
            </Text>
          ) : null}
          <View style={styles.cardFoot}>
            <View style={styles.flex}>
              <Text style={[styles.meta, { color: colors.muted }]}>{t('materials.nextReview')}</Text>
              <Text style={[styles.next, { color: colors.ink }]}>
                {material.nextReviewAt ? formatDate(material.nextReviewAt, language) : '—'}
              </Text>
              <Text style={[styles.meta, { color: colors.muted }]}>
                {t('materials.learnedAt')}: {formatDate(material.learnedAt, language)}
              </Text>
            </View>
            <ReviewTrail steps={stepsFromReminders(material.reminders)} />
          </View>
        </Pressable>
      ))}
    </SectionScrollView>
  );
}

function FilterChip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return <ChoiceChip label={label} selected={active} onPress={onPress} />;
}

const styles = StyleSheet.create({
  content: { gap: 12, padding: 20, paddingBottom: 40 },
  subtitle: { fontFamily: fonts.regular, fontSize: 14 },
  input: {
    borderRadius: 14,
    borderWidth: 1,
    fontFamily: fonts.regular,
    fontSize: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  empty: { fontFamily: fonts.regular, fontSize: 14 },
  card: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 18,
  },
  flex: { flex: 1 },
  cardHead: { alignItems: 'center', flexDirection: 'row', gap: 8, justifyContent: 'space-between', minHeight: 24 },
  category: { flex: 1, fontFamily: fonts.semibold, fontSize: 12.5 },
  cardTitle: { fontFamily: fonts.bold, fontSize: 17.5, letterSpacing: -0.2, lineHeight: 23, marginTop: 4 },
  preview: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, marginTop: 6 },
  cardFoot: { alignItems: 'flex-end', flexDirection: 'row', gap: 12, marginTop: 16 },
  next: { fontFamily: fonts.semibold, fontSize: 14.5, marginBottom: 3, marginTop: 1 },
  meta: { fontFamily: fonts.regular, fontSize: 12.5 },
});
