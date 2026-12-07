#!/usr/bin/env node
/**
 * One-off diagnostic: attempts a real Zoho Calendar sync for one booking
 * and prints the exact error if it fails - the silent try/catch in the
 * approval flow only logs a short message, this prints the full Zoho API
 * response so we can see the actual cause (expired token, bad calendar
 * UID, rate limit, etc.).
 *
 * This is a REAL attempt, not a dry run: if it succeeds, that booking's
 * zoho_calendar_event_id/etag get saved for real, same as a normal
 * approval would do - so it doubles as a fix for whichever booking you
 * point it at.
 *
 * Usage:
 *   node diagnose-calendar-sync.js                 # most recent approved booking
 *   node diagnose-calendar-sync.js <booking_id>     # a specific one (Mongo _id or booking_id)
 */

require('dotenv').config();
const mongoose = require('mongoose');
const Booking = require('./src/models/booking');
const { upsertBookingCalendarEvent } = require('./src/utils/zohoCalendar');

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to MongoDB');

  const arg = process.argv[2];
  let booking;
  if (arg) {
    booking = (await Booking.findById(arg).catch(() => null)) || (await Booking.findOne({ booking_id: arg }));
    if (!booking) {
      console.error(`No booking found matching "${arg}"`);
      process.exit(1);
    }
  } else {
    booking = await Booking.findOne({ booking_status: 'approved' }).sort({ updatedAt: -1 });
    if (!booking) {
      console.error('No approved bookings found at all.');
      process.exit(1);
    }
  }

  console.log(`Testing sync for: ${booking.booking_id} (${booking.vehicle_registration}, ${booking.location}, ${booking.booking_date?.toDateString()} ${booking.booking_time})`);
  console.log(`Current zoho_calendar_event_id: ${booking.zoho_calendar_event_id || '(none)'}`);

  try {
    const result = await upsertBookingCalendarEvent(booking);
    if (!result) {
      console.log('upsertBookingCalendarEvent returned null - likely no calendar UID configured for this location. Check ZOHO_CALENDAR_MYAREE_UID / ZOHO_CALENDAR_MIDLAND_UID.');
    } else {
      console.log('SUCCESS - event synced:', result);
    }
  } catch (error) {
    console.error('FAILED - full error detail below:\n');
    console.error('Message:', error.message);
    console.error('HTTP status:', error.response?.status);
    console.error('Response body:', JSON.stringify(error.response?.data, null, 2));
  }

  await mongoose.disconnect();
  process.exit(0);
}

run().catch((error) => {
  console.error('Diagnostic script crashed:', error.message);
  process.exit(1);
});
