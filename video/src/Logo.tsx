import { AbsoluteFill, Img, staticFile } from 'remotion';

// Square logo for profile pictures. The tile's own colour fills the corners, because the app
// crops a circle; the mark is a little larger than in the tile.
function Mark({ size, round }: { size: number; round?: boolean }) {
  return (
    <div style={{ width: size, height: size, overflow: 'hidden', borderRadius: round ? '50%' : 0, background: '#07110d', flex: 'none' }}>
      <Img src={staticFile('logo.svg')} style={{ display: 'block', width: size, height: size, transform: 'scale(1.1)' }} />
    </div>
  );
}

export const InstagramLogo = () => <Mark size={1080} />;

/** How it looks in Instagram's circle at different sizes; only for checking. */
export const LogoCheck = () => (
  <AbsoluteFill style={{ background: '#0b0f14', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 60 }}>
    <Mark size={400} round />
    <Mark size={150} round />
    <Mark size={56} round />
  </AbsoluteFill>
);
