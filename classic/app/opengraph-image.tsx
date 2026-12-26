import { ImageResponse } from 'next/og';

export const dynamic = 'force-static';
export const alt = 'Sai Manish Reddy M — Software, AI and field notes';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function Preview() {
  return new ImageResponse(
    <div style={{
      display: 'flex', width: '100%', height: '100%', flexDirection: 'column',
      justifyContent: 'space-between', padding: 80, color: '#211943',
      background: 'linear-gradient(115deg, #faf9ff, #d8ceff)',
    }}>
      <div style={{ fontSize: 30, letterSpacing: 4, color: '#5735af' }}>MSAIMANISH.TECH</div>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ fontSize: 100, fontWeight: 700, letterSpacing: -5 }}>Sai Manish Reddy M</div>
        <div style={{ fontSize: 42, marginTop: 16 }}>Software, AI and field notes</div>
      </div>
    </div>,
    size,
  );
}
