// Maestro runScript (home-shortcuts.yaml, before and after): removes what a
// `home-shortcuts` run leaves on the test account — Appointments whose Shop
// starts «verify SEI-80» (canceled, the way the app cancels one; RLS has no
// delete on `appointments`) and hand-written Reminders whose title starts
// «verify SEI-80» (soft-deleted, the way the app deletes them) — and the
// flow's answer to «¿Cuándo fue “Filtro de aceite”?» (the `oil_filter`
// state, deleted: no other flow answers it, and the test Yaris has no
// Service with it), so each run starts with none of its own in «Próximos»
// and that task unknown again. GraalJsHttp has no PATCH, so
// each row is read and PUT back whole. Only ever points at SUPABASE_URL,
// which verify.sh's doctor has checked is seibi-dev.
if (!/^https:\/\/blirxlxmmrhafomkykmr\.supabase\.co$/.test(SUPABASE_URL)) {
  throw new Error('cleanup-sei80.js only runs against seibi-dev, got ' + SUPABASE_URL);
}

const signIn = http.post(SUPABASE_URL + '/auth/v1/token?grant_type=password', {
  headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: TEST_EMAIL, password: TEST_PASSWORD }),
});
if (!signIn.ok) throw new Error('test account sign-in failed: HTTP ' + signIn.status);
const auth = {
  apikey: SUPABASE_KEY,
  Authorization: 'Bearer ' + json(signIn.body).access_token,
  'Content-Type': 'application/json',
};

const appointmentsFound = http.get(SUPABASE_URL + '/rest/v1/appointments?select=*&shop=like.verify%20SEI-80*&canceled_at=is.null', { headers: auth });
if (!appointmentsFound.ok) throw new Error('reading the verify SEI-80 Appointments failed: HTTP ' + appointmentsFound.status);
const appointments = json(appointmentsFound.body);
for (const appointment of appointments) {
  appointment.canceled_at = new Date().toISOString();
  const canceled = http.put(SUPABASE_URL + '/rest/v1/appointments?id=eq.' + appointment.id, { headers: auth, body: JSON.stringify(appointment) });
  if (!canceled.ok) throw new Error('canceling the verify SEI-80 Appointment ' + appointment.id + ' failed: HTTP ' + canceled.status);
}

const remindersFound = http.get(SUPABASE_URL + '/rest/v1/reminders?select=*&title=like.verify%20SEI-80*&deleted_at=is.null', { headers: auth });
if (!remindersFound.ok) throw new Error('reading the verify SEI-80 Reminders failed: HTTP ' + remindersFound.status);
const reminders = json(remindersFound.body);
for (const reminder of reminders) {
  reminder.deleted_at = new Date().toISOString();
  const removed = http.put(SUPABASE_URL + '/rest/v1/reminders?id=eq.' + reminder.id, { headers: auth, body: JSON.stringify(reminder) });
  if (!removed.ok) throw new Error('deleting the verify SEI-80 Reminder ' + reminder.id + ' failed: HTTP ' + removed.status);
}

const answered = http.delete(SUPABASE_URL + '/rest/v1/reminder_states?task_code=eq.oil_filter', { headers: auth, body: '{}' });
if (!answered.ok) throw new Error('deleting the oil_filter answer failed: HTTP ' + answered.status);

output.cleaned = appointments.length + ' Appointments canceled, ' + reminders.length + ' Reminders deleted, oil_filter answer removed';
