// Free session slots of a therapist — the same rules as the site's booking page (/book/[id],
// src/utils/next-slot.js): 60-minute slots cut from the weekly hours (India time), minus slots that
// have already started and any slot less than an hour from a session the psychologist already has
// (online bookings + CYT Noida, helper/therapistBusy.js). Used by the public slots API and the
// partner booking API (a partner can only book a slot listed here).
import { SESSION_MIN } from "./therapistBusy.js";

const MIN_MS = 60000;
const DAY_MS = 86400000;
const IST_MS = 330 * MIN_MS;
export const SLOT_DAYS_AHEAD = 14; // the booking page offers today + 13 days
export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const toMins = (t) => {
  const s = String(t || "").trim().toLowerCase();
  const pm = s.endsWith("pm"), am = s.endsWith("am");
  const [hh, mm] = s.replace(/am|pm/g, "").trim().split(":");
  let h = parseInt(hh, 10) || 0;
  if (pm && h !== 12) h += 12;
  if (am && h === 12) h = 0;
  return h * 60 + (parseInt(mm, 10) || 0);
};
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const ampm = (m) => { const h = Math.floor(m / 60); return `${h % 12 || 12}:${String(m % 60).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };

// today's IST calendar date as a UTC-midnight timestamp
export const istTodayMs = (now = Date.now()) => {
  const t = new Date(now + IST_MS);
  return Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate());
};

// "YYYY-MM-DD" → day offset from today (IST), or NaN
export const dayOffsetOf = (ymd, now = Date.now()) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd || "").trim());
  return m ? Math.round((Date.UTC(+m[1], +m[2] - 1, +m[3]) - istTodayMs(now)) / DAY_MS) : NaN;
};

/**
 * @param availabilities  the therapist's weekly hours [{ day, times: [{ open, close }] }]
 * @param busy            session starts (ms) the psychologist is already busy at (busyStarts())
 * @param offsets         which days, as offsets from today in IST (0 = today)
 * @returns [{ date: "YYYY-MM-DD", day: "Monday", slots: [{ start: ISO, time: "HH:MM", label: "h:mm AM" }] }]
 */
export function freeSlotDays(availabilities = [], busy = [], offsets = [0], now = Date.now()) {
  const today = istTodayMs(now);
  return offsets.map((off) => {
    const dayMs = today + off * DAY_MS;
    const name = WEEKDAYS[new Date(dayMs).getUTCDay()];
    const av = (availabilities || []).find((a) => a?.day === name);
    const starts = [...new Set((av?.times || []).flatMap((x) => {
      const out = [];
      if (!x?.open || !x?.close) return out;
      const end = toMins(x.close);
      for (let c = toMins(x.open); c + SESSION_MIN <= end; c += SESSION_MIN) out.push(c);
      return out;
    }))].sort((a, b) => a - b);
    const slots = [];
    for (const mins of starts) {
      const at = dayMs + mins * MIN_MS - IST_MS;
      if (at <= now) continue;
      if (busy.some((b) => Math.abs(b - at) < SESSION_MIN * MIN_MS)) continue;
      slots.push({ start: new Date(at).toISOString(), time: hhmm(mins), label: ampm(mins) });
    }
    return { date: new Date(dayMs).toISOString().slice(0, 10), day: name, slots };
  });
}
