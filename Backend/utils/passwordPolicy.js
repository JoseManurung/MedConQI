/**
 * MedConQI Password Policy Validator
 * Requirements (spaces count as characters):
 *  - Minimum 8 characters
 *  - At least 1 uppercase letter (A-Z)
 *  - At least 1 lowercase letter (a-z)
 *  - At least 1 digit (0-9)
 *  - At least 1 special symbol from: @ # $ % ^ & * - _ ! + = [ ] { } | : ' , . ? / ~ " ( )
 */

const SPECIAL_SYMBOL_REGEX = /[@#$%^&*\-_!+=[\]{}|:',.?/~"()]/;

const evaluatePasswordPolicy = (password = '') => {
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

module.exports = {
  SPECIAL_SYMBOL_REGEX,
  evaluatePasswordPolicy,
};
