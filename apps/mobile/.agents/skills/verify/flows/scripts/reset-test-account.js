// Maestro runScript (test-account-reset.yaml, run by `verify.sh reset` and
// first in `verify.sh batch`): puts the seibi-dev test account back to the
// baseline every flow assumes (features/README.md → Test account baseline),
// whatever earlier or failed runs left on it:
//
//   - one active Vehicle, a Toyota Yaris 2015: the oldest active one, else
//     the oldest withdrawn one, restored; every other active Vehicle withdrawn, as Mi
//     flota withdraws one (deleted_at). RLS has no delete on Vehicles, so
//     withdrawn ones stay withdrawn and leave Mi flota after 30 days.
//   - no live Service (each withdrawn, as Historial's «Quitar» does), so
//     every derived Reminder of the Yaris has no date: «Cambio de aceite»
//     asks again. Unlike «Quitar», which keeps the file, it also deletes
//     each withdrawn Service's invoice from `service-invoices`, as
//     cleanup-sei67.js does, so no test receipt piles up in the bucket.
//   - no open Appointment (canceled, as «Cancelar» does; RLS has no delete),
//     no live hand-written Reminder (deleted_at, as the bin does), no
//     Routine (deleted, as «Eliminar Rutina» does), no Reminder state (no
//     «¿Cuándo fue…?» answer, «No sé» or snooze; the cleanups delete these).
//   - the profile the first-run questions leave (first-run-finish.yaml):
//     name «E2E», El Salvador · San Salvador, a Knowledge level, onboarded.
//
// Mileage readings, Estimates and chat messages stay: RLS lets the account
// neither delete them nor (for the AI rows) write them, and the flows read
// the current odometer instead of assuming one.
//
// MODE=check only reads. Either way it logs the account's state before
// (and, resetting, after) as one JSON line each, `test-account before: {…}`
// and `test-account after: {…}`; `verify.sh reset` saves them as
// before.json and after.json in the run's folder. Row ids and labels only:
// never the password, a token or the user id.
//
// Every request uses the test account's own session (password grant) under
// its RLS, never a service key. Only ever points at seibi-dev.
if (!/^https:\/\/blirxlxmmrhafomkykmr\.supabase\.co$/.test(SUPABASE_URL)) {
  throw new Error('reset-test-account.js only runs against seibi-dev, got ' + SUPABASE_URL);
}
const mode = typeof MODE === 'undefined' || MODE === '' ? 'reset' : MODE;
if (mode !== 'reset' && mode !== 'check') throw new Error('MODE must be reset or check, got ' + mode);

const signIn = http.post(SUPABASE_URL + '/auth/v1/token?grant_type=password', {
  headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: TEST_EMAIL, password: TEST_PASSWORD }),
});
if (!signIn.ok) throw new Error('test account sign-in failed: HTTP ' + signIn.status);
const session = json(signIn.body);
const userId = session.user.id;
const auth = {
  apikey: SUPABASE_KEY,
  Authorization: 'Bearer ' + session.access_token,
  'Content-Type': 'application/json',
};
const REST = SUPABASE_URL + '/rest/v1/';
const DAY_MS = 86400000;

function read(path, what) {
  const response = http.get(REST + path, { headers: auth });
  if (!response.ok) throw new Error('reading ' + what + ' failed: HTTP ' + response.status);
  return json(response.body);
}

// GraalJsHttp has no `patch`; `request` takes the method (reset-first-run.js).
function patch(path, row, what) {
  const response = http.request(REST + path, {
    method: 'PATCH',
    headers: Object.assign({ Prefer: 'return=minimal' }, auth),
    body: JSON.stringify(row),
  });
  if (!response.ok) throw new Error(what + ' failed: HTTP ' + response.status);
}

function remove(path, what) {
  const response = http.delete(REST + path, { headers: auth, body: '{}' });
  if (!response.ok) throw new Error(what + ' failed: HTTP ' + response.status);
}

function isTestYaris(v) {
  return String(v.brand).trim().toLowerCase() === 'toyota' && String(v.model).trim().toLowerCase() === 'yaris' && v.year === 2015;
}

function label(v) {
  return v ? v.brand + ' ' + v.model + ' ' + v.year + (v.plate ? ' ' + v.plate : '') : 'unknown Vehicle';
}

// What the flows care about, by name rather than by id where a person would.
function snapshot() {
  const profiles = read('profiles?select=display_name,knowledge_level,country,city,onboarded_at,notifications_enabled', 'the profile');
  const vehicles = read('vehicles?select=id,brand,model,year,plate,color,odometer_measure,deleted_at,created_at&order=created_at.asc', 'the Vehicles');
  const byId = {};
  vehicles.forEach((v) => (byId[v.id] = v));
  const name = (id) => label(byId[id]);
  const active = vehicles.filter((v) => !v.deleted_at);
  const withdrawn = vehicles.filter((v) => v.deleted_at);
  const now = Date.now();

  const activeVehicles = active.map((v) => {
    const readings = read(
      'mileage_readings?select=reading,recorded_on&vehicle_id=eq.' + v.id + '&order=recorded_on.desc,reading.desc',
      'the Mileage readings of ' + label(v),
    );
    return {
      id: v.id,
      vehicle: label(v),
      color: v.color,
      measure: v.odometer_measure,
      created_at: v.created_at,
      odometer: readings.length > 0 ? readings[0].reading : null,
      odometer_on: readings.length > 0 ? readings[0].recorded_on : null,
      readings: readings.length,
    };
  });

  const services = read(
    'services?select=id,vehicle_id,performed_on,shop,notes,invoice_path,service_items(task_code,name)&deleted_at=is.null&order=performed_on.desc',
    'the Services',
  );
  const appointments = read(
    'appointments?select=id,vehicle_id,scheduled_on,shop,notes,task_codes&canceled_at=is.null&service_id=is.null&order=scheduled_on.asc',
    'the Appointments',
  );
  const reminders = read('reminders?select=id,vehicle_id,title,due_on,done_at&deleted_at=is.null&order=due_on.asc', 'the Reminders');
  const routines = read('routines?select=id,vehicle_id,name', 'the Routines');
  const states = read('reminder_states?select=vehicle_id,task_code,last_unknown,remembered_on,remembered_reading,snoozed_until', 'the Reminder states');
  const estimateRequests = read('estimate_requests?select=id', 'the Estimate requests');
  const chatMessages = read('chat_messages?select=id', 'the chat messages');

  return {
    taken_at: new Date().toISOString(),
    profile: profiles.length === 1 ? Object.assign({}, profiles[0], { onboarded: profiles[0].onboarded_at !== null }) : null,
    vehicles: {
      active: activeVehicles,
      withdrawn: withdrawn.length,
      // Mi flota lists these under «Ver N retirados» with «Restaurar».
      withdrawn_restorable: withdrawn.filter((v) => now - Date.parse(v.deleted_at) < 30 * DAY_MS).length,
    },
    services: services.map((s) => ({
      id: s.id,
      vehicle: name(s.vehicle_id),
      performed_on: s.performed_on,
      shop: s.shop,
      notes: s.notes,
      invoice: s.invoice_path !== null,
      items: (s.service_items || []).map((i) => (i.task_code ? i.task_code + ': ' : '') + i.name),
    })),
    open_appointments: appointments.map((a) => ({
      id: a.id,
      vehicle: name(a.vehicle_id),
      scheduled_on: a.scheduled_on,
      shop: a.shop,
      notes: a.notes,
      task_codes: a.task_codes,
    })),
    reminders: reminders.map((r) => ({ id: r.id, vehicle: name(r.vehicle_id), title: r.title, due_on: r.due_on, done: r.done_at !== null })),
    routines: routines.map((r) => ({ id: r.id, vehicle: name(r.vehicle_id), name: r.name })),
    reminder_states: states.map((s) => ({
      vehicle: name(s.vehicle_id),
      task_code: s.task_code,
      last_unknown: s.last_unknown,
      remembered_on: s.remembered_on,
      remembered_reading: s.remembered_reading,
      snoozed_until: s.snoozed_until,
    })),
    // Read-only for the account (written by Edge Functions): reported, never touched.
    estimate_requests: estimateRequests.length,
    chat_messages: chatMessages.length,
    // Internal: the rows the reset acts on, not logged.
    _vehicles: vehicles,
    _services: services,
    _profile: profiles[0] || null,
  };
}

function publish(state) {
  const shown = {};
  Object.keys(state).forEach((key) => {
    if (key.charAt(0) !== '_') shown[key] = state[key];
  });
  return JSON.stringify(shown);
}

const before = snapshot();
console.log('test-account before: ' + publish(before));

if (mode === 'check') {
  output.reset = 'checked only: nothing written';
} else {
  const now = new Date().toISOString();
  const yarises = before._vehicles.filter(isTestYaris);
  const keep = yarises.find((v) => !v.deleted_at) || yarises[0];
  if (!keep) throw new Error('the test account has no Toyota Yaris 2015: run the data-layer flow once to create it');
  const done = [];

  if (keep.deleted_at) {
    patch('vehicles?id=eq.' + keep.id, { deleted_at: null }, 'restoring the Toyota Yaris 2015');
    done.push('Yaris restored');
  }
  patch('vehicles?id=eq.' + keep.id, { weekly_distance: null, weekly_distance_fixed: false }, 'clearing the usage estimate');
  const others = before._vehicles.filter((v) => !v.deleted_at && v.id !== keep.id);
  if (others.length > 0) {
    patch('vehicles?deleted_at=is.null&id=neq.' + keep.id, { deleted_at: now }, 'withdrawing the other Vehicles');
  }
  done.push(others.length + ' Vehicles withdrawn');

  // Each Service's invoices sit in <user id>/<service id>/ (src/data/service/invoice.ts).
  let files = 0;
  before._services.forEach((service) => {
    const folder = userId + '/' + service.id + '/';
    const listed = http.post(SUPABASE_URL + '/storage/v1/object/list/service-invoices', {
      headers: auth,
      body: JSON.stringify({ prefix: folder, limit: 100 }),
    });
    if (!listed.ok) throw new Error('listing the invoices of Service ' + service.id + ' failed: HTTP ' + listed.status);
    const paths = json(listed.body).map((file) => folder + file.name);
    if (paths.length === 0) return;
    const removed = http.delete(SUPABASE_URL + '/storage/v1/object/service-invoices', {
      headers: auth,
      body: JSON.stringify({ prefixes: paths }),
    });
    if (!removed.ok) throw new Error('deleting the invoices of Service ' + service.id + ' failed: HTTP ' + removed.status);
    files += paths.length;
  });
  if (before._services.length > 0) {
    patch('services?deleted_at=is.null', { deleted_at: now }, 'withdrawing the Services');
  }
  done.push(before._services.length + ' Services withdrawn (' + files + ' invoice files deleted)');

  if (before.open_appointments.length > 0) {
    patch('appointments?canceled_at=is.null&service_id=is.null', { canceled_at: now }, 'canceling the Appointments');
  }
  done.push(before.open_appointments.length + ' Appointments canceled');

  if (before.reminders.length > 0) {
    patch('reminders?deleted_at=is.null', { deleted_at: now }, 'deleting the hand-written Reminders');
  }
  done.push(before.reminders.length + ' Reminders deleted');

  remove('routines?id=not.is.null', 'deleting the Routines');
  done.push(before.routines.length + ' Routines deleted');

  remove('reminder_states?task_code=not.is.null', 'deleting the Reminder states');
  done.push(before.reminder_states.length + ' Reminder states deleted');

  const profile = before._profile;
  if (!profile) throw new Error('the test account has no profile');
  patch(
    'profiles?user_id=eq.' + userId,
    {
      display_name: 'E2E',
      country: 'SV',
      city: 'San Salvador',
      knowledge_level: profile.knowledge_level || 'basic',
      onboarded_at: profile.onboarded_at || now,
      goals: [],
      notice_distance_km: 500,
      notify_appointments: true,
    },
    'resetting the profile',
  );
  done.push('profile E2E · San Salvador, SV');

  const after = snapshot();
  console.log('test-account after: ' + publish(after));

  const problems = [];
  if (after.vehicles.active.length !== 1 || after.vehicles.active[0].id !== keep.id) {
    problems.push(after.vehicles.active.length + ' active Vehicles, expected only the Toyota Yaris 2015');
  }
  if (after.services.length > 0) problems.push(after.services.length + ' live Services');
  if (after.open_appointments.length > 0) problems.push(after.open_appointments.length + ' open Appointments');
  if (after.reminders.length > 0) problems.push(after.reminders.length + ' live hand-written Reminders');
  if (after.routines.length > 0) problems.push(after.routines.length + ' Routines');
  if (after.reminder_states.length > 0) problems.push(after.reminder_states.length + ' Reminder states');
  const p = after.profile;
  if (!p || !p.onboarded || p.display_name !== 'E2E' || !p.knowledge_level || p.country !== 'SV' || p.city !== 'San Salvador') {
    problems.push('the profile is not the first-run one (E2E, a level, San Salvador, SV, onboarded)');
  }
  if (problems.length > 0) throw new Error('the reset left ' + problems.join(', '));

  output.reset = done.join(', ');
}
console.log('test-account ' + mode + ': ' + output.reset);
