import { colors, radius, spacing, typography } from '@/theme';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type Props = {
  name: string;
  itemCount: number;
  onPress: () => void;
  onPressActions: () => void;
};

export function ShoppingListRow({ name, itemCount, onPress, onPressActions }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.container, pressed && styles.pressed]}
    >
      <View style={styles.content}>
        <Text numberOfLines={1} style={styles.name}>
          {name}
        </Text>
        <Text style={styles.details}>
          {itemCount} {itemCount === 1 ? 'produto' : 'produtos'}
        </Text>
      </View>
      <Pressable
        accessibilityLabel={`Ações de ${name}`}
        accessibilityRole="button"
        hitSlop={8}
        onPress={(event) => {
          event.stopPropagation();
          onPressActions();
        }}
        style={styles.actions}
      >
        <Text style={styles.actionsIcon}>⋮</Text>
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    minHeight: 76,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: spacing.lg,
    paddingRight: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
  },
  pressed: { backgroundColor: colors.primarySoft },
  content: { flex: 1, gap: spacing.xs },
  name: { ...typography.body, fontWeight: '700', color: colors.textPrimary },
  details: { ...typography.caption, color: colors.textSecondary },
  actions: { width: 44, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  actionsIcon: { fontSize: 25, lineHeight: 30, color: colors.textSecondary },
});
