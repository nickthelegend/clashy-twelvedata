import Svg, { Circle, Path, Polyline, Line } from 'react-native-svg';

type P = { size?: number; color?: string; stroke?: number };
const base = (s = 24) => ({ width: s, height: s, viewBox: '0 0 24 24', fill: 'none' as const });

export const Swords = ({ size, color = '#fff', stroke = 2.2 }: P) => (
  <Svg {...base(size)} stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">
    <Polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5" />
    <Line x1="13" x2="19" y1="19" y2="13" /><Line x1="16" x2="20" y1="16" y2="20" /><Line x1="19" x2="21" y1="21" y2="19" />
    <Polyline points="14.5 6.5 18 3 21 3 21 6 17.5 9.5" />
    <Line x1="5" x2="9" y1="14" y2="18" /><Line x1="7" x2="4" y1="17" y2="20" /><Line x1="3" x2="5" y1="19" y2="21" />
  </Svg>
);
export const Home = ({ size, color = '#fff' }: P) => (
  <Svg {...base(size)} stroke={color} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M4 11.5 12 4l8 7.5V20a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" />
  </Svg>
);
export const Chat = ({ size, color = '#fff' }: P) => (
  <Svg {...base(size)} stroke={color} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1 1 21 12z" /><Path d="M8.5 11h7M8.5 14.5h4" />
  </Svg>
);
export const Shield = ({ size, color = '#fff' }: P) => (
  <Svg {...base(size)} stroke={color} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.2 7.5 9.5 4.3-1.3 7.5-4.9 7.5-9.5V6z" /><Path d="m9 12 2 2 4-4" />
  </Svg>
);
export const Crown = ({ size, color = '#fff' }: P) => (
  <Svg {...base(size)} stroke={color} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round">
    <Path d="m3 7 4.5 4L12 4l4.5 7L21 7l-2 11H5z" /><Path d="M5 21h14" />
  </Svg>
);
export const Bell = ({ size, color = '#fff' }: P) => (
  <Svg {...base(size)} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><Path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
  </Svg>
);
export const Search = ({ size, color = '#fff' }: P) => (
  <Svg {...base(size)} stroke={color} strokeWidth={2.2} strokeLinecap="round"><Circle cx="11" cy="11" r="7" /><Path d="m20 20-3.5-3.5" /></Svg>
);
export const Back = ({ size, color = '#fff' }: P) => (
  <Svg {...base(size)} stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round"><Path d="m15 18-6-6 6-6" /></Svg>
);
export const Bolt = ({ size, color = '#fff' }: P) => (
  <Svg {...base(size)} fill={color}><Path d="M13 2 4 14h6l-1 8 9-12h-6z" /></Svg>
);
export const Del = ({ size, color = '#fff' }: P) => (
  <Svg {...base(size)} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><Path d="M21 4H8l-7 8 7 8h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z" /><Path d="m18 9-6 6M12 9l6 6" /></Svg>
);
export const User = ({ size, color = '#fff' }: P) => (
  <Svg {...base(size)} stroke={color} strokeWidth={2.1} strokeLinecap="round"><Circle cx="12" cy="8" r="4" /><Path d="M4 21a8 8 0 0 1 16 0" /></Svg>
);
export const WalletI = ({ size, color = '#fff' }: P) => (
  <Svg {...base(size)} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><Path d="M3 7a2 2 0 0 1 2-2h13a1 1 0 0 1 1 1v3" /><Path d="M3 7v11a2 2 0 0 0 2 2h14a1 1 0 0 0 1-1v-3" /><Path d="M21 10h-5a2 2 0 0 0 0 4h5z" /></Svg>
);
export const Collapse = ({ size, color = '#fff', open = true }: P & { open?: boolean }) => (
  <Svg {...base(size)} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><Path d="M3 4h18v16H3z" /><Path d="M9 4v16" /><Path d={open ? 'm16 10-2 2 2 2' : 'm14 10 2 2-2 2'} /></Svg>
);
export const Reply = ({ size = 18, color = '#fff' }: P) => (
  <Svg {...base(size)} stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M4 5h16v11H9l-5 4z" />
  </Svg>
);
export const Heart = ({ size = 18, color = '#fff', filled }: P & { filled?: boolean }) => (
  <Svg {...base(size)} stroke={color} fill={filled ? color : 'none'} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M12 20s-7.5-4.6-7.5-10.1A4.4 4.4 0 0 1 12 7.2a4.4 4.4 0 0 1 7.5 2.7C19.5 15.4 12 20 12 20z" />
  </Svg>
);
export const Share = ({ size = 18, color = '#fff' }: P) => (
  <Svg {...base(size)} stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M12 15V4M7.5 8.5 12 4l4.5 4.5" /><Path d="M5 13v6a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6" />
  </Svg>
);
export const More = ({ size = 18, color = '#fff' }: P) => (
  <Svg {...base(size)} fill={color}>
    <Circle cx="5" cy="12" r="1.6" /><Circle cx="12" cy="12" r="1.6" /><Circle cx="19" cy="12" r="1.6" />
  </Svg>
);
export const Jar = ({ size = 22, color = '#fff' }: P) => (
  <Svg {...base(size)} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M8 4h8M9 4v2.5C6.5 7.5 5 9.6 5 12.5V18a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5.5c0-2.9-1.5-5-4-6V4" /><Path d="M9.5 13h5" />
  </Svg>
);
export const Plus = ({ size = 22, color = '#fff' }: P) => (
  <Svg {...base(size)} stroke={color} strokeWidth={2.4} strokeLinecap="round"><Path d="M12 5v14M5 12h14" /></Svg>
);
export const ArrowUp = ({ size = 22, color = '#fff' }: P) => (
  <Svg {...base(size)} stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round"><Path d="M12 19V5M6 11l6-6 6 6" /></Svg>
);
export const ArrowDown = ({ size = 22, color = '#fff' }: P) => (
  <Svg {...base(size)} stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round"><Path d="M12 5v14M6 13l6 6 6-6" /></Svg>
);
export const Copy = ({ size = 18, color = '#fff' }: P) => (
  <Svg {...base(size)} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><Path d="M9 9h10v10H9z" /><Path d="M5 15V5h10" /></Svg>
);
export const Gear = ({ size = 20, color = '#fff' }: P) => (
  <Svg {...base(size)} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <Circle cx="12" cy="12" r="3" />
    <Path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </Svg>
);
// Chat composer: the emoji / sticker keyboard toggles and its strips
export const Smile = ({ size, color = '#fff', stroke = 2 }: P) => (
  <Svg {...base(size)} stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">
    <Circle cx="12" cy="12" r="9.2" /><Path d="M8.2 14.2a4.6 4.6 0 0 0 7.6 0" /><Line x1="9" x2="9.01" y1="9.6" y2="9.6" strokeWidth={2.8} /><Line x1="15" x2="15.01" y1="9.6" y2="9.6" strokeWidth={2.8} />
  </Svg>
);
export const StickerI = ({ size, color = '#fff', stroke = 2 }: P) => (
  <Svg {...base(size)} stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M20.8 12.6V8a5 5 0 0 0-5-5H8a5 5 0 0 0-5 5v8a5 5 0 0 0 5 5h4.6z" /><Path d="M12.6 21v-3.4a5 5 0 0 1 5-5h3.2" />
    <Line x1="8.6" x2="8.61" y1="9.4" y2="9.4" strokeWidth={2.8} /><Line x1="14.4" x2="14.41" y1="9.4" y2="9.4" strokeWidth={2.8} />
  </Svg>
);
export const KeyboardI = ({ size, color = '#fff', stroke = 2 }: P) => (
  <Svg {...base(size)} stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M4 5.5h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2z" />
    <Path d="M6 9.5h.01M9.4 9.5h.01M12.8 9.5h.01M16.2 9.5h.01M18 9.5h.01M7.6 12.6h.01M11 12.6h.01M14.4 12.6h.01M8 15.6h8" strokeWidth={2.4} />
  </Svg>
);
export const Clock = ({ size, color = '#fff', stroke = 2 }: P) => (
  <Svg {...base(size)} stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round"><Circle cx="12" cy="12" r="9" /><Polyline points="12 7 12 12 15.5 14" /></Svg>
);
export const Star = ({ size, color = '#fff', stroke = 2, fill = 'none' }: P & { fill?: string }) => (
  <Svg {...base(size)} stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" fill={fill}>
    <Path d="m12 3.2 2.7 5.5 6 .9-4.3 4.2 1 6-5.4-2.8-5.4 2.8 1-6L3.3 9.6l6-.9z" />
  </Svg>
);
export const Clip = ({ size, color = '#fff', stroke = 2 }: P) => (
  <Svg {...base(size)} stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">
    <Path d="m20.2 11.4-8 8a5.2 5.2 0 0 1-7.4-7.4l8.4-8.4a3.5 3.5 0 0 1 4.9 4.9l-8.4 8.4a1.7 1.7 0 0 1-2.5-2.5l7.7-7.6" />
  </Svg>
);
/** The send arrow: a paper plane, filled. */
export const Plane = ({ size, color = '#fff' }: P) => (
  <Svg {...base(size)} fill={color} stroke="none"><Path d="M3.4 20.4 21 12 3.4 3.6l.1 6.6L15 12 3.5 13.8z" /></Svg>
);
/** Read receipts: one check when sent, two when they've read it. */
export const Ticks = ({ size = 16, color = '#fff', double }: P & { double?: boolean }) => (
  <Svg width={size * 1.15} height={size} viewBox="0 0 18 16" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
    {double ? <><Path d="m1.6 8.6 3.4 3.4 7-8" /><Path d="m7.6 11.4.6.6 7-8" /></> : <Path d="m3.6 8.6 3.4 3.4 7-8" />}
  </Svg>
);
export const ReplyArrow = ({ size = 18, color = '#fff' }: P) => (
  <Svg {...base(size)} stroke={color} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round"><Path d="M9 14 4 9l5-5" /><Path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></Svg>
);
/** A trade call: a rising line with its arrowhead. */
export const TrendUp = ({ size = 22, color = '#fff', stroke = 2.2 }: P) => (
  <Svg {...base(size)} stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round"><Path d="M3 17l6-6 4 4 8-8" /><Path d="M15 7h6v6" /></Svg>
);
export const Eye = ({ size = 18, color = '#fff', off }: P & { off?: boolean }) => (
  <Svg {...base(size)} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><Circle cx={12} cy={12} r={3} />
    {off ? <Line x1={3} y1={3} x2={21} y2={21} /> : null}
  </Svg>
);
