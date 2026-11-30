// Secret keys for partner websites/apps that book CYT sessions and take the payment themselves
// (POST /api/partner/bookings). NOT the read-only PUBLIC_API_KEYS: a partner key creates PAID bookings,
// so it must stay on the partner's server — never in a browser or mobile app bundle.
//
//   PARTNER_BOOKING_KEYS=acmehealth:<long random key>,otherapp:<long random key>
//
// "name:key" pairs, comma-separated. The name (a-z, 0-9, - _) is saved on every booking the partner makes.
// No keys set = partner booking is switched off (503). Keys shorter than 32 characters are ignored.
import crypto from "crypto";

const digest = (s) => crypto.createHash("sha256").update(String(s)).digest();

const partners = () =>
  String(process.env.PARTNER_BOOKING_KEYS || "")
    .split(",")
    .map((p) => p.trim())
    .map((p) => { const i = p.indexOf(":"); return { name: p.slice(0, i).trim().toLowerCase(), key: p.slice(i + 1).trim() }; })
    .filter((p) => /^[a-z0-9_-]{2,40}$/.test(p.name) && p.key.length >= 32);

export const requirePartnerKey = (req, res, next) => {
  const list = partners();
  if (!list.length) return res.status(503).json({ status: false, message: "Partner booking is not enabled." });
  const sent = String(req.get("x-partner-key") || "").trim();
  if (!sent) return res.status(401).json({ status: false, message: "Missing x-partner-key header." });
  // constant-time compare on fixed-length hashes; check every key so timing doesn't show which one matched
  const sentHash = digest(sent);
  let match = null;
  for (const p of list) if (crypto.timingSafeEqual(digest(p.key), sentHash)) match = p;
  if (!match) return res.status(401).json({ status: false, message: "Invalid partner key." });
  req.partner = match.name;
  return next();
};
