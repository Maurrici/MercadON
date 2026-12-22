import { AppButton } from '@/components/AppButton';
import { BottomSheet } from '@/components/BottomSheet';
import type { ShoppingListSummary } from '@/domain/repositories/shopping-list.repository';
import { colors, radius, spacing, typography } from '@/theme';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type Props = {
  visible: boolean;
  lists: readonly ShoppingListSummary[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onConfirm: () => void;
  onRequestClose: () => void;
};

export function ShoppingListPickerSheet({
  visible,
  lists,
  selectedId,
  onSelect,
  onConfirm,
  onRequestClose,
}: Props) {
  return (
    <BottomSheet
      scrollable
      showCloseButton
      title="Selecionar lista"
      visible={visible}
      onRequestClose={onRequestClose}
    >
      <View style={styles.content}>
        <Option
          label="Continuar sem lista"
          description="A compra funciona normalmente."
          selected={selectedId === null}
          onPress={() => onSelect(null)}
        />
        {lists.map((list) => (
          <Option
            key={list.id}
            label={list.name}
            description={`${list.itemCount} ${list.itemCount === 1 ? 'produto' : 'produtos'}`}
            selected={selectedId === list.id}
            onPress={() => onSelect(list.id)}
          />
        ))}
        <AppButton onPress={onConfirm} title="Confirmar lista" />
      </View>
    </BottomSheet>
  );
}

function Option({
  label,
  description,
  selected,
  onPress,
}: {
  label: string;
  description: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.option,
        selected && styles.selected,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.radio, selected && styles.radioSelected]}>{selected ? '●' : '○'}</Text>
      <View style={styles.identity}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.description}>{description}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.sm, paddingBottom: spacing.sm },
  option: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  selected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  pressed: { opacity: 0.76 },
  radio: { fontSize: 17, color: colors.textSecondary },
  radioSelected: { color: colors.primary },
  identity: { flex: 1, gap: 2 },
  label: { ...typography.bodySmall, fontWeight: '700', color: colors.textPrimary },
  description: { ...typography.caption, color: colors.textSecondary },
});
