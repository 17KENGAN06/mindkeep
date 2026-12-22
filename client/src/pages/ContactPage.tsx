import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BotGuard } from '@/components/auth/BotGuard';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { Reveal } from '@/components/motion/Reveal';
import { Button } from '@/components/ui/Button';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { contactApi } from '@/api/contact';
import { CONTACT_INBOX, CONTACT_TOPICS, inboxForTopic, type ContactTopic } from '@/config/contact';
import { mapContactError } from '@/features/contact/mapContactError';
import { PAGE_SHELL, PAGE_SHELL_Y } from '@/config/layout';
import { createContactFormSchema, type ContactFormValues } from '@/schemas/contact';
import { useLocalePath } from '@/seo/useLocalePath';

export function ContactPage() {
  const { localize } = useLocalePath();
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const schema = createContactFormSchema(t);
  const presetTopic = searchParams.get('topic');
  const initialTopic = presetTopic && CONTACT_TOPICS.includes(presetTopic as ContactTopic) ? presetTopic : '';
  const [botToken, setBotToken] = useState<string | null>(null);
  const [humanChecked, setHumanChecked] = useState(false);
  const [botError, setBotError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | undefined>();
  const [sent, setSent] = useState(false);
  const challengeReady = botToken !== null;

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ContactFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      topic: initialTopic,
      name: '',
      email: '',
      message: '',
      exceptionAck: false,
      noUnusedRefundAck: false,
      website: '',
    },
  });

  const topic = useWatch({ control, name: 'topic' });
  const destination = topic ? inboxForTopic(topic as ContactTopic) : null;

  const onSubmit = handleSubmit(async (values) => {
    setFormError(undefined);
    setBotError(undefined);

    if (!humanChecked) {
      setBotError(t('auth.bot.humanRequired'));
      return;
    }

    if (!botToken) {
      setBotError(t('auth.bot.challengeFailed'));
      return;
    }

    try {
      await contactApi.send({
        topic: values.topic as ContactTopic,
        name: values.name.trim(),
        email: values.email.trim(),
        message: values.message.trim(),
        exceptionAck: values.exceptionAck,
        noUnusedRefundAck: values.noUnusedRefundAck,
        botToken,
        website: values.website ?? '',
      });
      setSent(true);
    } catch (error) {
      setFormError(mapContactError(error, t));
    }
  });

  return (
    <div className="min-h-dvh overflow-x-hidden">
      <div className={`${PAGE_SHELL} ${PAGE_SHELL_Y}`}>
        <PublicHeader />

        <Reveal className="mt-12 max-w-3xl sm:mt-16">
          <p className="font-display text-xs tracking-[0.24em] text-brand-500 uppercase">
            {t('contact.eyebrow')}
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            {t('contact.title')}
          </h1>
          <p className="mt-5 text-base leading-relaxed text-muted sm:text-lg">{t('contact.intro')}</p>
        </Reveal>

        <div className="mt-10 grid items-start gap-8 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] xl:gap-12">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
            <a
              href={`mailto:${CONTACT_INBOX.partnership}`}
              className="glass-panel rounded-2xl p-5 no-underline transition hover:ring-1 hover:ring-brand-300"
            >
              <p className="text-sm font-semibold text-ink">{t('contact.partnershipTitle')}</p>
              <p className="mt-2 text-sm leading-relaxed text-muted">{t('contact.partnershipBody')}</p>
              <p className="mt-3 break-all text-sm font-medium text-brand-500">{CONTACT_INBOX.partnership}</p>
            </a>
            <a
              href={`mailto:${CONTACT_INBOX.support}`}
              className="glass-panel rounded-2xl p-5 no-underline transition hover:ring-1 hover:ring-brand-300"
            >
              <p className="text-sm font-semibold text-ink">{t('contact.supportTitle')}</p>
              <p className="mt-2 text-sm leading-relaxed text-muted">{t('contact.supportBody')}</p>
              <p className="mt-3 break-all text-sm font-medium text-brand-500">{CONTACT_INBOX.support}</p>
            </a>
            <Link
              to={localize('/refund')}
              className="glass-panel rounded-2xl p-5 no-underline transition hover:ring-1 hover:ring-brand-300 sm:col-span-2 xl:col-span-1"
            >
              <p className="text-sm font-semibold text-ink">{t('contact.billingTitle')}</p>
              <p className="mt-2 text-sm leading-relaxed text-muted">{t('contact.billingBody')}</p>
              <p className="mt-3 text-sm font-medium text-brand-500">{t('footer.refund')}</p>
            </Link>
          </div>

          <Reveal delayMs={80}>
            {sent ? (
              <div className="glass-panel rounded-3xl p-5 sm:p-6">
                <h2 className="text-xl font-semibold text-ink">{t('contact.successTitle')}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted sm:text-base">
                  {t('contact.successBody')}
                </p>
                <Link
                  to={localize('/')}
                  className="mt-5 inline-flex min-h-11 items-center text-sm font-semibold text-brand-500 no-underline"
                >
                  ← {t('nav.home')}
                </Link>
              </div>
            ) : (
              <form className="relative space-y-4 rounded-3xl bg-panel p-5 shadow-sm ring-1 ring-line sm:p-6" onSubmit={onSubmit} noValidate>
                <Controller
                  name="topic"
                  control={control}
                  render={({ field }) => (
                    <Select
                      label={t('contact.fields.topic')}
                      placeholder={t('contact.placeholders.topic')}
                      error={errors.topic?.message}
                      options={[
                        { value: 'partnership', label: t('contact.topics.partnership') },
                        { value: 'bug', label: t('contact.topics.bug') },
                        { value: 'question', label: t('contact.topics.question') },
                        { value: 'billing', label: t('contact.topics.billing') },
                      ]}
                      name={field.name}
                      value={field.value ?? ''}
                      onChange={field.onChange}
                    />
                  )}
                />
                {destination ? (
                  <p className="text-xs text-muted">{t('contact.destination', { email: destination })}</p>
                ) : null}

                <Input
                  label={t('contact.fields.name')}
                  autoComplete="name"
                  error={errors.name?.message}
                  {...register('name')}
                />
                <Input
                  label={t('contact.fields.email')}
                  type="email"
                  autoComplete="email"
                  error={errors.email?.message}
                  {...register('email')}
                />
                {topic === 'billing' ? (
                  <div className="space-y-3 rounded-2xl bg-brand-50/70 p-4 text-sm leading-relaxed text-ink ring-1 ring-brand-500/20">
                    <p>{t('contact.billingWarning')}</p>
                    <Link to={localize('/refund')} className="font-semibold text-brand-500 no-underline">
                      {t('footer.refund')}
                    </Link>
                  </div>
                ) : null}

                <Textarea
                  label={t('contact.fields.message')}
                  placeholder={
                    topic === 'billing' ? t('contact.placeholders.billing') : t('contact.placeholders.message')
                  }
                  rows={8}
                  className="min-h-40"
                  error={errors.message?.message}
                  {...register('message')}
                />

                {topic === 'billing' ? (
                  <div className="space-y-3">
                    <label className="flex items-start gap-3 text-sm leading-relaxed text-ink">
                      <input type="checkbox" className="mt-1 h-4 w-4 accent-brand-500" {...register('exceptionAck')} />
                      <span>{t('contact.billing.exceptionAck')}</span>
                    </label>
                    {errors.exceptionAck?.message ? (
                      <p className="text-sm text-red-700">{errors.exceptionAck.message}</p>
                    ) : null}
                    <label className="flex items-start gap-3 text-sm leading-relaxed text-ink">
                      <input
                        type="checkbox"
                        className="mt-1 h-4 w-4 accent-brand-500"
                        {...register('noUnusedRefundAck')}
                      />
                      <span>{t('contact.billing.noUnusedRefundAck')}</span>
                    </label>
                    {errors.noUnusedRefundAck?.message ? (
                      <p className="text-sm text-red-700">{errors.noUnusedRefundAck.message}</p>
                    ) : null}
                  </div>
                ) : null}

                <input
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden
                  className="pointer-events-none absolute -left-[624.9375rem] h-0 w-0 opacity-0"
                  {...register('website')}
                />

                <BotGuard
                  onReady={setBotToken}
                  humanChecked={humanChecked}
                  onHumanCheckedChange={setHumanChecked}
                  error={botError}
                />

                <ErrorMessage message={formError} />

                <Button type="submit" isLoading={isSubmitting} disabled={!challengeReady} className="w-full">
                  {t('contact.send')}
                </Button>
              </form>
            )}
          </Reveal>
        </div>

        <Link to={localize('/')} className="mt-8 inline-flex min-h-11 items-center text-sm font-semibold text-brand-500 no-underline">
          ← {t('nav.home')}
        </Link>
        <SiteFooter embedded />
      </div>
    </div>
  );
}
