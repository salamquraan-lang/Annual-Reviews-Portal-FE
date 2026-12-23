import { PASSWORD_RULES } from '../auth/passwordRules';

// The live checklist under a new password field.
export function PasswordRulesHint({ password }: { password: string }) {
  return (
    <ul className="rules">
      {PASSWORD_RULES.filter((r) => r.inHint).map((r) => {
        const ok = password.length > 0 && r.test(password);
        return (
          <li key={r.label} className={ok ? 'rules__ok' : undefined}>
            <span aria-hidden="true">{ok ? '✓' : '•'}</span> {r.label}
          </li>
        );
      })}
    </ul>
  );
}
