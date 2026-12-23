import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { authApi } from '../api/auth';
import { ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { passwordProblem } from '../auth/passwordRules';
import { AuthLayout } from '../components/AuthLayout';
import { Alert, PasswordField, SubmitButton } from '../components/FormControls';
import { PasswordRulesHint } from '../components/PasswordRulesHint';

type State =
  | { kind: 'checking' }
  | { kind: 'form' }
  | { kind: 'done'; message: string }
  | { kind: 'invalid' }
  | { kind: 'missing' }
  | { kind: 'error'; message: string };

type Field = 'password' | 'confirm';
type Errors = Partial<Record<Field, string>>;

const TOO_MANY = 'Too many attempts. Please wait a few minutes and try again.';

function messageFor(err: unknown): string {
  if (err instanceof ApiError && err.code === 'TOO_MANY_REQUESTS') return TOO_MANY;
  return err instanceof ApiError ? err.message : 'Something went wrong. Please try again.';
}

function isBadLink(err: unknown): boolean {
  return err instanceof ApiError && err.code === 'INVALID_OR_EXPIRED_TOKEN';
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { status, logout } = useAuth();
  const [token] = useState(() => params.get('token')?.trim() ?? '');
  const [state, setState] = useState<State>(token ? { kind: 'checking' } : { kind: 'missing' });
  const [attempt, setAttempt] = useState(0);

  const [form, setForm] = useState({ password: '', confirm: '' });
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Keep the token out of the address bar and the browser history.
  useEffect(() => {
    if (params.has('token')) navigate('/reset-password', { replace: true });
  }, [params, navigate]);

  // Check the link before asking for a password, so nobody types one for a link that no longer works.
  useEffect(() => {
    if (!token) return;
    let active = true;
    setState({ kind: 'checking' });
    authApi
      .validateResetToken(token)
      .then(({ valid }) => active && setState(valid ? { kind: 'form' } : { kind: 'invalid' }))
      .catch((err: unknown) => {
        if (!active) return;
        if (isBadLink(err) || (err instanceof ApiError && err.code === 'VALIDATION_ERROR')) setState({ kind: 'invalid' });
        else setState({ kind: 'error', message: messageFor(err) });
      });
    return () => {
      active = false;
    };
  }, [token, attempt]);

  const set = (field: Field) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    if (errors[field]) setErrors((x) => ({ ...x, [field]: undefined }));
  };

  function validate(): Errors {
    const e: Errors = {};
    const pw = passwordProblem(form.password);
    if (pw) e.password = pw;
    if (!form.confirm) e.confirm = 'Please repeat the password.';
    else if (form.confirm !== form.password) e.confirm = 'The passwords do not match.';
    return e;
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return;

    setSaving(true);
    try {
      const { message } = await authApi.resetPassword(token, form.password);
      // The server logs out every session of this account, this browser's included.
      if (status === 'authenticated') await logout().catch(() => undefined);
      setState({ kind: 'done', message });
    } catch (err) {
      if (isBadLink(err)) {
        setState({ kind: 'invalid' });
      } else if (err instanceof ApiError && err.code === 'VALIDATION_ERROR' && err.fieldErrors.length) {
        const passwordError = err.fieldErrors.find((fe) => fe.field === 'newPassword');
        if (passwordError) setErrors({ password: passwordError.message });
        else setFormError(err.fieldErrors[0].message);
      } else {
        setFormError(messageFor(err));
      }
    } finally {
      setSaving(false);
    }
  }

  const backToLogin = <Link to="/login">Back to log in</Link>;

  switch (state.kind) {
    case 'checking':
      return (
        <AuthLayout title="Checking your link…">
          <div className="center-block" role="status">
            <span className="spinner" aria-hidden="true" />
            <p className="muted">This takes a moment.</p>
          </div>
        </AuthLayout>
      );

    case 'form':
      return (
        <AuthLayout title="Choose a new password" subtitle="After you save it, you'll be logged out everywhere." footer={backToLogin}>
          <form onSubmit={onSubmit} noValidate className="form">
            {formError ? <Alert>{formError}</Alert> : null}
            <PasswordField
              label="New password"
              autoComplete="new-password"
              autoFocus
              value={form.password}
              onChange={set('password')}
              error={errors.password}
              hint={<PasswordRulesHint password={form.password} />}
            />
            <PasswordField
              label="Confirm new password"
              autoComplete="new-password"
              value={form.confirm}
              onChange={set('confirm')}
              error={errors.confirm}
            />
            <SubmitButton loading={saving}>{saving ? 'Saving…' : 'Save new password'}</SubmitButton>
          </form>
        </AuthLayout>
      );

    case 'done':
      return (
        <AuthLayout title="Password reset">
          <Alert kind="success">{state.message}</Alert>
          <Link className="btn btn--primary btn--block" to="/login" state={{ passwordReset: true }}>
            Log in
          </Link>
        </AuthLayout>
      );

    case 'invalid':
      return (
        <AuthLayout title="This link doesn't work" footer={backToLogin}>
          <Alert>
            This reset link is invalid, has already been used, or has expired. Reset links work once and expire after
            30 minutes.
          </Alert>
          <Link className="btn btn--primary btn--block" to="/forgot-password">
            Send me a new link
          </Link>
        </AuthLayout>
      );

    case 'missing':
      return (
        <AuthLayout title="Reset your password" footer={backToLogin}>
          <p className="muted">
            Open the link from the password reset email we sent you. Don't have one? Ask for a new link.
          </p>
          <Link className="btn btn--primary btn--block" to="/forgot-password">
            Send me a reset link
          </Link>
        </AuthLayout>
      );

    case 'error':
      return (
        <AuthLayout title="We couldn't check your link" footer={backToLogin}>
          <Alert>{state.message}</Alert>
          <button type="button" className="btn btn--primary btn--block" onClick={() => setAttempt((a) => a + 1)}>
            Try again
          </button>
        </AuthLayout>
      );
  }
}
