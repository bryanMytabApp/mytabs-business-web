// First sign-in with a temporary password (an account an admin created): the log-in answer carries a one-time
// session, kept in sessionStorage under `passwordChallenge`, which the change-password page answers.
export const PASSWORD_MIN_LENGTH = 11; // same as the user pool's password policy

/** True when a new-password challenge (with its session) is waiting, so the change-password page may open without a session. */
export function hasPasswordChallenge() {
  try {
    const c = JSON.parse(sessionStorage.getItem("passwordChallenge") || "null");
    return Boolean(c && c.username && c.session);
  } catch (_) {
    return false;
  }
}

/** Why a new password is not allowed, or null when it is fine. */
export function validateNewPassword(password) {
  if (typeof password !== "string" || password.length < PASSWORD_MIN_LENGTH) return `Password must be at least ${PASSWORD_MIN_LENGTH} characters long`;
  if (!/[A-Z]/.test(password)) return "Password must contain at least 1 uppercase letter";
  if (!/[a-z]/.test(password)) return "Password must contain at least 1 lowercase letter";
  if (!/[0-9]/.test(password)) return "Password must contain at least 1 number";
  if (!/[^A-Za-z0-9]/.test(password)) return "Password must contain at least 1 special character (for example !@#$%^&*)";
  return null;
}
