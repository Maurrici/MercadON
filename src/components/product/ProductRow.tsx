import { colors, radius, spacing, typography } from '@/theme';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export type ProductRowProps = {
  name: string;
  details?: string | null;
  statusLabel?: string;
  statusTone?: 'success' | 'warning';
  onPress?: () => void;
  onPressActions?: () => void;
};

export function ProductRow({
  name,
  details,
  statusLabel,
  statusTone = 'success',
  onPress,
  onPressActions,
}: ProductRowProps) {
  const emphasized = statusLabel !== undefined;
  const accessibilityLabel = statusLabel ? `${name}. ${statusLabel}. ${details ?? ''}` : undefined;
  const content = (
    <>
      <View style={styles.content}>
        <Text numberOfLines={1} style={styles.name}>
          {name}
        </Text>
        {statusLabel ? (
          <View
            style={[
              styles.statusBadge,
              statusTone === 'success' ? styles.successBadge : styles.warningBadge,
            ]}
          >
            <Text
              style={[
                styles.statusLabel,
                statusTone === 'success' ? styles.successLabel : styles.warningLabel,
              ]}
            >
              {statusLabel}
            </Text>
          </View>
        ) : null}
        {details ? (
          <Text numberOfLines={1} style={styles.details}>
            {details}
          </Text>
        ) : null}
      </View>
      {onPressActions ? (
        <Pressable
          accessibilityLabel={`Ações de ${name}`}
          accessibilityRole="button"
          hitSlop={8}
          onPress={onPressActions}
          style={({ pressed }) => [styles.actions, pressed && styles.actionsPressed]}
        >
          <Text style={styles.actionsIcon}>⋮</Text>
        </Pressable>
      ) : null}
    </>
  );

  const emphasisStyle =
    statusTone === 'success' ? styles.successContainer : styles.warningContainer;

  if (!onPress) {
    return (
      <View
        accessibilityLabel={accessibilityLabel}
        accessible={emphasized}
        style={[styles.container, emphasized && emphasisStyle]}
      >
        {content}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.container,
        emphasized && emphasisStyle,
        pressed && styles.rowPressed,
      ]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    minHeight: 74,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: 14,
    paddingRight: 13,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
  },
  content: { flex: 1, justifyContent: 'center', gap: spacing.xs },
  name: { ...typography.bodySmall, fontSize: 15, fontWeight: '600', color: colors.textPrimary },
  details: { ...typography.caption, color: colors.textSecondary },
  successContainer: {
    borderColor: colors.success,
    borderWidth: 2,
    backgroundColor: colors.successBackground,
  },
  warningContainer: {
    borderColor: colors.warning,
    borderWidth: 2,
    backgroundColor: colors.warningBackground,
  },
  statusBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  successBadge: { backgroundColor: colors.success },
  warningBadge: { backgroundColor: colors.warning },
  statusLabel: { ...typography.caption, fontSize: 11, fontWeight: '800' },
  successLabel: { color: colors.onPrimary },
  warningLabel: { color: colors.onPrimary },
  actions: {
    width: 40,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
  },
  actionsPressed: { backgroundColor: colors.primarySoft },
  rowPressed: { backgroundColor: colors.primarySoft },
  actionsIcon: { fontSize: 25, lineHeight: 30, fontWeight: '600', color: colors.textSecondary },
});
