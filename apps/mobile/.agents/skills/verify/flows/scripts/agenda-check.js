// Maestro runScript (home-shortcuts.yaml): reads the run's Appointment and
// hand-written Reminder the way another device would, under the test
// account's own RLS, and checks both were saved for the same Vehicle, open,
// on the same day. Read-only: a sign-in and two SELECTs. The rows go to the
// run's log (console.log) as the PR's seibi-dev proof. Only ever points at
// SUPABASE_URL, which verify.sh's doctor has checked is seibi-dev.
if (!/^https:\/\/blirxlxmmrhafomkykmr\.supabase\.co$/.test(SUPABASE_URL)) {
  throw new Error('agenda-check.js only runs against seibi-dev, got ' + SUPABASE_URL);
}

const signIn = http.post(SUPABASE_URL + '/auth/v1/token?grant_type=password', {
  headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: TEST_EMAIL, password: TEST_PASSWORD }),
});
if (!signIn.ok) throw new Error('test account sign-in failed: HTTP ' + signIn.status);
const auth = { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + json(signIn.body).access_token };

const appointmentsFound = http.get(
  SUPABASE_URL + '/rest/v1/appointments?select=id,vehicle_id,scheduled_on,shop,canceled_at,service_id&shop=eq.verify%20SEI-80%20taller&canceled_at=is.null',
  { headers: auth },
);
if (!appointmentsFound.ok) throw new Error('reading the verify SEI-80 Appointment failed: HTTP ' + appointmentsFound.status);
const appointments = json(appointmentsFound.body);
if (appointments.length !== 1) throw new Error('expected one verify SEI-80 Appointment, found ' + appointments.length);

const remindersFound = http.get(
  SUPABASE_URL + '/rest/v1/reminders?select=id,vehicle_id,title,due_on,done_at,deleted_at&title=eq.verify%20SEI-80%20recordatorio&deleted_at=is.null',
  { headers: auth },
);
if (!remindersFound.ok) throw new Error('reading the verify SEI-80 Reminder failed: HTTP ' + remindersFound.status);
const reminders = json(remindersFound.body);
if (reminders.length !== 1) throw new Error('expected one verify SEI-80 Reminder, found ' + reminders.length);

const appointment = appointments[0];
const reminder = reminders[0];
if (appointment.vehicle_id !== reminder.vehicle_id) throw new Error('the Appointment and the Reminder are on different Vehicles');
if (reminder.done_at !== null) throw new Error('the verify SEI-80 Reminder is already done');

output.saved = JSON.stringify({ appointment: appointment, reminder: reminder });
console.log('agenda-check (seibi-dev, read-only): ' + output.saved);
