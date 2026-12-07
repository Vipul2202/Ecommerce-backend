#!/usr/bin/env node
/**
 * One-off script: creates calendar events for approved bookings that
 * never got one at all - the real fallout from the reminders:[] bug
 * (#42), which made Zoho reject every single create/update with a 400
 * since it shipped, not just updates. backfill-calendar-reminders.js
 * only touches bookings that already HAVE a zoho_calendar_event_id; this
 * one catches the bookings that never got that far.
 *
 * Run once, manually, after deploying the reminders-field fix:
 *   node backfill-missing-calendar-events.js
 *
 * Safe to run more than once - a booking that already has an event is
 * skipped.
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
    booking_status: 'approved',
    $or: [{ zoho_calendar_event_id: { $exists: false } }, { zoho_calendar_event_id: null }],
  });

  console.log(`Found ${bookings.length} approved booking(s) with no calendar event yet.`);

  let created = 0;
  let skipped = 0;
  let failed = 0;

  for (const booking of bookings) {
    try {
      const result = await upsertBookingCalendarEvent(booking);
      if (result) {
        created++;
        console.log(`Created: ${booking.booking_id} (${booking.vehicle_registration}, ${booking.location}, ${booking.booking_date?.toDateString()} ${booking.booking_time})`);
      } else {
        skipped++;
        console.log(`Skipped (no calendar configured for location): ${booking.booking_id} (${booking.location})`);
      }
    } catch (error) {
      failed++;
      console.error(`Failed: ${booking.booking_id} (${booking.vehicle_registration}, ${booking.location}):`, error.response?.data || error.message);
    }
    await sleep(DELAY_MS);
  }

  console.log(`Done. ${created} created, ${skipped} skipped, ${failed} failed.`);
  await mongoose.disconnect();
  process.exit(failed > 0 ? 1 : 0);
}

run().catch((error) => {
  console.error('Backfill failed:', error.message);
  process.exit(1);
});
