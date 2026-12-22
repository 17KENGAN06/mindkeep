import { useTranslation } from 'react-i18next';
import { APP_STORE_URL, googlePlayUrl, type StorePlacement } from '@/config/mobileApp';
import { useLocalePath } from '@/seo/useLocalePath';

/**
 * Official App Store and Google Play badge artwork, shown as two buttons of exactly the same
 * size. Each button is black with the badges' own grey outline; inside, only the logo and the
 * lettering of the official file are shown (cropped by its measured box) and centred, so both
 * buttons look alike although the original files have different proportions.
 */
type Art = {
  src: string;
  /** Logo + lettering box inside the file, in file units: left, top, width, height; plus file size. */
  box: { x: number; y: number; w: number; h: number; fileW: number; fileH: number };
};

const APPLE: Art = {
  src: '/badges/app-store.svg',
  box: { x: 9.9, y: 8.4, w: 99.6, h: 25.1, fileW: 119.664, fileH: 40 },
};

const GOOGLE: Art = {
  src: '/badges/google-play.png',
  box: { x: 83, y: 70, w: 483, h: 114, fileW: 646, fileH: 250 },
};

/** Button and lettering heights. `lg` is compact on phones and larger from the `sm` breakpoint. */
const SIZES = {
  sm: { button: 'h-11 w-[8.75rem]', art: 'h-[1.5625rem]' },
  lg: { button: 'h-11 w-[8.75rem] sm:h-14 sm:w-[11.125rem]', art: 'h-[1.5625rem] sm:h-8' },
} as const;

type Size = keyof typeof SIZES;

function StoreButton({ href, label, art, size }: { href: string; label: string; art: Art; size: Size }) {
  const { x, y, w, h, fileW, fileH } = art.box;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      className={`inline-flex shrink-0 items-center justify-center rounded-[0.6rem] border border-[#a6a6a6] bg-black transition hover:-translate-y-0.5 hover:shadow-[0_14px_34px_-16px_var(--app-accent)] focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:outline-none ${SIZES[size].button}`}
    >
      <span className={`relative block overflow-hidden ${SIZES[size].art}`} style={{ aspectRatio: `${w} / ${h}` }}>
        <img
          src={art.src}
          alt=""
          draggable={false}
          className="absolute max-w-none select-none"
          style={{
            width: `${(fileW / w) * 100}%`,
            height: `${(fileH / h) * 100}%`,
            left: `${(-x / w) * 100}%`,
            top: `${(-y / h) * 100}%`,
          }}
        />
      </span>
    </a>
  );
}

type StoreBadgesProps = {
  placement: StorePlacement;
  size?: Size;
  className?: string;
};

export function StoreBadges({ placement, size = 'sm', className = '' }: StoreBadgesProps) {
  const { t } = useTranslation();
  const { lang } = useLocalePath();
  return (
    <div className={`flex flex-wrap items-center gap-2.5 ${className}`}>
      <StoreButton href={APP_STORE_URL} label={t('app.getOnAppStore')} art={APPLE} size={size} />
      <StoreButton href={googlePlayUrl(placement, lang)} label={t('app.getOnPlay')} art={GOOGLE} size={size} />
    </div>
  );
}
