import { useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Pressable,
  RefreshControl,
  type ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SectionScrollView } from '../../components/SectionScrollView';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../../api/client';
import { AppButton } from '../../components/ui';
import { AppIcon } from '../../components/AppIcon';
import { mapAuthError } from '../../features/auth/mapAuthError';
import {
  useCategories,
  useCreateCategory,
  useDeleteCategory,
  useUpdateCategory,
} from '../../features/categories/useCategories';
import { usePullToRefresh } from '../../features/sync/usePullToRefresh';
import { useRefreshOnFocus } from '../../features/sync/useRefreshOnFocus';
import { ReviewTabs } from '../../features/reminders/ReviewTabs';
import { useTheme } from '../../features/theme/useTheme';
import type { Category } from '../../types/category';
import { fonts } from '../../config/fonts';

export function CategoriesScreen() {
  const { t } = useTranslation();
  useRefreshOnFocus('categories');
  const { colors } = useTheme();
  const categoriesQuery = useCategories();
  const pull = usePullToRefresh(categoriesQuery);
  const createCategory = useCreateCategory();
  const updateCategory = useUpdateCategory();
  const deleteCategory = useDeleteCategory();
  const scrollRef = useRef<ScrollView>(null);
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<Category | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError(t('categories.errors.required'));
      return;
    }
    setError(null);
    try {
      if (editing) {
        await updateCategory.mutateAsync({ id: editing.id, payload: { name: trimmed } });
        setEditing(null);
      } else {
        await createCategory.mutateAsync({ name: trimmed });
      }
      setName('');
    } catch (caught) {
      setError(
        caught instanceof ApiError && caught.code === 'CATEGORY_NAME_TAKEN'
          ? t('categories.errors.nameTaken')
          : mapAuthError(caught, t),
      );
    }
  };

  const confirmDelete = (category: Category) => {
    Alert.alert(t('categories.deleteTitle'), t('categories.deleteDescription', { name: category.name }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          void deleteCategory.mutateAsync(category.id).catch(() => {
            setError(t('auth.errors.generic'));
          });
        },
      },
    ]);
  };

  const categories = categoriesQuery.data ?? [];

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.bg }]}
      behavior="padding"
    >
      <SectionScrollView
        ref={scrollRef}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} tintColor={colors.brand} />}
      >
        <ReviewTabs active="Categories" />
        <Text style={[styles.subtitle, { color: colors.muted }]}>{t('categories.subtitle')}</Text>
        <Text style={[styles.label, { color: colors.ink }]}>
          {editing ? t('categories.editTitle') : t('categories.createTitle')}
        </Text>
        <TextInput
          style={[
            styles.input,
            { backgroundColor: colors.panel, borderColor: colors.line, color: colors.ink },
          ]}
          value={name}
          onChangeText={setName}
          placeholder={t('categories.name')}
          placeholderTextColor={colors.muted}
        />
        {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
        <View style={styles.row}>
          {editing ? (
            <AppButton
              variant="secondary"
              label={t('common.cancel')}
              onPress={() => {
                setEditing(null);
                setName('');
                setError(null);
              }}
            />
          ) : null}
          <AppButton
            label={editing ? t('common.save') : t('categories.create')}
            loading={createCategory.isPending || updateCategory.isPending}
            onPress={() => void submit()}
          />
        </View>

        {categoriesQuery.isError ? (
          <Text style={{ color: colors.danger }}>{t('auth.errors.generic')}</Text>
        ) : null}
        {categories.length === 0 ? (
          // "No categories" only after a successful load, not when the request failed.
          categoriesQuery.isError ? null : (
            <Text style={[styles.empty, { color: colors.muted }]}>{t('categories.emptyDescription')}</Text>
          )
        ) : (
          categories.map((category) => (
            <View
              key={category.id}
              style={[styles.card, { backgroundColor: colors.panel, borderColor: colors.line }]}
            >
              <View style={[styles.letter, { backgroundColor: `${colors.brand}1a` }]}>
                <Text style={[styles.letterText, { color: colors.brand }]}>{[...category.name][0]?.toUpperCase()}</Text>
              </View>
              <View style={styles.cardText}>
                <Text style={[styles.cardTitle, { color: colors.ink }]} numberOfLines={2}>{category.name}</Text>
                <Text style={[styles.meta, { color: colors.muted }]}>
                  {t('categories.materialsCount', { count: category._count.materials })}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${t('common.edit')}: ${category.name}`}
                onPress={() => {
                  setEditing(category);
                  setName(category.name);
                  setError(null);
                  scrollRef.current?.scrollTo({ y: 0, animated: true });
                }}
                style={({ pressed }) => [styles.icon, pressed && { opacity: 0.5 }]}
              >
                <AppIcon name="create-outline" size={19} color={colors.muted} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${t('common.delete')}: ${category.name}`}
                onPress={() => confirmDelete(category)}
                style={({ pressed }) => [styles.icon, pressed && { opacity: 0.5 }]}
              >
                <AppIcon name="trash-outline" size={19} color={colors.muted} />
              </Pressable>
            </View>
          ))
        )}
      </SectionScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { gap: 12, padding: 20, paddingBottom: 40 },
  subtitle: { fontFamily: fonts.regular, fontSize: 14 },
  label: { fontSize: 15, fontFamily: fonts.bold },
  input: {
    borderRadius: 14,
    borderWidth: 1,
    fontFamily: fonts.regular,
    fontSize: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  empty: { fontFamily: fonts.regular, fontSize: 14 },
  card: {
    alignItems: 'center',
    borderRadius: 24,
    borderWidth: 1,
    flexDirection: 'row',
    paddingLeft: 14,
    paddingRight: 6,
    paddingVertical: 12,
  },
  letter: { alignItems: 'center', borderRadius: 16, height: 44, justifyContent: 'center', width: 44 },
  letterText: { fontFamily: fonts.semibold, fontSize: 17 },
  icon: { alignItems: 'center', height: 44, justifyContent: 'center', width: 40 },
  cardText: { flex: 1, gap: 2, marginLeft: 12, marginRight: 4 },
  cardTitle: { fontSize: 16, fontFamily: fonts.bold },
  meta: { fontFamily: fonts.regular, fontSize: 13 },
});
