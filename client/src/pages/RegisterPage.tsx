import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BotGuard } from '@/components/auth/BotGuard';
import { EmailAuthSection } from '@/components/auth/EmailAuthSection';
import { env } from '@/config/env';
import { GoogleSignIn } from '@/components/auth/GoogleSignIn';
import { Button } from '@/components/ui/Button';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { Input } from '@/components/ui/Input';
import { mapAuthError } from '@/features/auth/mapAuthError';
import { useAuth } from '@/features/auth/useAuth';
import { createRegisterSchema, type RegisterFormValues } from '@/schemas/auth';
import { TrialNote } from '@/components/billing/TrialNote';
import { USER_NAME_MAX } from '@/utils/name';

function detectTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Helsinki';
  } catch {
    return 'Europe/Helsinki';
  }
}

export function RegisterPage() {
  const { t, i18n } = useTranslation();
  const { googleLogin, register: registerUser } = useAuth();
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [botToken, setBotToken] = useState<string | null>(null);
  const [humanChecked, setHumanChecked] = useState(false);
  const [botError, setBotError] = useState<string | undefined>();
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const defaultTimezone = useMemo(() => detectTimezone(), []);
  const challengeReady = botToken !== null;

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(createRegisterSchema(t)),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      confirmPassword: '',
      timezone: defaultTimezone,
      website: '',
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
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
      await registerUser({
        name: values.name,
        email: values.email,
        password: values.password,
        confirmPassword: values.confirmPassword,
        timezone: values.timezone,
        locale: i18n.resolvedLanguage ?? i18n.language,
        botToken,
        website: values.website ?? '',
      });
      setPendingEmail(values.email);
    } catch (error) {
      setFormError(mapAuthError(error, t));
    }
  });

  const handleGoogleCredential = async (credential: string) => {
    setGoogleError(null);
    setIsGoogleLoading(true);
    try {
      await googleLogin({ credential, timezone: defaultTimezone });
      void navigate('/dashboard');
    } catch (error) {
      setGoogleError(mapAuthError(error, t));
    } finally {
      setIsGoogleLoading(false);
    }
  };

  if (pendingEmail) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-semibold text-ink sm:text-2xl">{t('auth.checkEmailTitle')}</h1>
        <p className="text-sm leading-relaxed text-muted">
          {t('auth.checkEmailBody', { email: pendingEmail })}
        </p>
        <p className="text-sm text-muted">
          <Link to="/login" className="font-medium text-brand-700">
            {t('nav.login')}
          </Link>
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-ink sm:text-2xl">{t('auth.registerTitle')}</h1>
        <p className="mt-1 text-sm text-muted">{t('auth.registerSubtitle')}</p>
        <TrialNote className="mt-3" />
      </div>

      <div className="space-y-3">
        <GoogleSignIn
          showDivider={false}
          onCredential={(credential) => void handleGoogleCredential(credential)}
          onError={() => setGoogleError(t('auth.errors.googleUnavailable'))}
          disabled={isGoogleLoading}
        />
        <ErrorMessage message={googleError ?? undefined} />
      </div>

      <EmailAuthSection defaultOpen={!env.googleClientId}>
        <form className="relative space-y-4" onSubmit={onSubmit} noValidate>
          <Input
            label={t('auth.name')}
            autoComplete="name"
            maxLength={USER_NAME_MAX}
            error={errors.name?.message}
            {...register('name')}
          />
          <Input
            label={t('auth.email')}
            type="email"
            autoComplete="email"
            error={errors.email?.message}
            {...register('email')}
          />
          <Input
            label={t('auth.password')}
            type="password"
            autoComplete="new-password"
            hint={t('auth.passwordHint')}
            error={errors.password?.message}
            {...register('password')}
          />
          <Input
            label={t('auth.confirmPassword')}
            type="password"
            autoComplete="new-password"
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />
          <Input
            label={t('auth.timezone')}
            error={errors.timezone?.message}
            {...register('timezone')}
          />

          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden
            className="pointer-events-none absolute -left-[9999px] h-0 w-0 opacity-0"
            {...register('website')}
          />

          <BotGuard
            onReady={setBotToken}
            humanChecked={humanChecked}
            onHumanCheckedChange={setHumanChecked}
            error={botError}
          />

          <ErrorMessage message={formError ?? undefined} />

          <Button
            type="submit"
            className="w-full"
            isLoading={isSubmitting}
            disabled={!challengeReady}
          >
            {t('auth.submitRegister')}
          </Button>
        </form>
      </EmailAuthSection>

      <p className="text-sm text-muted">
        {t('auth.hasAccount')}{' '}
        <Link to="/login" className="font-medium text-brand-700">
          {t('nav.login')}
        </Link>
      </p>
    </div>
  );
}
