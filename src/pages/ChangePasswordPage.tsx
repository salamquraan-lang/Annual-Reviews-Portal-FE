import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { authApi } from '../api/auth';
import { ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { passwordProblem } from '../auth/passwordRules';
import { safeRedirect } from '../auth/RouteGuards';
import { Alert, PasswordField, SubmitButton } from '../components/FormControls';
import { PasswordRulesHint } from '../components/PasswordRulesHint';

type Field = 'current' | 'password' | 'confirm';
type Errors = Partial<Record<Field, string>>;

const EMPTY = { current: '', password: '', confirm: '' };

function messageFor(err: unknown): string {
  if (err instanceof ApiError && err.code === 'TOO_MANY_REQUESTS') {
    return 'Too many attempts. Please wait a few minutes and try again.';
  }
  return err instanceof ApiError ? err.message : 'Something went wrong. Please try again.';
}

export function ChangePasswordPage() {
  const { user, reloadUser, logoutAll } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = safeRedirect((location.state as { from?: unknown } | null)?.from);
  // A temporary password (set by an admin) must be replaced before anything else can be used.
  const forced = Boolean(user?.mustChangePassword);

  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [confirmingLogoutAll, setConfirmingLogoutAll] = useState(false);
  const [loggingOutAll, setLoggingOutAll] = useState(false);
  const [logoutAllError, setLogoutAllError] = useState<string | null>(null);

  const set = (field: Field) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    if (errors[field]) setErrors((x) => ({ ...x, [field]: undefined }));
    setFormError(null);
    setSuccess(null);
  };

  function validate(): Errors {
    const e: Errors = {};
    if (!form.current) e.current = 'Enter your current password.';
    const pw = passwordProblem(form.password);
    if (pw) e.password = pw;
    else if (form.current && form.password === form.current) e.password = 'The new password must be different from the current one.';
    if (!form.confirm) e.confirm = 'Please repeat the new password.';
    else if (form.confirm !== form.password) e.confirm = 'The passwords do not match.';
    return e;
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    setSuccess(null);
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return;

    setSaving(true);
    try {
      const { message } = await authApi.changePassword(form.current, form.password);
      setForm(EMPTY);
      await reloadUser().catch(() => undefined);
      if (forced) {
        navigate(from === '/change-password' ? '/' : from, { replace: true });
        return;
      }
      setSuccess(message);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'WRONG_PASSWORD') {
        setErrors({ current: 'Your current password is incorrect.' });
        setForm((f) => ({ ...f, current: '' }));
      } else if (err instanceof ApiError && err.code === 'VALIDATION_ERROR' && err.fieldErrors.length) {
        const byField: Errors = {};
        for (const fe of err.fieldErrors) {
          if (fe.field === 'newPassword') byField.password = fe.message;
          else if (fe.field === 'currentPassword') byField.current = fe.message;
        }
        if (Object.keys(byField).length) setErrors(byField);
        else setFormError(err.fieldErrors[0].message);
      } else {
        setFormError(messageFor(err));
      }
    } finally {
      setSaving(false);
    }
  }

  async function onLogoutAll() {
    setLoggingOutAll(true);
    setLogoutAllError(null);
    try {
      // Once logged out, the page is replaced by the login page, which says the user is logged out everywhere.
      await logoutAll();
    } catch (err) {
      setLogoutAllError(messageFor(err));
      setLoggingOutAll(false);
    }
  }

  return (
    <>
      <h1>{forced ? 'Choose a new password' : 'Change password'}</h1>
      <div className="stack">
        <section className="card" aria-labelledby="change-password-heading">
          <h2 id="change-password-heading">{forced ? 'Replace your temporary password' : 'New password'}</h2>
          {forced ? (
            <Alert kind="info">You are using a temporary password. Choose your own password to continue.</Alert>
          ) : (
            <p className="muted">Your other devices will be logged out. This one stays logged in.</p>
          )}
          <form onSubmit={onSubmit} noValidate className="form">
            {success ? <Alert kind="success">{success}</Alert> : null}
            {formError ? <Alert>{formError}</Alert> : null}
            <PasswordField
              label={forced ? 'Temporary password' : 'Current password'}
              autoComplete="current-password"
              autoFocus
              value={form.current}
              onChange={set('current')}
              error={errors.current}
            />
            <PasswordField
              label="New password"
              autoComplete="new-password"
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
            <SubmitButton loading={saving}>{saving ? 'Saving…' : 'Change password'}</SubmitButton>
          </form>
        </section>

        <section className="card" aria-labelledby="logout-all-heading">
          <h2 id="logout-all-heading">Log out of all devices</h2>
          <p className="muted">
            Use this if you lost a device or logged in on a computer that isn't yours. Every device is logged out at
            once, this one too.
          </p>
          {logoutAllError ? <Alert>{logoutAllError}</Alert> : null}
          {confirmingLogoutAll ? (
            <div className="actions">
              <button type="button" className="btn btn--danger" onClick={onLogoutAll} disabled={loggingOutAll}>
                {loggingOutAll ? 'Logging out…' : 'Yes, log out everywhere'}
              </button>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => setConfirmingLogoutAll(false)}
                disabled={loggingOutAll}
              >
                Cancel
              </button>
            </div>
          ) : (
            <button type="button" className="btn btn--ghost" onClick={() => setConfirmingLogoutAll(true)}>
              Log out of all devices
            </button>
          )}
        </section>
      </div>
    </>
  );
}
