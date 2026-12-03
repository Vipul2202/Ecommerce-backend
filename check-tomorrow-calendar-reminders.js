#!/usr/bin/env node
/**
 * Read-only diagnostic: for every synced booking appointed for tomorrow,
 * asks Zoho directly what reminders are actually set on its calendar
 * event right now - confirms #42 / the backfill script actually took
 * effect on the real calendar, not just in what was last sent.
 *
 * Run any time, as many times as you like:
 *   node check-tomorrow-calendar-reminders.js
 */

require('dotenv').config();
const mongoose = require('mongoose');
const Booking = require('./src/models/booking');
const { getBookingCalendarEvent } = require('./src/utils/zohoCalendar');

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to MongoDB');

  const tomorrow = new Date();
  tomorrow.setHours(0, 0, 0, 0);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const dayAfter = new Date(tomorrow);
  dayAfter.setDate(dayAfter.getDate() + 1);

  const bookings = await Booking.find({
    booking_date: { $gte: tomorrow, $lt: dayAfter },
    zoho_calendar_event_id: { $exists: true, $ne: null },
    booking_status: { $ne: 'cancelled' },
  });

  console.log(`Found ${bookings.length} synced booking(s) for tomorrow (${tomorrow.toDateString()}).`);

  let clean = 0;
  let stillHasReminder = 0;
  let errored = 0;

  for (const booking of bookings) {
    try {
      const event = await getBookingCalendarEvent(booking);
      const reminders = event?.reminders;
      const hasReminder = Array.isArray(reminders) && reminders.length > 0;
      if (hasReminder) stillHasReminder++;
      else clean++;

      console.log(
        `${booking.booking_id} (${booking.vehicle_registration}, ${booking.location}, ${booking.booking_time}): ` +
        `reminders = ${JSON.stringify(reminders)} ${hasReminder ? '- STILL HAS A REMINDER' : '- clean'}`
      );
    } catch (error) {
      errored++;
      console.error(`Failed to check ${booking.booking_id}:`, error.response?.data || error.message);
    }
  }

  console.log(`Done. ${clean} clean, ${stillHasReminder} still have a reminder, ${errored} failed to check.`);
  if (stillHasReminder > 0) {
    console.log('Run `node backfill-calendar-reminders.js` to clear the remaining ones.');
  }

  await mongoose.disconnect();
  process.exit(stillHasReminder > 0 || errored > 0 ? 1 : 0);
}

run().catch((error) => {
  console.error('Check failed:', error.message);
  process.exit(1);
});
