import { AppButton } from '@/components/AppButton';
import { AppInput } from '@/components/AppInput';
import { BottomSheet } from '@/components/BottomSheet';
import { ConfirmationSheet } from '@/components/ConfirmationSheet';
import { EmptyState } from '@/components/EmptyState';
import { FeedbackToast } from '@/components/FeedbackToast';
import { ProductRow } from '@/components/product';
import { SearchInput } from '@/components/SearchInput';
import { getMeasurementUnitLabel } from '@/domain/enums/MeasurementUnit';
import type { ProductListItem } from '@/domain/repositories/product.repository';
import type { ShoppingListItemDetails } from '@/domain/repositories/shopping-list.repository';
import { formatProductDetails } from '@/features/products/presentation';
import { useProductService } from '@/hooks/useProductService';
import { useShoppingListService } from '@/hooks/useShoppingListService';
import type { ShoppingListDetails } from '@/services/shopping-list.service';
import { ShoppingListValidationError } from '@/services/shopping-list.service';
import { colors, radius, spacing, typography } from '@/theme';
import {
  formatCurrencyFromCents,
  formatMilliInput,
  formatQuantityMilli,
  maskDecimalQuantityInput,
  maskIntegerQuantityInput,
} from '@/utils/formatters';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type Feedback = { tone: 'success' | 'danger'; message: string } | null;

export default function ShoppingListDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const listService = useShoppingListService();
  const productService = useProductService();
  const [details, setDetails] = useState<ShoppingListDetails | null>(null);
  const [products, setProducts] = useState<ProductListItem[]>([]);
  const [query, setQuery] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<ProductListItem | null>(null);
  const [selectedItem, setSelectedItem] = useState<ShoppingListItemDetails | null>(null);
  const [quantity, setQuantity] = useState('');
  const [quantityError, setQuantityError] = useState<string>();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [removeVisible, setRemoveVisible] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [nextDetails, availableProducts] = await Promise.all([
        listService.getDetails(id),
        productService.listProducts(),
      ]);
      setDetails(nextDetails);
      setProducts(availableProducts);
    } catch {
      setFeedback({ tone: 'danger', message: 'Não foi possível carregar a lista.' });
    } finally {
      setLoading(false);
    }
  }, [id, listService, productService]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const filteredProducts = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('pt-BR');
    return normalized
      ? products.filter((product) =>
          [product.name, product.brand, product.categoryName].some((value) =>
            value?.toLocaleLowerCase('pt-BR').includes(normalized),
          ),
        )
      : products;
  }, [products, query]);

  function openPicker() {
    setSelectedProduct(null);
    setSelectedItem(null);
    setQuantity('');
    setQuantityError(undefined);
    setQuery('');
    setPickerVisible(true);
  }

  function selectProduct(product: ProductListItem) {
    const existing = details?.items.find((item) => item.productId === product.id) ?? null;
    setSelectedProduct(product);
    setSelectedItem(existing);
    setQuantity(existing ? formatMilliInput(existing.quantityMilli) : '');
    setQuantityError(undefined);
  }

  function editItem(item: ShoppingListItemDetails) {
    if (!item.product || item.product.deletedAt !== null) return;
    setSelectedItem(item);
    setSelectedProduct(item.product);
    setQuantity(formatMilliInput(item.quantityMilli));
    setQuantityError(undefined);
    setPickerVisible(true);
  }

  async function saveItem() {
    if (!selectedProduct) return;
    setBusy(true);
    try {
      await listService.saveItem(id, selectedProduct.id, quantity);
      setPickerVisible(false);
      await load();
      setFeedback({
        tone: 'success',
        message: selectedItem ? 'Quantidade atualizada.' : 'Produto adicionado.',
      });
    } catch (error) {
      if (error instanceof ShoppingListValidationError) setQuantityError(error.errors.quantity);
      else setFeedback({ tone: 'danger', message: 'Não foi possível salvar o produto.' });
    } finally {
      setBusy(false);
    }
  }

  async function removeItem() {
    if (!selectedItem) return;
    setBusy(true);
    try {
      await listService.removeItem(id, selectedItem.id);
      setRemoveVisible(false);
      setSelectedItem(null);
      await load();
      setFeedback({ tone: 'success', message: 'Produto removido da lista.' });
    } catch {
      setFeedback({ tone: 'danger', message: 'Não foi possível remover o produto.' });
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.centered}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  if (!details) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.centered}>
          <EmptyState
            description="Ela pode ter sido excluída."
            icon="!"
            title="Lista não encontrada"
          />
        </View>
      </SafeAreaView>
    );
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
        <View style={styles.headerIdentity}>
          <Text numberOfLines={1} style={styles.title}>
            {details.list.name}
          </Text>
          <Text style={styles.subtitle}>
            {details.items.length} {details.items.length === 1 ? 'produto' : 'produtos'}
          </Text>
        </View>
      </View>

      <View style={styles.content}>
        <View accessibilityLabel={estimateAccessibilityLabel(details)} style={styles.estimateCard}>
          <Text style={styles.estimateLabel}>
            {details.estimateStatus === 'partial' ? 'Estimativa parcial' : 'Estimativa da lista'}
          </Text>
          <Text style={styles.estimateValue}>
            {details.estimateStatus === 'unavailable'
              ? 'Sem referência de preço'
              : formatCurrencyFromCents(details.estimatedTotalCents)}
          </Text>
          <Text style={styles.estimateHint}>
            Baseada na última compra concluída de cada produto.
          </Text>
        </View>

        {details.items.length === 0 ? (
          <View style={styles.centered}>
            <EmptyState
              description="Adicione produtos do catálogo e informe quanto pretende comprar."
              icon="＋"
              title="Lista vazia"
            />
          </View>
        ) : (
          <FlatList
            contentContainerStyle={styles.list}
            data={details.items}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <ProductRow
                details={`${formatQuantityMilli(item.quantityMilli, item.quantityUnit)} · ${item.estimatedPriceCents === null ? 'Sem referência de preço' : `Estimativa ${formatCurrencyFromCents(item.estimatedPriceCents)}`}${item.product?.deletedAt ? ' · Produto indisponível' : ''}`}
                name={item.product?.name ?? 'Produto não disponível'}
                onPress={item.product?.deletedAt ? undefined : () => editItem(item)}
                onPressActions={() => {
                  setSelectedItem(item);
                  setRemoveVisible(true);
                }}
              />
            )}
          />
        )}
        {feedback ? <FeedbackToast message={feedback.message} tone={feedback.tone} /> : null}
        <AppButton onPress={openPicker} title="＋ Adicionar produto" />
      </View>

      <BottomSheet
        scrollable
        showCloseButton
        onRequestClose={() => setPickerVisible(false)}
        title={
          selectedProduct
            ? selectedItem
              ? 'Atualizar quantidade'
              : 'Quantidade planejada'
            : 'Adicionar produto'
        }
        visible={pickerVisible}
      >
        {!selectedProduct ? (
          <View style={styles.sheetContent}>
            <SearchInput
              accessibilityLabel="Buscar produtos"
              onChangeText={setQuery}
              placeholder="Buscar produtos..."
              value={query}
            />
            {filteredProducts.map((product) => (
              <ProductRow
                details={formatProductDetails(product)}
                key={product.id}
                name={product.name}
                onPress={() => selectProduct(product)}
              />
            ))}
            {filteredProducts.length === 0 ? (
              <Text style={styles.emptyText}>Produto não encontrado.</Text>
            ) : null}
            <AppButton
              onPress={() => {
                setPickerVisible(false);
                router.push('/products');
              }}
              title="Cadastrar novo produto"
              tone="secondary"
            />
          </View>
        ) : (
          <View style={styles.sheetContent}>
            <View style={styles.selectedProduct}>
              <Text style={styles.selectedName}>{selectedProduct.name}</Text>
              <Text style={styles.selectedDetails}>{formatProductDetails(selectedProduct)}</Text>
            </View>
            {selectedItem ? (
              <Text style={styles.updateNotice}>
                Este produto já está na lista. Salvar atualizará a quantidade planejada.
              </Text>
            ) : null}
            <AppInput
              required
              error={quantityError}
              inputMode="numeric"
              keyboardType="number-pad"
              label={
                selectedProduct.commercializationType === 'FIXED'
                  ? 'Quantidade de unidades'
                  : 'Quantidade planejada'
              }
              onChangeText={(value) => {
                setQuantity(
                  selectedProduct.commercializationType === 'FIXED'
                    ? maskIntegerQuantityInput(value)
                    : maskDecimalQuantityInput(value),
                );
                setQuantityError(undefined);
              }}
              suffix={
                selectedProduct.commercializationType === 'VARIABLE' && selectedProduct.packageUnit
                  ? getMeasurementUnitLabel(selectedProduct.packageUnit)
                  : undefined
              }
              value={quantity}
            />
            <AppButton
              loading={busy}
              onPress={() => void saveItem()}
              title={selectedItem ? 'Atualizar quantidade' : 'Adicionar à lista'}
            />
            <AppButton
              onPress={() => setSelectedProduct(null)}
              title="Trocar produto"
              tone="secondary"
            />
          </View>
        )}
      </BottomSheet>

      <ConfirmationSheet
        confirmLabel="Remover produto"
        loading={busy}
        message="O produto será removido apenas desta lista."
        onConfirm={() => void removeItem()}
        onRequestClose={() => setRemoveVisible(false)}
        title="Remover da lista?"
        tone="danger"
        visible={removeVisible}
      />
    </SafeAreaView>
  );
}

function estimateAccessibilityLabel(details: ShoppingListDetails): string {
  if (details.estimateStatus === 'unavailable')
    return 'Estimativa indisponível. Nenhum produto possui referência de preço.';
  return `${details.estimateStatus === 'partial' ? 'Estimativa parcial' : 'Estimativa completa'} de ${formatCurrencyFromCents(details.estimatedTotalCents)}.`;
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
  headerIdentity: { flex: 1 },
  title: { ...typography.title, fontSize: 21, fontWeight: '700', color: colors.textPrimary },
  subtitle: { ...typography.caption, color: colors.textSecondary },
  content: { flex: 1, gap: spacing.lg, padding: spacing.lg },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  estimateCard: {
    gap: spacing.xs,
    padding: spacing.lg,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.lg,
  },
  estimateLabel: { ...typography.caption, fontWeight: '700', color: colors.primary },
  estimateValue: { ...typography.title, fontWeight: '800', color: colors.textPrimary },
  estimateHint: { ...typography.caption, color: colors.textSecondary },
  list: { gap: spacing.sm, paddingBottom: spacing.lg },
  sheetContent: { gap: spacing.lg, paddingBottom: spacing.sm },
  emptyText: {
    ...typography.bodySmall,
    paddingVertical: spacing.lg,
    textAlign: 'center',
    color: colors.textSecondary,
  },
  selectedProduct: {
    gap: spacing.xs,
    padding: spacing.lg,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.lg,
  },
  selectedName: { ...typography.body, fontWeight: '700', color: colors.textPrimary },
  selectedDetails: { ...typography.caption, color: colors.textSecondary },
  updateNotice: { ...typography.caption, color: colors.warning },
});
