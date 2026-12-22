import { AppButton } from '@/components/AppButton';
import { ConfirmationSheet } from '@/components/ConfirmationSheet';
import { FeedbackToast } from '@/components/FeedbackToast';
import { type MarketFormValues } from '@/components/market/MarketForm';
import { MarketSelectionSheet } from '@/components/purchase';
import { SelectField } from '@/components/SelectField';
import { ShoppingListPickerSheet } from '@/components/shopping-list';
import type { Market } from '@/domain/models/Market';
import type { ShoppingListSummary } from '@/domain/repositories/shopping-list.repository';
import { useMarketService } from '@/hooks/useMarketService';
import { usePurchaseService } from '@/hooks/usePurchaseService';
import { useShoppingListService } from '@/hooks/useShoppingListService';
import { MarketValidationError } from '@/services/market.service';
import { colors, spacing, typography } from '@/theme';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type Feedback = { tone: 'success' | 'danger' | 'warning'; message: string } | null;
const EMPTY_FORM: MarketFormValues = { name: '' };

export default function CreatePurchaseScreen() {
  const router = useRouter();
  const purchaseService = usePurchaseService();
  const marketService = useMarketService();
  const shoppingListService = useShoppingListService();
  const [markets, setMarkets] = useState<Market[]>([]);
  const [shoppingLists, setShoppingLists] = useState<ShoppingListSummary[]>([]);
  const [selectedMarketId, setSelectedMarketId] = useState<string | null>(null);
  const [marketChoiceMade, setMarketChoiceMade] = useState(false);
  const [selectedShoppingListId, setSelectedShoppingListId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [pickerVisible, setPickerVisible] = useState(false);
  const [listPickerVisible, setListPickerVisible] = useState(false);
  const [pickerMode, setPickerMode] = useState<'select' | 'create'>('select');
  const [formValues, setFormValues] = useState<MarketFormValues>(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<Partial<Record<'name', string>>>({});
  const [restoreMarket, setRestoreMarket] = useState<Market | null>(null);
  const [restoreVisible, setRestoreVisible] = useState(false);
  const [loading, setLoading] = useState(true);
  const [savingMarket, setSavingMarket] = useState(false);
  const [starting, setStarting] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      marketService.listMarkets(),
      shoppingListService.list(),
      purchaseService.getDraft(),
    ])
      .then(([availableMarkets, availableLists, draft]) => {
        if (!active) return;
        if (draft) {
          router.replace({ pathname: '/purchases/[id]', params: { id: draft.purchase.id } });
          return;
        }
        setMarkets(availableMarkets);
        setShoppingLists(availableLists);
      })
      .catch(() => {
        if (active) setFeedback({ tone: 'danger', message: 'Não foi possível preparar a compra.' });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [marketService, purchaseService, router, shoppingListService]);

  useEffect(() => {
    if (!feedback) return;
    const timeout = setTimeout(() => setFeedback(null), 3500);
    return () => clearTimeout(timeout);
  }, [feedback]);

  const filteredMarkets = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('pt-BR');
    return normalized
      ? markets.filter((market) => market.name.toLocaleLowerCase('pt-BR').includes(normalized))
      : markets;
  }, [markets, query]);

  const selectedMarket = markets.find((market) => market.id === selectedMarketId) ?? null;
  const selectedShoppingList =
    shoppingLists.find((list) => list.id === selectedShoppingListId) ?? null;

  async function reloadMarkets(preferredId?: string) {
    const availableMarkets = await marketService.listMarkets();
    setMarkets(availableMarkets);
    if (preferredId) setSelectedMarketId(preferredId);
  }

  function changeFormField(field: 'name', value: string) {
    setFormValues({ [field]: value });
    setFormErrors({});
  }

  function openPicker() {
    setPickerMode('select');
    setPickerVisible(true);
  }

  function openCreateMarket() {
    setFormValues(EMPTY_FORM);
    setFormErrors({});
    setPickerMode('create');
  }

  async function saveMarket() {
    setSavingMarket(true);
    try {
      const result = await marketService.save(formValues);
      if (result.status === 'duplicate') {
        setFormErrors({ name: 'Já existe um mercado com esse nome.' });
        return;
      }
      if (result.status === 'restorable') {
        setRestoreMarket(result.market);
        setPickerVisible(false);
        setRestoreVisible(true);
        return;
      }

      await reloadMarkets(result.market.id);
      setPickerMode('select');
      setFeedback({ tone: 'success', message: 'Mercado cadastrado e selecionado.' });
    } catch (error) {
      if (error instanceof MarketValidationError) setFormErrors(error.errors);
      else setFeedback({ tone: 'danger', message: 'Não foi possível salvar o mercado.' });
    } finally {
      setSavingMarket(false);
    }
  }

  async function restoreDeletedMarket() {
    if (!restoreMarket) return;
    setSavingMarket(true);
    try {
      const restored = await marketService.restore(restoreMarket.id);
      await reloadMarkets(restored.id);
      setRestoreVisible(false);
      setRestoreMarket(null);
      setPickerMode('select');
      setPickerVisible(true);
      setFeedback({ tone: 'success', message: 'Mercado restaurado e selecionado.' });
    } catch {
      setFeedback({ tone: 'danger', message: 'Não foi possível restaurar o mercado.' });
    } finally {
      setSavingMarket(false);
    }
  }

  async function startPurchase() {
    if (!marketChoiceMade) return;
    setStarting(true);
    try {
      const draft = await purchaseService.startDraft(selectedMarketId, selectedShoppingListId);
      router.replace({ pathname: '/purchases/[id]', params: { id: draft.purchase.id } });
    } catch {
      setFeedback({ tone: 'danger', message: 'Não foi possível iniciar a compra.' });
      setStarting(false);
    }
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={styles.screen}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardArea}
      >
        <View style={styles.header}>
          <Pressable
            accessibilityLabel="Cancelar e voltar"
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => router.back()}
            style={styles.backButton}
          >
            <Text style={styles.backIcon}>‹</Text>
          </Pressable>
          <Text style={styles.title}>Preparar compra</Text>
        </View>

        <View style={styles.content}>
          <View style={styles.introduction}>
            <Text style={styles.heading}>Onde você vai comprar?</Text>
            <Text style={styles.description}>
              Escolha um mercado ou continue sem informar. Você poderá alterar durante a compra.
            </Text>
          </View>

          <SelectField
            label="Mercado"
            onPress={openPicker}
            placeholder="Selecionar mercado"
            value={marketChoiceMade ? (selectedMarket?.name ?? 'Sem mercado') : undefined}
          />

          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setSelectedMarketId(null);
              setMarketChoiceMade(true);
            }}
            style={styles.noMarketAction}
          >
            <Text style={styles.noMarketLabel}>Continuar sem mercado</Text>
          </Pressable>

          <SelectField
            label="Lista de compras (opcional)"
            onPress={() => setListPickerVisible(true)}
            placeholder="Sem lista"
            value={selectedShoppingList?.name ?? 'Sem lista'}
          />

          <View style={styles.footer}>
            {feedback ? <FeedbackToast message={feedback.message} tone={feedback.tone} /> : null}
            <AppButton
              disabled={!marketChoiceMade}
              loading={starting}
              onPress={() => void startPurchase()}
              title="Iniciar compra"
            />
            <Pressable
              accessibilityRole="button"
              disabled={starting}
              onPress={() => router.back()}
              style={styles.cancel}
            >
              <Text style={styles.cancelLabel}>Cancelar</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>

      <MarketSelectionSheet
        confirming={false}
        createFormProps={{
          values: formValues,
          errors: formErrors,
          hint: formErrors.name
            ? 'Informe um nome diferente para continuar.'
            : 'Use um nome que ajude a identificar o mercado.',
          loading: savingMarket,
          onChangeField: changeFormField,
          onSubmit: () => void saveMarket(),
          submitLabel: 'Salvar mercado',
        }}
        markets={filteredMarkets}
        mode={pickerMode}
        onCancelCreate={() => setPickerMode('select')}
        onChangeQuery={setQuery}
        onConfirm={() => {
          setMarketChoiceMade(true);
          setPickerVisible(false);
        }}
        onRequestClose={() => setPickerVisible(false)}
        onSelectMarket={setSelectedMarketId}
        onStartCreate={openCreateMarket}
        query={query}
        selectedMarketId={selectedMarketId}
        visible={pickerVisible}
      />

      <ShoppingListPickerSheet
        lists={shoppingLists}
        onConfirm={() => setListPickerVisible(false)}
        onRequestClose={() => setListPickerVisible(false)}
        onSelect={setSelectedShoppingListId}
        selectedId={selectedShoppingListId}
        visible={listPickerVisible}
      />

      <ConfirmationSheet
        confirmLabel="Restaurar mercado"
        loading={savingMarket}
        message={`${restoreMarket?.name ?? 'Este mercado'} já foi excluído anteriormente. Deseja restaurá-lo para esta compra?`}
        onConfirm={() => void restoreDeletedMarket()}
        onRequestClose={() => {
          setRestoreVisible(false);
          setPickerVisible(true);
        }}
        title="Restaurar mercado?"
        visible={restoreVisible}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  keyboardArea: { flex: 1 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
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
  content: { flex: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.xl },
  introduction: { gap: spacing.sm, marginBottom: spacing.xxl },
  heading: { ...typography.title, fontSize: 21, fontWeight: '700', color: colors.textPrimary },
  description: { ...typography.bodySmall, color: colors.textSecondary },
  footer: { flex: 1, justifyContent: 'flex-end', gap: spacing.sm, paddingBottom: spacing.sm },
  noMarketAction: { minHeight: 42, alignItems: 'flex-start', justifyContent: 'center' },
  noMarketLabel: { ...typography.bodySmall, fontWeight: '700', color: colors.primary },
  cancel: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  cancelLabel: { ...typography.bodySmall, fontSize: 15, fontWeight: '600', color: colors.primary },
});
