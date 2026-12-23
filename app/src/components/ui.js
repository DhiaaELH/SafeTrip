// Shared building blocks. Rounded, soft, with gradient accents (see lib/theme.js).
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useI18n } from '../lib/i18n';
import { usePrefs } from '../lib/prefs';
import { colors, font, glow, makeStyles, radius, space, TAP, tint, type, useTheme } from '../lib/theme';

export const Icon = ({ name, size = 20, color, style }) => {
  const { rtl } = useI18n();
  useTheme();
  const directional = /^(arrow|chevron)-(left|right)/.test(name);
  return <Feather name={name} size={size} color={color || colors.text} style={[directional && rtl && { transform: [{ scaleX: -1 }] }, style]} />;
};

export function Txt({ size = 'body', bold, color, center, style, children, ...rest }) {
  const { align, rtl } = useI18n();
  useTheme();
  const scale = usePrefs().prefs.textScale || 1;
  const defaultColor = size === 'small' ? colors.textMuted : size === 'body' ? colors.textBody : colors.text;
  return (
    <Text
      {...rest}
      style={[
        {
          fontSize: Math.round(type[size] * scale),
          fontFamily: bold ? font.bold : font.regular,
          color: color || defaultColor,
          textAlign: center ? 'center' : align,
          writingDirection: rtl ? 'rtl' : 'ltr',
          lineHeight: Math.round(type[size] * scale * (size === 'hero' ? 1.2 : 1.45)),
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

// Page background: a soft vertical gradient (bgTop → bg) with a subtle line
// pattern on top (assets/images/pattern-*.png, made from docs/pattern.jpg).
const PATTERN = {
  dark: require('../../assets/images/pattern-dark.png'),
  light: require('../../assets/images/pattern-light.png'),
};

export function Backdrop({ children, style }) {
  const { isDark } = useTheme();
  return (
    <LinearGradient colors={[colors.bgTop, colors.bg]} locations={[0, 0.45]} style={[{ flex: 1 }, style]}>
      <Image source={isDark ? PATTERN.dark : PATTERN.light} style={StyleSheet.absoluteFill} resizeMode="cover" />
      {children}
    </LinearGradient>
  );
}

export function Screen({ children, scroll = true, padded = true, header, footer, bg, contentStyle, tabs = false }) {
  const insets = useSafeAreaInsets();
  const s = useStyles();
  const body = scroll ? (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={[padded && s.padded, { paddingBottom: tabs ? 120 : space.xxxl }, contentStyle]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[{ flex: 1 }, padded && s.padded, contentStyle]}>{children}</View>
  );
  const inner = (
    <View style={{ flex: 1, paddingTop: insets.top }}>
      {header}
      {body}
      {footer && <View style={[s.footer, { paddingBottom: tabs ? 104 : Math.max(insets.bottom, space.l) }]}>{footer}</View>}
    </View>
  );
  return bg ? <View style={{ flex: 1, backgroundColor: bg }}>{inner}</View> : <Backdrop>{inner}</Backdrop>;
}

export function Header({ title, back, right, subtitle }) {
  const s = useStyles();
  return (
    <Row style={s.header} gap={space.s}>
      {back && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="back"
          onPress={() => (typeof back === 'function' ? back() : router.canGoBack() ? router.back() : router.replace('/'))}
          style={s.roundBtn}
          hitSlop={8}
        >
          <Icon name="arrow-left" size={22} />
        </Pressable>
      )}
      <View style={{ flex: 1, paddingHorizontal: back ? space.xs : space.s }}>
        <Txt size="title" bold numberOfLines={1}>
          {title}
        </Txt>
        {subtitle ? (
          <Txt size="small" numberOfLines={1}>
            {subtitle}
          </Txt>
        ) : null}
      </View>
      {right}
    </Row>
  );
}

export function IconButton({ name, onPress, color, badge, label, style, plain }) {
  const s = useStyles();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label || name} onPress={onPress} style={[plain ? s.plainBtn : s.roundBtn, style]} hitSlop={4}>
      <Icon name={name} size={20} color={color || colors.text} />
      {badge ? <View style={s.badgeDot} /> : null}
    </Pressable>
  );
}

const VARIANTS = () => ({
  primary: { grad: [colors.violet, colors.violet2], fg: colors.white, glow: colors.violet },
  blue: { grad: [colors.blue, colors.blue2], fg: colors.white, glow: colors.blue },
  safe: { bg: colors.green, fg: '#062A1F', glow: colors.green },
  danger: { grad: [colors.red, '#E0304F'], fg: colors.white, glow: colors.red },
  secondary: { bg: colors.surface2, fg: colors.text },
  ghost: { bg: 'transparent', fg: colors.text, border: colors.line },
  soft: { bg: tint(colors.violet, 0.14), fg: colors.violet },
  light: { bg: '#FFFFFF', fg: '#4B1DB0' }, // on photos / colored backgrounds
});

export function Button({ title, sub, onPress, variant = 'primary', icon, loading, disabled, big, compact, style, iconRight }) {
  useTheme();
  const v = VARIANTS()[variant];
  const off = disabled || loading;
  const minHeight = big ? 64 : 54;
  const content = loading ? (
    <ActivityIndicator color={v.fg} />
  ) : (
    <Row gap={compact ? space.s : space.m} justify="center" style={{ flex: 1 }}>
      {icon && <Icon name={icon} size={big ? 22 : 19} color={v.fg} />}
      <View style={{ flexShrink: 1, flex: sub ? 1 : undefined }}>
        <Txt bold color={v.fg} center={!sub}>
          {title}
        </Txt>
        {sub ? (
          <Txt size="small" color={v.fg} style={{ opacity: 0.85 }}>
            {sub}
          </Txt>
        ) : null}
      </View>
      {iconRight && <Icon name={iconRight} size={19} color={v.fg} />}
    </Row>
  );
  const base = { minHeight, borderRadius: radius.m, paddingHorizontal: compact ? space.m : space.xl, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: off }}
      onPress={off ? undefined : onPress}
      style={({ pressed }) => [
        { borderRadius: radius.m, opacity: off ? 0.45 : 1 },
        v.glow && !off && glow(v.glow, 0.7),
        pressed && !off && { transform: [{ scale: 0.98 }] },
        style,
      ]}
    >
      {v.grad ? (
        <LinearGradient colors={v.grad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={base}>
          {content}
        </LinearGradient>
      ) : (
        <View style={[base, { backgroundColor: v.bg, borderWidth: v.border ? 1 : 0, borderColor: v.border }]}>{content}</View>
      )}
    </Pressable>
  );
}

// Card. `notch` gives it one sharp corner: use it for the single most important card.
export function Card({ children, style, accent, onPress, padded = true, notch }) {
  const s = useStyles();
  const { rtl } = useI18n();
  const content = (
    <View
      style={[
        s.card,
        padded && { padding: space.l },
        notch && (rtl ? { borderTopRightRadius: radius.notch } : { borderTopLeftRadius: radius.notch }),
        accent && { borderWidth: 1, borderColor: tint(accent, 0.45), backgroundColor: tint(accent, 0.08) },
        style,
      ]}
    >
      {children}
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] }}>
      {content}
    </Pressable>
  );
}

export function Input({ label, hint, error, style, inputStyle, icon, right, ...props }) {
  const { align, row } = useI18n();
  const s = useStyles();
  return (
    <View style={[{ gap: space.s }, style]}>
      {label ? (
        <Txt size="small" bold color={colors.textMuted}>
          {label}
        </Txt>
      ) : null}
      <View style={[s.input, { flexDirection: row }, error && { borderColor: colors.red }]}>
        {icon && <Icon name={icon} size={18} color={colors.textMuted} />}
        <TextInput placeholderTextColor={colors.textFaint} selectionColor={colors.violet} style={[s.inputText, { textAlign: align }, inputStyle]} {...props} />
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

// Pill badge with a small dot.
export function Badge({ text, color }) {
  useTheme();
  const c = color || colors.green;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space.m, height: 26, borderRadius: radius.pill, backgroundColor: tint(c, 0.16), alignSelf: 'flex-start' }}>
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: c }} />
      <Text style={{ fontSize: type.small, fontFamily: font.bold, color: c }} numberOfLines={1}>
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
          <Txt bold color={colors.textMuted} style={{ flex: 1 }}>
            {title}
          </Txt>
          {action ? (
            <Pressable onPress={onAction} hitSlop={12}>
              <Txt size="small" bold color={colors.violet}>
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

// Colored rounded tile with an icon (like the reference image's app icons).
export function IconTile({ name, color, size = 44 }) {
  useTheme();
  const c = color || colors.violet;
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.32, backgroundColor: tint(c, 0.16), alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={name} size={size * 0.45} color={c} />
    </View>
  );
}

export function Empty({ icon = 'info', title, text, action, onAction, color }) {
  const s = useStyles();
  return (
    <View style={s.empty}>
      <IconTile name={icon} color={color || colors.violet} size={52} />
      {title ? (
        <Txt bold color={colors.text} center style={{ marginTop: space.s }}>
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
  const s = useStyles();
  return (
    <View style={[s.segment, { flexDirection: row }]}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => onChange(o.value)} style={[s.segmentItem, on && s.segmentOn]}>
            <Txt size="small" bold color={on ? colors.text : colors.textMuted} center>
              {o.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Avatar({ name, size = 40, color }) {
  useTheme();
  const c = color || colors.violet;
  const initials = (name || '?')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  return (
    <LinearGradient
      colors={[tint(c, 0.9), tint(c, 0.55)]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ width: size, height: size, borderRadius: size * 0.36, alignItems: 'center', justifyContent: 'center' }}
    >
      <Text style={{ color: colors.white, fontFamily: font.bold, fontSize: size > 44 ? type.title : type.small }}>{initials}</Text>
    </LinearGradient>
  );
}

export function ListItem({ icon, iconColor, title, subtitle, right, onPress, onLongPress, children }) {
  const s = useStyles();
  const inner = (
    <Row style={s.listItem}>
      {icon ? <IconTile name={icon} color={iconColor || colors.violet} size={40} /> : null}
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
  if (!onPress && !onLongPress) return inner;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} onLongPress={onLongPress} delayLongPress={400} style={({ pressed }) => pressed && { backgroundColor: colors.surface2 }}>
      {inner}
    </Pressable>
  );
}

export const Divider = () => {
  useTheme();
  return <View style={{ height: 1, backgroundColor: colors.line, marginHorizontal: space.l }} />;
};

export const ErrorBox = ({ text }) => {
  const s = useStyles();
  return text ? (
    <Row style={s.errorBox} gap={space.s}>
      <Icon name="alert-triangle" size={18} color={colors.red} />
      <Txt size="small" color={colors.text} style={{ flex: 1 }}>
        {text}
      </Txt>
    </Row>
  ) : null;
};

const useStyles = makeStyles((c) => ({
  padded: { paddingHorizontal: space.l, paddingTop: space.s },
  header: { minHeight: 60, paddingHorizontal: space.m, paddingVertical: space.s },
  roundBtn: { width: TAP - 4, height: TAP - 4, borderRadius: radius.m, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' },
  plainBtn: { width: TAP, height: TAP, alignItems: 'center', justifyContent: 'center' },
  badgeDot: { position: 'absolute', top: 10, right: 11, width: 9, height: 9, borderRadius: 5, backgroundColor: c.pink, borderWidth: 2, borderColor: c.surface },
  footer: { paddingHorizontal: space.l, paddingTop: space.m, gap: space.m },
  card: { backgroundColor: c.surface, borderRadius: radius.l, shadowColor: c.shadow, shadowOpacity: 0.12, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 2 },
  input: { minHeight: 54, alignItems: 'center', gap: space.m, paddingHorizontal: space.l, backgroundColor: c.surface, borderRadius: radius.m, borderWidth: 1, borderColor: c.line },
  inputText: { flex: 1, color: c.text, fontSize: type.body, fontFamily: font.regular, paddingVertical: space.m },
  empty: { alignItems: 'center', gap: space.s, padding: space.xl, backgroundColor: c.surface, borderRadius: radius.l },
  segment: { backgroundColor: c.surface, borderRadius: radius.m, padding: space.xs },
  segmentItem: { flex: 1, minHeight: 40, borderRadius: radius.s + 2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s },
  segmentOn: { backgroundColor: c.surface2 },
  listItem: { minHeight: 64, paddingHorizontal: space.l, paddingVertical: space.m },
  errorBox: { padding: space.m, borderRadius: radius.m, backgroundColor: tint(c.red, 0.12) },
}));
