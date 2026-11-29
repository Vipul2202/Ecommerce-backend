#!/usr/bin/env node
/**
 * Sends a request to Gary on the 25th of every month, asking for next
 * month's promotional offer details for the website.
 *
 * Crontab entry (server timezone is already Australia/Perth):
 *   0 9 25 * * cd /home/backends/Ecommerce-backend && /usr/bin/node send-monthly-promo-request.js >> /var/log/promo-request.log 2>&1
 *
 * Required in .env (not committed - this repo is public):
 *   PROMO_REQUEST_REPLY_TO=<address replies should go to>
 * Optional:
 *   GARY_EMAIL=<defaults to gary@carsaloon.com.au>
 *
 * While PROMO_REQUEST_TEST_MODE is not explicitly "false", every send is
 * redirected to PROMO_REQUEST_TEST_EMAIL instead of Gary, so this is safe
 * to run manually at any time while testing. Set
 * PROMO_REQUEST_TEST_MODE=false once you're ready to send to Gary for
 * real.
 */

require('dotenv').config();
const mongoose = require('mongoose');
const { getMonthlyPromoRequestEmail } = require('./public/Email Templates/forgotpassword');
const { sendEmail } = require('./src/utils/sendemail');
const { isTestMode, resolveRecipient, resolveSubject } = require('./src/utils/promoRequestTestMode');

const GARY_EMAIL = process.env.GARY_EMAIL || 'gary@carsaloon.com.au';
const REPLY_TO_EMAIL = process.env.PROMO_REQUEST_REPLY_TO;

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

async function run() {
  if (!REPLY_TO_EMAIL) {
    throw new Error('PROMO_REQUEST_REPLY_TO is not set in .env - add the address replies should go to.');
  }

  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to MongoDB');
  console.log(`PROMO_REQUEST_TEST_MODE: ${isTestMode() ? 'ON (redirecting to ' + (process.env.PROMO_REQUEST_TEST_EMAIL || '<unset!>') + ')' : 'OFF (sending to Gary for real)'}`);

  // Asks on the 25th about *next* month's offer, so there's time to plan
  // and build it before that month starts.
  const now = new Date();
  const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const monthLabel = `${MONTH_NAMES[nextMonth.getMonth()]} ${nextMonth.getFullYear()}`;

  const html = getMonthlyPromoRequestEmail({ monthLabel, replyToEmail: REPLY_TO_EMAIL });

  const sent = await sendEmail({
    to: resolveRecipient(GARY_EMAIL),
    subject: resolveSubject(`${monthLabel} Promotional Offer - Details Needed`, GARY_EMAIL),
    html,
    replyTo: REPLY_TO_EMAIL,
  });

  console.log(sent
    ? `Sent promo request for ${monthLabel}.`
    : `Failed to send promo request for ${monthLabel} - check the EmailFailure records in the admin panel.`);

  await mongoose.disconnect();
  process.exit(sent ? 0 : 1);
}

run().catch((error) => {
  console.error('Promo request failed:', error.message);
  process.exit(1);
});
