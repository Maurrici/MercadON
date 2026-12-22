import { EmptyState } from '@/components/EmptyState';
import { ProductRow } from '@/components/product';
import { useShoppingListService } from '@/hooks/useShoppingListService';
import type { ShoppingListProgress } from '@/services/shopping-list.service';
import { colors, radius, spacing, typography } from '@/theme';
import { formatCurrencyFromCents, formatQuantityMilli } from '@/utils/formatters';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function PurchaseListProgressScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const service = useShoppingListService();
  const [progress, setProgress] = useState<ShoppingListProgress | null>(null);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);
      service
        .getPurchaseProgress(id)
        .then((result) => {
          if (active) setProgress(result);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [id, service]),
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.centered}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={styles.screen}>
      <View style={styles.header}>
        <Pressable
          accessibilityLabel="Voltar para a compra"
          accessibilityRole="button"
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <Text style={styles.backIcon}>‹</Text>
        </Pressable>
        <View style={styles.headerIdentity}>
          <Text style={styles.title}>Progresso da lista</Text>
          <Text numberOfLines={1} style={styles.subtitle}>
            {progress?.list.name ?? 'Lista da compra'}
          </Text>
        </View>
      </View>

      {!progress ? (
        <View style={styles.centered}>
          <EmptyState
            description="Esta compra não possui uma lista vinculada."
            icon="☷"
            title="Sem lista"
          />
        </View>
      ) : (
        <View style={styles.content}>
          <View style={styles.metrics}>
            <Metric
              label="Estimativa restante"
              value={formatCurrencyFromCents(progress.remainingEstimateCents)}
              note={progress.isProjectionPartial ? 'Parcial: há itens sem referência' : undefined}
            />
            <Metric
              label="Gasto real dos itens da lista"
              value={formatCurrencyFromCents(progress.actualPlannedItemsCents)}
            />
            <Metric
              label="Projeção da lista"
              value={formatCurrencyFromCents(progress.projectedListTotalCents)}
              note={progress.isProjectionPartial ? 'Estimativa parcial' : undefined}
              emphasized
            />
            <Metric
              label="Total do carrinho"
              value={formatCurrencyFromCents(progress.cartTotalCents)}
              note="Inclui produtos fora da lista"
            />
          </View>

          <Text style={styles.sectionTitle}>Produtos planejados</Text>
          <FlatList
            contentContainerStyle={styles.list}
            data={progress.items}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => {
              const status =
                item.status === 'fulfilled'
                  ? 'Atendido'
                  : item.status === 'partial'
                    ? 'Parcial'
                    : 'Pendente';
              const remaining =
                item.remainingQuantityMilli > 0
                  ? ` · Falta ${formatQuantityMilli(item.remainingQuantityMilli, item.quantityUnit)}`
                  : '';
              return (
                <ProductRow
                  details={`${status}${remaining} · ${item.remainingEstimateCents === null ? 'Sem referência de preço' : `Restante ${formatCurrencyFromCents(item.remainingEstimateCents)}`}`}
                  name={item.product?.name ?? 'Produto não disponível'}
                  statusLabel={
                    item.status === 'fulfilled'
                      ? '✓ Lista atendida'
                      : item.status === 'partial'
                        ? '◐ Adicionado parcialmente'
                        : undefined
                  }
                  statusTone={item.status === 'partial' ? 'warning' : 'success'}
                />
              );
            }}
          />
        </View>
      )}
    </SafeAreaView>
  );
}

function Metric({
  label,
  value,
  note,
  emphasized = false,
}: {
  label: string;
  value: string;
  note?: string;
  emphasized?: boolean;
}) {
  return (
    <View style={[styles.metric, emphasized && styles.metricEmphasized]}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
      {note ? <Text style={styles.metricNote}>{note}</Text> : null}
    </View>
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
  headerIdentity: { flex: 1 },
  title: { ...typography.title, fontSize: 21, fontWeight: '700', color: colors.textPrimary },
  subtitle: { ...typography.caption, color: colors.textSecondary },
  content: { flex: 1, gap: spacing.lg, padding: spacing.lg },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  metric: {
    width: '48%',
    minHeight: 100,
    gap: spacing.xs,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
  },
  metricEmphasized: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  metricLabel: { ...typography.caption, color: colors.textSecondary },
  metricValue: { ...typography.subtitle, fontWeight: '800', color: colors.textPrimary },
  metricNote: { ...typography.caption, fontSize: 11, color: colors.warning },
  sectionTitle: { ...typography.subtitle, fontWeight: '800', color: colors.textPrimary },
  list: { gap: spacing.sm, paddingBottom: spacing.lg },
});
