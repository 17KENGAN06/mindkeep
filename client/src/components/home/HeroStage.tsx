import { motion, useReducedMotion } from 'motion/react';
import { CheckSquare, GraduationCap, Wallet } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/** Product atmosphere for the hero — full stage on desktop, compact strip on mobile. */
export function HeroStage() {
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion();

  return (
    <>
      {/* Phones: a stack. Tablets in portrait (md): the three cards side by side across the full
          width, under the text and on its left edge. Small laptops (lg): a stack in the right column. */}
      <div className="relative mt-2 xl:hidden">
        <div className="mx-auto grid w-full max-w-md gap-3 md:max-w-none md:grid-cols-3 md:gap-4 lg:ml-auto lg:mr-0 lg:max-w-md lg:grid-cols-1 lg:gap-3">
          <article className="rounded-2xl border border-line/80 bg-panel/80 p-4 backdrop-blur-md">
            <div className="flex items-center gap-2 text-brand-500">
              <CheckSquare className="h-4 w-4 shrink-0" aria-hidden />
              <p className="text-[0.6875rem] font-semibold tracking-[0.16em] uppercase">
                {t('home.heroVisual.tasksTitle')}
              </p>
            </div>
            <ul className="mt-3 space-y-2">
              {[t('home.heroVisual.tasksItem1'), t('home.heroVisual.tasksItem2')].map((item) => (
                <li key={item} className="flex items-start gap-2 text-sm text-ink">
                  <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border border-brand-500/50 bg-brand-500/15" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </article>

          <article className="rounded-2xl border border-line/80 bg-panel/80 p-4 backdrop-blur-md">
            <div className="flex items-center gap-2 text-brand-500">
              <GraduationCap className="h-4 w-4 shrink-0" aria-hidden />
              <p className="text-[0.6875rem] font-semibold tracking-[0.16em] uppercase">
                {t('home.heroVisual.reviewTitle')}
              </p>
            </div>
            <p className="mt-3 text-sm font-medium text-ink">{t('home.heroVisual.reviewQuestion')}</p>
            <p className="mt-2 rounded-xl border border-dashed border-brand-500/40 bg-brand-50/40 px-3 py-2 text-xs text-muted">
              {t('home.heroVisual.reviewHint')}
            </p>
          </article>

          <article className="rounded-2xl border border-line/80 bg-panel/80 p-4 backdrop-blur-md">
            <div className="flex items-center gap-2 text-brand-500">
              <Wallet className="h-4 w-4 shrink-0" aria-hidden />
              <p className="text-[0.6875rem] font-semibold tracking-[0.16em] uppercase">
                {t('home.heroVisual.financeTitle')}
              </p>
            </div>
            <p className="mt-3 text-xs text-muted">{t('home.heroVisual.financeLabel')}</p>
            <p className="mt-1 font-display text-2xl font-semibold text-ink">
              {t('home.heroVisual.financeValue')}
            </p>
          </article>
        </div>
      </div>

      {/* Desktop floating stage */}
      <div className="relative mx-auto hidden h-full min-h-[30rem] w-full max-w-none xl:block">
        <div aria-hidden className="home-halo absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />

        <motion.div
          className="absolute top-[8%] left-[6%] z-20 home-card home-float-card w-[72%] rounded-[1.5rem] border border-line/80 bg-panel/90 p-4 shadow-[0_20px_60px_-28px_rgba(0,0,0,0.55)] backdrop-blur-md"
          initial={reduceMotion ? false : { opacity: 0, y: 28, rotate: -2 }}
          animate={
            reduceMotion
              ? { opacity: 1, y: 0, rotate: -2 }
              : { opacity: 1, y: [0, -8, 0], rotate: -2 }
          }
          transition={
            reduceMotion
              ? { duration: 0.4 }
              : {
                  opacity: { duration: 0.7, delay: 0.2, ease: [0.22, 1, 0.36, 1] },
                  y: { duration: 7.5, repeat: Infinity, ease: 'easeInOut', delay: 0.9 },
                  rotate: { duration: 0.7, delay: 0.2 },
                }
          }
        >
          <div className="flex items-center gap-2 text-brand-500">
            <CheckSquare className="h-4 w-4" aria-hidden />
            <p className="text-[0.6875rem] font-semibold tracking-[0.18em] uppercase">
              {t('home.heroVisual.tasksTitle')}
            </p>
          </div>
          <ul className="mt-3 space-y-2.5">
            {[t('home.heroVisual.tasksItem1'), t('home.heroVisual.tasksItem2')].map((item) => (
              <li key={item} className="flex items-center gap-2.5 text-sm text-ink">
                <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border border-brand-500/50 bg-brand-500/15" />
                <span className="truncate">{item}</span>
              </li>
            ))}
          </ul>
        </motion.div>

        <motion.div
          className="absolute top-[38%] right-[2%] z-30 home-card home-float-card w-[68%] rounded-[1.5rem] border border-line/80 bg-panel/95 p-4 shadow-[0_24px_70px_-30px_rgba(0,0,0,0.6)] backdrop-blur-md"
          initial={reduceMotion ? false : { opacity: 0, y: 32, rotate: 3 }}
          animate={
            reduceMotion
              ? { opacity: 1, y: 0, rotate: 3 }
              : { opacity: 1, y: [0, 10, 0], rotate: 3 }
          }
          transition={
            reduceMotion
              ? { duration: 0.4 }
              : {
                  opacity: { duration: 0.7, delay: 0.35, ease: [0.22, 1, 0.36, 1] },
                  y: { duration: 8.5, repeat: Infinity, ease: 'easeInOut', delay: 1.1 },
                  rotate: { duration: 0.7, delay: 0.35 },
                }
          }
        >
          <div className="flex items-center gap-2 text-brand-500">
            <GraduationCap className="h-4 w-4" aria-hidden />
            <p className="text-[0.6875rem] font-semibold tracking-[0.18em] uppercase">
              {t('home.heroVisual.reviewTitle')}
            </p>
          </div>
          <p className="mt-3 text-sm font-medium text-ink">{t('home.heroVisual.reviewQuestion')}</p>
          <div className="mt-3 rounded-xl border border-dashed border-brand-500/40 bg-brand-50/40 px-3 py-2 text-xs text-muted">
            {t('home.heroVisual.reviewHint')}
          </div>
        </motion.div>

        <motion.div
          className="absolute bottom-[6%] left-[14%] z-10 home-card home-float-card w-[62%] rounded-[1.5rem] border border-line/80 bg-panel/90 p-4 shadow-[0_18px_50px_-26px_rgba(0,0,0,0.5)] backdrop-blur-md"
          initial={reduceMotion ? false : { opacity: 0, y: 24, rotate: -1.5 }}
          animate={
            reduceMotion
              ? { opacity: 1, y: 0, rotate: -1.5 }
              : { opacity: 1, y: [0, -6, 0], rotate: -1.5 }
          }
          transition={
            reduceMotion
              ? { duration: 0.4 }
              : {
                  opacity: { duration: 0.7, delay: 0.5, ease: [0.22, 1, 0.36, 1] },
                  y: { duration: 9, repeat: Infinity, ease: 'easeInOut', delay: 1.3 },
                  rotate: { duration: 0.7, delay: 0.5 },
                }
          }
        >
          <div className="flex items-center gap-2 text-brand-500">
            <Wallet className="h-4 w-4" aria-hidden />
            <p className="text-[0.6875rem] font-semibold tracking-[0.18em] uppercase">
              {t('home.heroVisual.financeTitle')}
            </p>
          </div>
          <p className="mt-3 text-xs text-muted">{t('home.heroVisual.financeLabel')}</p>
          <p className="mt-1 font-display text-2xl font-semibold text-ink">
            {t('home.heroVisual.financeValue')}
          </p>
        </motion.div>
      </div>
    </>
  );
}
