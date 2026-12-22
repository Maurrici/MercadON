import { AppButton } from '@/components/AppButton';
import { AppInput } from '@/components/AppInput';
import { BottomSheet } from '@/components/BottomSheet';
import { ConfirmationSheet } from '@/components/ConfirmationSheet';
import { EmptyState } from '@/components/EmptyState';
import { FeedbackToast } from '@/components/FeedbackToast';
import { SearchInput } from '@/components/SearchInput';
import { ShoppingListRow } from '@/components/shopping-list';
import type { ShoppingListSummary } from '@/domain/repositories/shopping-list.repository';
import { useShoppingListService } from '@/hooks/useShoppingListService';
import { ShoppingListValidationError } from '@/services/shopping-list.service';
import { colors, spacing, typography } from '@/theme';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type Feedback = { tone: 'success' | 'danger'; message: string } | null;

export default function ShoppingListsScreen() {
  const router = useRouter();
  const service = useShoppingListService();
  const [lists, setLists] = useState<ShoppingListSummary[]>([]);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<ShoppingListSummary | null>(null);
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState<string>();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [formVisible, setFormVisible] = useState(false);
  const [actionsVisible, setActionsVisible] = useState(false);
  const [deleteVisible, setDeleteVisible] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setLists(await service.list());
    } catch {
      setFeedback({ tone: 'danger', message: 'Não foi possível carregar as listas.' });
    } finally {
      setLoading(false);
    }
  }, [service]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('pt-BR');
    return normalized
      ? lists.filter((list) => list.name.toLocaleLowerCase('pt-BR').includes(normalized))
      : lists;
  }, [lists, query]);

  function openCreate() {
    setSelected(null);
    setName('');
    setNameError(undefined);
    setFormVisible(true);
  }

  function openActions(list: ShoppingListSummary) {
    setSelected(list);
    setActionsVisible(true);
  }

  function openRename() {
    if (!selected) return;
    setName(selected.name);
    setNameError(undefined);
    setActionsVisible(false);
    setFormVisible(true);
  }

  async function save() {
    setBusy(true);
    try {
      if (selected) await service.rename(selected.id, name);
      else await service.create(name);
      setFormVisible(false);
      await load();
      setFeedback({ tone: 'success', message: selected ? 'Lista renomeada.' : 'Lista criada.' });
    } catch (error) {
      if (error instanceof ShoppingListValidationError) setNameError(error.errors.name);
      else setFeedback({ tone: 'danger', message: 'Não foi possível salvar a lista.' });
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!selected) return;
    setBusy(true);
    try {
      await service.delete(selected.id);
      setDeleteVisible(false);
      setSelected(null);
      await load();
      setFeedback({ tone: 'success', message: 'Lista excluída.' });
    } catch {
      setFeedback({ tone: 'danger', message: 'Não foi possível excluir a lista.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={styles.screen}>
      <View style={styles.header}>
        <Pressable
          accessibilityLabel="Voltar"
          accessibilityRole="button"
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <Text style={styles.backIcon}>‹</Text>
        </Pressable>
        <Text style={styles.title}>Listas de compras</Text>
      </View>
      <View style={styles.content}>
        <Text style={styles.description}>
          Prepare listas reutilizáveis antes de iniciar uma compra.
        </Text>
        <SearchInput
          accessibilityLabel="Buscar listas"
          onChangeText={setQuery}
          placeholder="Buscar lista..."
          value={query}
        />
        {loading ? (
          <View style={styles.centered}>
            <ActivityIndicator color={colors.primary} size="large" />
          </View>
        ) : filtered.length === 0 ? (
          <View style={styles.centered}>
            <EmptyState
              description={
                lists.length
                  ? 'Tente buscar por outro nome.'
                  : 'Crie uma lista e adicione produtos do seu catálogo.'
              }
              icon="☷"
              title={lists.length ? 'Nenhuma lista encontrada' : 'Nenhuma lista criada'}
            />
          </View>
        ) : (
          <FlatList
            contentContainerStyle={styles.list}
            data={filtered}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <ShoppingListRow
                itemCount={item.itemCount}
                name={item.name}
                onPress={() =>
                  router.push({ pathname: '/shopping-lists/[id]', params: { id: item.id } })
                }
                onPressActions={() => openActions(item)}
              />
            )}
          />
        )}
        {feedback ? <FeedbackToast message={feedback.message} tone={feedback.tone} /> : null}
        <AppButton onPress={openCreate} title="＋ Nova lista" />
      </View>

      <BottomSheet
        showCloseButton
        onRequestClose={() => setFormVisible(false)}
        title={selected ? 'Renomear lista' : 'Nova lista'}
        visible={formVisible}
      >
        <View style={styles.form}>
          <AppInput
            required
            error={nameError}
            label="Nome"
            onChangeText={(value) => {
              setName(value);
              setNameError(undefined);
            }}
            placeholder="Ex.: Compras do mês"
            returnKeyType="done"
            value={name}
          />
          <AppButton
            loading={busy}
            onPress={() => void save()}
            title={selected ? 'Salvar nome' : 'Criar lista'}
          />
        </View>
      </BottomSheet>

      <BottomSheet
        showCloseButton
        onRequestClose={() => setActionsVisible(false)}
        title={selected?.name ?? 'Ações'}
        visible={actionsVisible}
      >
        <View style={styles.form}>
          <AppButton onPress={openRename} title="Renomear" tone="secondary" />
          <AppButton
            onPress={() => {
              setActionsVisible(false);
              setDeleteVisible(true);
            }}
            title="Excluir lista"
            tone="danger"
          />
        </View>
      </BottomSheet>

      <ConfirmationSheet
        confirmLabel="Excluir lista"
        loading={busy}
        message="A lista será removida, mas compras já realizadas não serão alteradas."
        onConfirm={() => void remove()}
        onRequestClose={() => setDeleteVisible(false)}
        title="Excluir lista?"
        tone="danger"
        visible={deleteVisible}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: {
    minHeight: 78,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.surface,
  },
  backButton: { width: 43, minHeight: 48, justifyContent: 'center' },
  backIcon: { fontSize: 30, lineHeight: 36, color: colors.primary },
  title: { ...typography.title, fontSize: 22, fontWeight: '700', color: colors.textPrimary },
  content: { flex: 1, gap: spacing.lg, padding: spacing.lg },
  description: { ...typography.bodySmall, color: colors.textSecondary },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { gap: spacing.sm, paddingBottom: spacing.lg },
  form: { gap: spacing.lg, paddingBottom: spacing.sm },
});
