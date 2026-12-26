export const SPECIAL_SYMBOL_REGEX = /[@#$%^&*\-_!+=[\]{}|:',.?/~"()]/;

export const evaluatePasswordPolicy = (password = '') => {
  const pwd = String(password ?? '');
  const checks = {
    minLength: pwd.length >= 8,
    hasUpper: /[A-Z]/.test(pwd),
    hasLower: /[a-z]/.test(pwd),
    hasDigit: /[0-9]/.test(pwd),
    hasSymbol: SPECIAL_SYMBOL_REGEX.test(pwd),
  };

  const valid =
    checks.minLength &&
    checks.hasUpper &&
    checks.hasLower &&
    checks.hasDigit &&
    checks.hasSymbol;

  return { valid, checks };
};
