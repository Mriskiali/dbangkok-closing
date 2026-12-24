// Gambar buah dan minuman yang digambar sendiri (SVG), supaya tidak bergantung pada emoji bawaan HP.
import React from 'react';
import Svg, { Path, Circle, Ellipse, Rect, G } from 'react-native-svg';

const LEAF = '#3FA66B';
const STEM = '#7A4B25';

const ART = {
  mangga: (
    <G>
      <Path d="M24 7c-8 0-16 7-16 18 0 9 6 16 15 16 11 0 18-9 16-21-1-8-7-13-15-13z" fill="#F59E1B" transform="rotate(-18 24 24)" />
      <Path d="M24 7c-8 0-16 7-16 18 0 4 1.5 7 4 9.5C11 20 17 9 28 8c-1.3-.7-2.6-1-4-1z" fill="#FF6B3D" transform="rotate(-18 24 24)" />
      <Path d="M27 8c1-4 4-6 8-6-.5 4-3.5 7-8 6z" fill={LEAF} />
    </G>
  ),
  jambu: (
    <G>
      <Path d="M24 9c-9 0-14 7-14 16 0 9 6 15 14 15s14-6 14-15C38 16 33 9 24 9z" fill="#9BCB3A" />
      <Path d="M24 9c-9 0-14 7-14 16 0 3 .8 5.5 2 7.500C11.5 21 16 12 28 10c-1.2-.7-2.6-1-4-1z" fill="#C6E06A" />
      <Ellipse cx="24" cy="38.5" rx="2.6" ry="1.4" fill="#5E8A1E" />
      <Path d="M24 9c0-3 1-5 3-6" stroke={STEM} strokeWidth="2.2" strokeLinecap="round" fill="none" />
      <Path d="M27 4c3-2 6-1.5 8 .5-3 2-6 1.5-8-.5z" fill={LEAF} />
    </G>
  ),
  apel: (
    <G>
      <Path d="M24 14c-4-3-14-2-14 10 0 9 6 17 11 17 1.5 0 2-.8 3-.8s1.5.8 3 .8c5 0 11-8 11-17 0-12-10-13-14-10z" fill="#E5383B" />
      <Path d="M13 22c0-5 4-7 7-6.5-4 2-6 6-6 11-1-1.5-1-3.5-1-4.500z" fill="#FF7B7E" />
      <Path d="M24 14c0-4 1-7 4-9" stroke={STEM} strokeWidth="2.2" strokeLinecap="round" fill="none" />
      <Path d="M28 8c3-3 7-2.5 9-.5-3 3-7 3-9 .5z" fill={LEAF} />
    </G>
  ),
  jeruk: (
    <G>
      <Circle cx="24" cy="26" r="15.5" fill="#FF9F1C" />
      <Path d="M12 22c1.5-6 7-9.5 12-9-5 1.5-9 5-10 11-1.2-.5-2-1.2-2-2z" fill="#FFC857" />
      <Path d="M24 11c-.5-2.5.5-4.5 2.5-5.5" stroke={STEM} strokeWidth="2" strokeLinecap="round" fill="none" />
      <Path d="M26 8c3-3 7-2.5 9 0-3 2.5-7 2.5-9 0z" fill={LEAF} />
    </G>
  ),
  lemon: (
    <G>
      <Path d="M5 25c0-4 3-5.5 5-6 3-6 9-8 14-8s11 2 14 8c2 .5 5 2 5 6s-3 5.5-5 6c-3 6-9 8-14 8s-11-2-14-8c-2-.5-5-2-5-6z" fill="#F7D31E" />
      <Path d="M12 22c2-5 7-8 13-8-6 1-10 4-12 10z" fill="#FFF07A" />
      <Path d="M30 12c2-3 5-4 8-3-1 3-4 4-8 3z" fill={LEAF} />
    </G>
  ),
  semangka: (
    <G>
      <Path d="M4 16h40c0 12-9 22-20 22S4 28 4 16z" fill="#2E8B57" />
      <Path d="M7 16h34c0 10-7.5 18-17 18S7 26 7 16z" fill="#FFE6E6" />
      <Path d="M9 16h30c0 8.5-6.5 15-15 15S9 24.5 9 16z" fill="#FF4D6D" />
      <Ellipse cx="18" cy="21" rx="1.3" ry="2" fill="#2B2B2B" />
      <Ellipse cx="24" cy="25" rx="1.3" ry="2" fill="#2B2B2B" />
      <Ellipse cx="30" cy="21" rx="1.3" ry="2" fill="#2B2B2B" />
    </G>
  ),
  nanas: (
    <G>
      <Path d="M24 4c-2 4-6 5-9 5 3 1 6 1 9-1 3 2 6 2 9 1-3 0-7-1-9-5z" fill={LEAF} />
      <Path d="M24 10c-2.5-4 0-8 .5-8 1 2 3 5 1 8z" fill="#2E8B57" />
      <Ellipse cx="24" cy="29" rx="12.5" ry="15.5" fill="#F5B82E" />
      <Path d="M16 22l16 14M20 17l14 12M14 29l12 11M32 22l-16 14M28 17L14 29M34 29L22 40" stroke="#C98710" strokeWidth="1.5" strokeLinecap="round" fill="none" />
    </G>
  ),
  anggur: (
    <G>
      <Circle cx="16" cy="22" r="6.5" fill="#7B4FBF" />
      <Circle cx="30" cy="22" r="6.5" fill="#8E5FD6" />
      <Circle cx="23" cy="29" r="6.5" fill="#7B4FBF" />
      <Circle cx="14" cy="34" r="5.5" fill="#8E5FD6" />
      <Circle cx="32" cy="34" r="5.5" fill="#7B4FBF" />
      <Circle cx="23" cy="40" r="5" fill="#8E5FD6" />
      <Circle cx="14" cy="20" r="1.8" fill="#fff" opacity=".45" />
      <Path d="M23 15c0-4 1-7 4-9" stroke={STEM} strokeWidth="2.2" strokeLinecap="round" fill="none" />
      <Path d="M27 8c3-3 7-2.5 9-.5-3 3-7 3-9 .5z" fill={LEAF} />
    </G>
  ),
  pisang: (
    <G>
      <Path d="M8 14c1 14 10 25 27 26 4 .2 7-1 9-3-3.5.5-6 0-9-1C22 33 17 25 15 12z" fill="#FFD84D" />
      <Path d="M8 14c1 14 10 25 27 26-14-3-21-14-21-26z" fill="#F2B705" />
      <Path d="M8 14c0-3 1.5-6 4-8l3 6z" fill={STEM} />
      <Path d="M44 37c1-1 1.5-2 1.5-3.500l-3 1z" fill={STEM} />
    </G>
  ),
  stroberi: (
    <G>
      <Path d="M24 42C13 36 8 28 8 21c0-5 4-8 9-8 3 0 5 1 7 2 2-1 4-2 7-2 5 0 9 3 9 8 0 7-5 15-16 21z" fill="#E63946" />
      <Path d="M17 22h.1M24 28h.1M31 22h.1M20 34h.1M28 34h.1" stroke="#FFD9A0" strokeWidth="2.4" strokeLinecap="round" />
      <Path d="M24 15c-5 1-9-1-11-4 4-1 8 0 11 2 3-2 7-3 11-2-2 3-6 5-11 4z" fill={LEAF} />
    </G>
  ),
  cabai: (
    <G>
      <Path d="M32 12c-12 0-22 12-22 26 0 3 2 4 4 3 2-1 3-3 4-6 4-9 10-14 16-15z" fill="#E63B2E" />
      <Path d="M32 12c6-1 11 2 13 8-4-3-8-4-13-3z" fill={LEAF} />
      <Path d="M32 12c2-2 3-5 3-8" stroke={STEM} strokeWidth="2.4" strokeLinecap="round" fill="none" />
    </G>
  ),
  minum: (
    <G>
      <Path d="M11 14h26l-3 28H14z" fill="#7FD1E8" />
      <Path d="M11 14h26l-.8 7H11.800z" fill="#CDEFF8" />
      <Rect x="9" y="10" width="30" height="5" rx="2.5" fill="#fff" stroke="#BFD9E0" strokeWidth="1.2" />
      <Path d="M27 10l4-8" stroke="#E5383B" strokeWidth="3" strokeLinecap="round" />
      <Rect x="17" y="24" width="7" height="7" rx="1.5" fill="#fff" opacity=".6" transform="rotate(-12 20 27)" />
    </G>
  ),
};

export function Fruit({ kind, size = 32 }) {
  const art = ART[kind];
  if (!art) return null;
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {art}
    </Svg>
  );
}
