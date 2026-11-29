// Draws a first-aid scene (see scenes.js) with react-native-svg, in the theme colors.
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { colors, useTheme } from '../../lib/theme';
import { SCENES } from './scenes';

const palette = () => ({
  r: colors.violet,
  v: colors.pink,
  a: colors.blue,
  ok: colors.green,
  no: colors.red,
  warn: colors.orange,
  ink: colors.text,
  w: '#FFFFFF',
});

export default function Illustration({ name, width = '100%', height, background = true }) {
  const { isDark } = useTheme();
  const shapes = SCENES[name] || [];
  const c = palette();
  const col = (k) => c[k] || k;
  return (
    <Svg viewBox="0 0 240 160" width={width} height={height} style={height ? undefined : { aspectRatio: 1.5 }}>
      {background && <Rect x="0" y="0" width="240" height="160" rx="20" fill={isDark ? 'rgba(255,255,255,0.06)' : '#F0EEF8'} />}
      {shapes.map((d, i) => {
        const o = d.o ?? 1;
        switch (d.t) {
          case 'line':
            return <Line key={i} x1={d.x1} y1={d.y1} x2={d.x2} y2={d.y2} stroke={col(d.c)} strokeWidth={d.w} strokeLinecap="round" opacity={o} />;
          case 'circle':
            return <Circle key={i} cx={d.cx} cy={d.cy} r={d.r} fill={col(d.c)} opacity={o} stroke={d.stroke ? col(d.stroke) : undefined} strokeWidth={d.sw} />;
          case 'rect':
            return <Rect key={i} x={d.x} y={d.y} width={d.w} height={d.h} rx={d.rx} fill={col(d.c)} opacity={o} stroke={d.stroke ? col(d.stroke) : undefined} strokeWidth={d.sw} />;
          case 'path':
            return (
              <Path key={i} d={d.d} stroke={col(d.c)} strokeWidth={d.w} fill={d.fill ? col(d.fill) : 'none'} strokeLinecap="round" strokeLinejoin="round" opacity={o} />
            );
          case 'text':
            return (
              <SvgText key={i} x={d.x} y={d.y} fill={col(d.c)} fontSize={d.s} fontWeight={d.bold ? '700' : '400'} textAnchor="middle">
                {d.text}
              </SvgText>
            );
          default:
            return null;
        }
      })}
    </Svg>
  );
}
