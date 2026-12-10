import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { authApi } from '../api/auth';
import { ApiError } from '../api/client';
import { EMAIL_PATTERN } from '../auth/passwordRules';
import { AuthLayout } from '../components/AuthLayout';
import { Alert, SubmitButton, TextField } from '../components/FormControls';

function messageFor(err: unknown): string {
  if (err instanceof ApiError && err.code === 'TOO_MANY_REQUESTS') {
    return 'Too many attempts. Please wait a few minutes and try again.';
  }
  return err instanceof ApiError ? err.message : 'Something went wrong. Please try again.';
}

export function ForgotPasswordPage() {
  const location = useLocation();
  // The login page passes on the email typed there, so it doesn't have to be typed twice.
  const typed = (location.state as { email?: string } | null)?.email ?? '';

  const [email, setEmail] = useState(typed);
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState<{ email: string; message: string } | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    const value = email.trim();
    if (!value) {
      setFieldError('Email is required.');
      return;
    }
    if (!EMAIL_PATTERN.test(value)) {
      setFieldError('Enter a valid email address.');
      return;
    }
    setFieldError(undefined);

    setLoading(true);
    try {
      const { message } = await authApi.forgotPassword(value);
      setSent({ email: value, message });
    } catch (err) {
      if (err instanceof ApiError && err.code === 'VALIDATION_ERROR' && err.fieldErrors.length) {
        setFieldError(err.fieldErrors[0].message);
      } else {
        setFormError(messageFor(err));
      }
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <AuthLayout title="Check your email" footer={<Link to="/login">Back to log in</Link>}>
        {/* The same answer whether or not the email has an account, so the page doesn't reveal who is registered. */}
        <Alert kind="success">{sent.message}</Alert>
        <p className="muted small">
          Look for it in the inbox of <strong>{sent.email}</strong>. The link works once and expires in 30 minutes. If
          you don't see the email, check your spam folder.
        </p>
        <button type="button" className="btn btn--ghost btn--block" onClick={() => setSent(null)}>
          Use a different email
        </button>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Forgot your password?"
      subtitle="Enter the email you log in with and we'll send you a link to choose a new password."
      footer={
        <>
          Remembered it? <Link to="/login">Back to log in</Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="form">
        {formError ? <Alert>{formError}</Alert> : null}
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          autoFocus
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (fieldError) setFieldError(undefined);
          }}
          error={fieldError}
        />
        <SubmitButton loading={loading}>{loading ? 'Sending…' : 'Send reset link'}</SubmitButton>
      </form>
    </AuthLayout>
  );
}
