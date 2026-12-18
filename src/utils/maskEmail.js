export function maskEmail(email) {
  if (!email) return "";
  return "••••••••" + email.slice(-3);
}
