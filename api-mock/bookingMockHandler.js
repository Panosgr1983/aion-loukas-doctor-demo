/**
 * bookingMockHandler.js — mock handler για το /api/booking (ΜΟΝΟ dev).
 *
 * Χρησιμοποιείται από το Vite middleware plugin στο vite.config.js.
 * Δεν είναι Vercel Function. Δεν υπάρχει σε production build.
 *
 * Χρησιμοποιεί το ΙΔΙΟ validate.js με τον client → πραγματικός server-side έλεγχος.
 */
import { validateBooking } from '../src/lib/validate.js';

const MAX_BODY = 4096;

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * @param {object} body  parsed JSON body από τον client
 * @param {object} env   περιβάλλον (dev mode flags)
 * @returns {{status:number, json:object}}
 */
export function handleBooking(body, env = {}) {
  // Server-side gate — ΔΕΝ αρκεί το client flag
  if (env.dev !== true) {
    return { status: 503, json: { ok: false, error: 'disabled', message: 'Το endpoint είναι απενεργοποιημένο.' } };
  }

  // Μέγεθος
  const raw = JSON.stringify(body ?? {});
  if (raw.length > MAX_BODY) {
    return { status: 413, json: { ok: false, error: 'payload_too_large', message: 'Το αίτημα είναι πολύ μεγάλο.' } };
  }

  // Honeypot — αν συμπληρωθεί, προσποιούμαστε επιτυχία (δεν αποκαλύπτουμε το φίλτρο)
  if (body && typeof body._hp === 'string' && body._hp.length > 0) {
    return {
      status: 200,
      json: { ok: true, mock: true, accepted: new Date().toISOString(), delivered: null, reference: 'HP-' + Date.now().toString(36) },
    };
  }

  // Whitelist πεδίων — ό,τι άλλο αγνοείται (δεν αποθηκεύεται, δεν προωθείται)
  const input = {
    name: typeof body?.name === 'string' ? body.name : '',
    phone: typeof body?.phone === 'string' ? body.phone : '',
    date: typeof body?.date === 'string' ? body.date : '',
  };

  // Ίδια validation με τον client
  const result = validateBooking(input, { today: todayISO() });

  if (!result.ok) {
    return { status: 400, json: { ok: false, error: 'validation', message: 'Ελέγξτε τα πεδία.', fields: result.errors } };
  }

  // Simulated failure path για testing του error state
  if (env.failNext === true) {
    return { status: 500, json: { ok: false, error: 'server', message: 'Προσομοιωμένο σφάλμα διακομιστή.' } };
  }

  const reference = 'PRT-' + Date.now().toString(36).toUpperCase();

  return {
    status: 200,
    json: {
      ok: true,
      mock: true,
      reference,
      accepted: new Date().toISOString(),
      // ΔΙΑΧΩΡΙΣΜΟΣ: accepted = το mock δέχτηκε. delivered = ΠΑΝΤΑ null (δεν υπάρχει email).
      delivered: null,
      received: {
        // Δεν επιστρέφουμε πίσω τα προσωπικά δεδομένα — μόνο επιβεβαίωση ότι ελήφθησαν
        name: Boolean(result.data.name),
        phone: Boolean(result.data.phone),
        date: result.data.date,
      },
    },
  };
}
