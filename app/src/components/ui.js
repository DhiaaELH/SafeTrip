// Shared building blocks. Sharp corners, 8-point spacing, 4 text sizes, 2 weights.
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useI18n } from '../lib/i18n';
import { colors, space, TAP, type } from '../lib/theme';

export const Icon = ({ name, size = 20, color = colors.text, style }) => {
  const { rtl } = useI18n();
  const directional = /^(arrow|chevron|corner)-(left|right)/.test(name) || name.startsWith('corner-up');
  return <Feather name={name} size={size} color={color} style={[directional && rtl && { transform: [{ scaleX: -1 }] }, style]} />;
};

export function Txt({ size = 'body', bold, color, center, style, children, ...rest }) {
  const { align, rtl } = useI18n();
  const defaultColor = size === 'small' ? colors.textMuted : size === 'body' ? colors.textBody : colors.text;
  return (
    <Text
      {...rest}
      style={[
        {
          fontSize: type[size],
          fontWeight: bold ? type.bold : type.regular,
          color: color || defaultColor,
          textAlign: center ? 'center' : align,
          writingDirection: rtl ? 'rtl' : 'ltr',
          lineHeight: Math.round(type[size] * (size === 'hero' ? 1.15 : 1.4)),
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

// Numbers (times, distances): tabular figures so they don't jump around.
export const Num = (props) => <Txt {...props} style={[{ fontVariant: ['tabular-nums'] }, props.style]} />;

export function Row({ children, gap = space.m, align = 'center', justify, style, wrap }) {
  const { row } = useI18n();
  return (
    <View style={[{ flexDirection: row, alignItems: align, gap, justifyContent: justify, flexWrap: wrap ? 'wrap' : 'nowrap' }, style]}>
      {children}
    </View>
  );
}

export function Screen({ children, scroll = true, padded = true, header, footer, bg = colors.bg, contentStyle, tabs = false }) {
  const insets = useSafeAreaInsets();
  const body = scroll ? (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={[padded && styles.padded, { paddingBottom: space.xxxl }, contentStyle]}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[{ flex: 1 }, padded && styles.padded, contentStyle]}>{children}</View>
  );
  return (
    <View style={{ flex: 1, backgroundColor: bg, paddingTop: insets.top }}>
      {header}
      {body}
      {footer && <View style={[styles.footer, { paddingBottom: tabs ? space.l : Math.max(insets.bottom, space.l) }]}>{footer}</View>}
    </View>
  );
}

export function Header({ title, back, right, subtitle }) {
  return (
    <Row style={styles.header} gap={space.s}>
      {back && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="back"
          onPress={() => (typeof back === 'function' ? back() : router.canGoBack() ? router.back() : router.replace('/'))}
          style={styles.iconBtn}
          hitSlop={8}
        >
          <Icon name="arrow-left" size={24} />
        </Pressable>
      )}
      <View style={{ flex: 1, paddingHorizontal: back ? 0 : space.s }}>
        <Txt size="title" bold numberOfLines={1}>
          {title}
        </Txt>
        {subtitle ? <Txt size="small" numberOfLines={1}>{subtitle}</Txt> : null}
      </View>
      {right}
    </Row>
  );
}

export function IconButton({ name, onPress, color = colors.text, badge, label, style }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label || name} onPress={onPress} style={[styles.iconBtn, style]} hitSlop={4}>
      <Icon name={name} size={22} color={color} />
      {badge ? (
        <View style={styles.badgeDot}>
          <Text style={styles.badgeDotText}>{badge > 9 ? '9+' : badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const VARIANTS = {
  primary: { bg: colors.blue, fg: colors.white },
  safe: { bg: colors.green, fg: '#05220F' },
  danger: { bg: colors.red, fg: colors.white },
  secondary: { bg: colors.surface2, fg: colors.text, border: colors.line },
  ghost: { bg: 'transparent', fg: colors.text, border: colors.line },
  soft: { bg: colors.blueSoft, fg: colors.blue, border: 'rgba(59,130,246,0.25)' },
};

export function Button({ title, sub, onPress, variant = 'primary', icon, loading, disabled, big, style, iconRight }) {
  const v = VARIANTS[variant];
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: off }}
      onPress={off ? undefined : onPress}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: v.bg, borderColor: v.border || v.bg, minHeight: big ? 72 : 56, opacity: off ? 0.5 : 1 },
        pressed && !off && { transform: [{ scale: 0.98 }], opacity: 0.9 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <Row gap={space.m} justify="center" style={{ flex: 1 }}>
          {icon && <Icon name={icon} size={big ? 24 : 20} color={v.fg} />}
          <View style={{ flexShrink: 1, alignItems: sub ? 'stretch' : 'center', flex: sub ? 1 : undefined }}>
            <Txt bold color={v.fg} center={!sub}>
              {title}
            </Txt>
            {sub ? (
              <Txt size="small" color={v.fg} style={{ opacity: 0.8 }}>
                {sub}
              </Txt>
            ) : null}
          </View>
          {iconRight && <Icon name={iconRight} size={20} color={v.fg} />}
        </Row>
      )}
    </Pressable>
  );
}

export function Card({ children, style, accent, onPress, padded = true }) {
  const content = (
    <View style={[styles.card, padded && { padding: space.l }, accent && { borderLeftWidth: 4, borderLeftColor: accent }, style]}>
      {children}
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => pressed && { opacity: 0.85 }}>
      {content}
    </Pressable>
  );
}

export function Input({ label, hint, error, style, inputStyle, icon, right, ...props }) {
  const { align, row } = useI18n();
  return (
    <View style={[{ gap: space.s }, style]}>
      {label ? (
        <Txt size="small" bold color={colors.textMuted}>
          {label}
        </Txt>
      ) : null}
      <View style={[styles.input, { flexDirection: row }, error && { borderColor: colors.red }]}>
        {icon && <Icon name={icon} size={18} color={colors.textMuted} />}
        <TextInput
          placeholderTextColor={colors.textFaint}
          selectionColor={colors.blue}
          style={[styles.inputText, { textAlign: align }, inputStyle]}
          {...props}
        />
        {right}
      </View>
      {error ? (
        <Txt size="small" color={colors.red}>
          {error}
        </Txt>
      ) : hint ? (
        <Txt size="small" color={colors.textFaint}>
          {hint}
        </Txt>
      ) : null}
    </View>
  );
}

export function Badge({ text, color = colors.green, soft = true }) {
  return (
    <View style={[styles.badge, { backgroundColor: soft ? color + '22' : color, borderColor: color + '55' }]}>
      <View style={[styles.badgeSquare, { backgroundColor: soft ? color : colors.white }]} />
      <Text style={[styles.badgeText, { color: soft ? color : colors.white }]} numberOfLines={1}>
        {text}
      </Text>
    </View>
  );
}

export function Section({ title, action, onAction, children, style }) {
  return (
    <View style={[{ gap: space.m, marginTop: space.xxl }, style]}>
      {(title || action) && (
        <Row justify="space-between">
          <Txt size="small" bold color={colors.textMuted} style={{ letterSpacing: 0.5, flex: 1 }}>
            {title?.toUpperCase()}
          </Txt>
          {action ? (
            <Pressable onPress={onAction} hitSlop={12}>
              <Txt size="small" bold color={colors.blue}>
                {action}
              </Txt>
            </Pressable>
          ) : null}
        </Row>
      )}
      {children}
    </View>
  );
}

export function Empty({ icon = 'info', title, text, action, onAction, color = colors.blue }) {
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: color + '1F' }]}>
        <Icon name={icon} size={24} color={color} />
      </View>
      {title ? (
        <Txt bold color={colors.text} center>
          {title}
        </Txt>
      ) : null}
      {text ? (
        <Txt size="small" center>
          {text}
        </Txt>
      ) : null}
      {action ? <Button title={action} onPress={onAction} variant="soft" style={{ alignSelf: 'stretch', marginTop: space.s }} /> : null}
    </View>
  );
}

export function Segmented({ options, value, onChange }) {
  const { row } = useI18n();
  return (
    <View style={[styles.segment, { flexDirection: row }]}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={[styles.segmentItem, on && styles.segmentOn]}
          >
            <Txt size="small" bold color={on ? colors.white : colors.textMuted} center>
              {o.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Avatar({ name, size = 40, color = colors.blue }) {
  const initials = (name || '?')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  return (
    <View style={{ width: size, height: size, backgroundColor: color + '26', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: color + '55' }}>
      <Text style={{ color, fontWeight: type.bold, fontSize: size > 44 ? type.title : type.small }}>{initials}</Text>
    </View>
  );
}

export function ListItem({ icon, iconColor = colors.blue, title, subtitle, right, onPress, onLongPress, children }) {
  const inner = (
    <Row style={styles.listItem}>
      {icon ? (
        <View style={[styles.listIcon, { backgroundColor: iconColor + '1F' }]}>
          <Icon name={icon} size={20} color={iconColor} />
        </View>
      ) : null}
      {children}
      <View style={{ flex: 1 }}>
        <Txt bold color={colors.text} numberOfLines={1}>
          {title}
        </Txt>
        {subtitle ? (
          <Txt size="small" numberOfLines={2}>
            {subtitle}
          </Txt>
        ) : null}
      </View>
      {right !== undefined ? right : onPress ? <Icon name="chevron-right" color={colors.textFaint} /> : null}
    </Row>
  );
  if (!onPress) return inner;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={400}
      style={({ pressed }) => pressed && { backgroundColor: colors.surface2 }}
    >
      {inner}
    </Pressable>
  );
}

export const Divider = () => <View style={{ height: 1, backgroundColor: colors.line }} />;

export const ErrorBox = ({ text }) =>
  text ? (
    <Row style={styles.errorBox} gap={space.s}>
      <Icon name="alert-triangle" size={18} color={colors.red} />
      <Txt size="small" color={colors.text} style={{ flex: 1 }}>
        {text}
      </Txt>
    </Row>
  ) : null;

const styles = StyleSheet.create({
  padded: { paddingHorizontal: space.l, paddingTop: space.s },
  header: { minHeight: 56, paddingHorizontal: space.s, paddingVertical: space.s },
  iconBtn: { width: TAP, height: TAP, alignItems: 'center', justifyContent: 'center' },
  badgeDot: {
    position: 'absolute',
    top: 6,
    right: 4,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    backgroundColor: colors.red,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeDotText: { color: colors.white, fontSize: 11, fontWeight: type.bold },
  footer: { paddingHorizontal: space.l, paddingTop: space.m, backgroundColor: colors.bg, borderTopWidth: 1, borderTopColor: colors.line, gap: space.m },
  btn: { paddingHorizontal: space.xl, paddingVertical: space.m, borderWidth: 1, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' },
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  input: { minHeight: 56, alignItems: 'center', gap: space.m, paddingHorizontal: space.l, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  inputText: { flex: 1, color: colors.text, fontSize: type.body, paddingVertical: space.m },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space.s, height: 24, borderWidth: 1, alignSelf: 'flex-start' },
  badgeSquare: { width: 6, height: 6 },
  badgeText: { fontSize: type.small, fontWeight: type.bold },
  empty: { alignItems: 'center', gap: space.s, padding: space.xl, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderStyle: 'dashed' },
  emptyIcon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', marginBottom: space.s },
  segment: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, padding: space.xs },
  segmentItem: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s },
  segmentOn: { backgroundColor: colors.blue },
  listItem: { minHeight: 64, paddingHorizontal: space.l, paddingVertical: space.m },
  listIcon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  errorBox: { padding: space.m, backgroundColor: colors.redSoft, borderWidth: 1, borderColor: 'rgba(239,68,68,0.4)' },
});
