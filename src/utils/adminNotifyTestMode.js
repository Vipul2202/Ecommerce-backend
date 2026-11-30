// Safety switch for the admin's "New Booking Received" email (sent the
// moment a customer submits a booking - see createBooking in
// src/controllers/user/booking.js). While ADMIN_NOTIFY_TEST_MODE is not
// explicitly "false", it's redirected to ADMIN_NOTIFY_TEST_EMAIL with a
// [TEST] subject prefix instead of the real ADMIN_EMAIL, so new-booking
// submissions can be exercised for real without notifying the actual
// owner inbox.
//
// Deliberately a separate switch from REMINDER_TEST_MODE (which already
// covers booking reminders and the owner-notify helper) rather than
// reusing it, so flipping one never silently changes the other's
// already-deployed behavior.

const isTestMode = () => process.env.ADMIN_NOTIFY_TEST_MODE !== 'false';

const resolveRecipient = (realRecipient) => {
  if (!isTestMode()) return realRecipient;
  const testEmail = process.env.ADMIN_NOTIFY_TEST_EMAIL;
  if (!testEmail) {
    throw new Error('ADMIN_NOTIFY_TEST_MODE is on but ADMIN_NOTIFY_TEST_EMAIL is not set in .env');
  }
  return testEmail;
};

const resolveSubject = (subject, realRecipient) => {
  if (!isTestMode()) return subject;
  return `[TEST → ${realRecipient}] ${subject}`;
};

module.exports = { isTestMode, resolveRecipient, resolveSubject };
