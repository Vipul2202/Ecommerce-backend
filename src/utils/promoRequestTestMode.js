// Safety switch for the monthly promo-request email (see
// send-monthly-promo-request.js). While PROMO_REQUEST_TEST_MODE is not
// explicitly "false", the email is redirected to PROMO_REQUEST_TEST_EMAIL
// with a [TEST] subject prefix, so the whole flow can be exercised without
// actually emailing Gary.

const isTestMode = () => process.env.PROMO_REQUEST_TEST_MODE !== 'false';

const resolveRecipient = (realRecipient) => {
  if (!isTestMode()) return realRecipient;
  const testEmail = process.env.PROMO_REQUEST_TEST_EMAIL;
  if (!testEmail) {
    throw new Error('PROMO_REQUEST_TEST_MODE is on but PROMO_REQUEST_TEST_EMAIL is not set in .env');
  }
  return testEmail;
};

const resolveSubject = (subject, realRecipient) => {
  if (!isTestMode()) return subject;
  return `[TEST → ${realRecipient}] ${subject}`;
};

module.exports = { isTestMode, resolveRecipient, resolveSubject };
