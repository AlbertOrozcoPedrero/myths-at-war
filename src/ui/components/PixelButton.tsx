import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { COLORS, PIXEL_BORDER } from '../theme';

interface Props {
  label: string;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
  selected?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** The app's button: square pixel frame, gold for the main action. */
export function PixelButton({ label, onPress, primary, disabled, selected, small, style }: Props) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        small && styles.small,
        (primary || selected) && styles.primary,
        selected && styles.selected,
        disabled && styles.disabled,
        pressed && styles.pressed,
        style,
      ]}
    >
      <Text style={[styles.text, small && styles.smallText, primary && styles.primaryText, selected && styles.selectedText, disabled && styles.disabledText]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { ...PIXEL_BORDER, borderColor: COLORS.border, paddingVertical: 10, paddingHorizontal: 16, alignItems: 'center', backgroundColor: COLORS.panelHigh },
  small: { paddingVertical: 5, paddingHorizontal: 10 },
  primary: { borderColor: COLORS.gold },
  selected: { backgroundColor: COLORS.gold },
  // Greyed but solid: see-through buttons let the cards behind show through (the unit fan sits over the board).
  disabled: { backgroundColor: COLORS.panel, borderColor: COLORS.border },
  pressed: { backgroundColor: COLORS.border },
  text: { color: COLORS.text, fontSize: 14 },
  smallText: { fontSize: 12 },
  primaryText: { color: COLORS.gold, fontWeight: 'bold' },
  selectedText: { color: COLORS.bg, fontWeight: 'bold' },
  disabledText: { color: COLORS.muted, opacity: 0.6 },
});
