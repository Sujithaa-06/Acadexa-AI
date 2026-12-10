const dns = require('dns').promises;

/**
 * Strict RFC 5322 standard email validation regex
 */
const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

/**
 * Validates email structure, RFC format, lengths, and domain presence
 * @param {string} email
 * @param {object} options
 * @param {boolean} options.checkMx - Whether to perform a DNS MX lookup (default: true)
 * @returns {Promise<{ isValid: boolean, normalizedEmail: string, error?: string }>}
 */
const validateEmail = async (email, options = { checkMx: true }) => {
  if (!email || typeof email !== 'string') {
    return { isValid: false, normalizedEmail: '', error: 'Email address is required' };
  }

  const normalizedEmail = email.trim().toLowerCase();

  // Basic length validation
  if (normalizedEmail.length > 254) {
    return { isValid: false, normalizedEmail, error: 'Email address is too long (maximum 254 characters)' };
  }

  if (normalizedEmail.includes('..')) {
    return { isValid: false, normalizedEmail, error: 'Email contains invalid consecutive dots' };
  }

  const parts = normalizedEmail.split('@');
  if (parts.length !== 2) {
    return { isValid: false, normalizedEmail, error: 'Email must contain exactly one "@" symbol' };
  }

  const [localPart, domainPart] = parts;

  if (localPart.length === 0 || localPart.length > 64) {
    return { isValid: false, normalizedEmail, error: 'Email username must be between 1 and 64 characters' };
  }

  if (domainPart.length < 3 || domainPart.length > 255) {
    return { isValid: false, normalizedEmail, error: 'Email domain is invalid in length' };
  }

  if (!domainPart.includes('.')) {
    return { isValid: false, normalizedEmail, error: 'Email domain must contain a top-level domain (e.g., .edu, .com, .in)' };
  }

  const domainParts = domainPart.split('.');
  const tld = domainParts[domainParts.length - 1];
  if (!tld || tld.length < 2 || !/^[a-zA-Z]+$/.test(tld)) {
    return { isValid: false, normalizedEmail, error: 'Email contains an invalid top-level domain' };
  }

  // Regex format check
  if (!EMAIL_REGEX.test(normalizedEmail)) {
    return { isValid: false, normalizedEmail, error: 'Email address format is invalid' };
  }

  // Optional DNS MX verification with timeout
  if (options.checkMx) {
    try {
      const mxPromise = dns.resolveMx(domainPart);
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('DNS_TIMEOUT')), 2000)
      );

      const mxRecords = await Promise.race([mxPromise, timeoutPromise]);
      if (!mxRecords || mxRecords.length === 0) {
        return { isValid: false, normalizedEmail, error: `Domain "${domainPart}" does not have mail server (MX) records.` };
      }
    } catch (err) {
      // If domain is explicitly not found (NXDOMAIN / ENOTFOUND / ENODATA)
      if (err.code === 'ENOTFOUND' || err.code === 'ENODATA' || err.code === 'NXDOMAIN') {
        return { isValid: false, normalizedEmail, error: `Domain "${domainPart}" does not exist or cannot receive mail.` };
      }
      // If DNS timeout or network unavailable (e.g. offline dev environment), allow regex valid format
      console.log(`[Email Validator] DNS check skipped/tolerated for ${domainPart}: ${err.message}`);
    }
  }

  return { isValid: true, normalizedEmail };
};

module.exports = { validateEmail };
