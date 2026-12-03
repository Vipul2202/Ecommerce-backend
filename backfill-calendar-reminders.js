#!/usr/bin/env node
/**
 * One-off script: strips the 1-hour-prior popup reminder (removed in #42)
 * from every booking's calendar event that was already synced to Zoho
 * before that fix shipped.
 *
 * The code fix only changes what NEW/updated events get - it can't
 * retroactively touch events already sitting on the calendar. This
 * re-pushes each one (full update, reusing the same path a reschedule
 * takes) so it picks up the new no-reminder event data.
 *
 * Run once, manually, after deploying #42 - not meant for crontab:
 *   node backfill-calendar-reminders.js
 *
 * Safe to run more than once; a booking with no zoho_calendar_event_id
 * (never synced) is skipped.
 */

require('dotenv').config();
const mongoose = require('mongoose');
const Booking = require('./src/models/booking');
const { upsertBookingCalendarEvent } = require('./src/utils/zohoCalendar');

const DELAY_MS = 300; // light pacing so we don't hammer Zoho's API

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to MongoDB');

  const bookings = await Booking.find({
    zoho_calendar_event_id: { $exists: true, $ne: null },
    booking_status: { $ne: 'cancelled' },
  });

  console.log(`Found ${bookings.length} synced booking(s) to update.`);

  let updated = 0;
  let failed = 0;

  for (const booking of bookings) {
    try {
      await upsertBookingCalendarEvent(booking);
      updated++;
      console.log(`Updated: ${booking.booking_id} (${booking.vehicle_registration}, ${booking.location})`);
    } catch (error) {
      failed++;
      console.error(`Failed: ${booking.booking_id} (${booking.vehicle_registration}, ${booking.location}):`, error.response?.data || error.message);
    }
    await sleep(DELAY_MS);
  }

  console.log(`Done. ${updated} updated, ${failed} failed.`);
  await mongoose.disconnect();
  process.exit(failed > 0 ? 1 : 0);
}

run().catch((error) => {
  console.error('Backfill failed:', error.message);
  process.exit(1);
});
