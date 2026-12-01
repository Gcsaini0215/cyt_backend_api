// ============================================================================
// Choose Your Therapist — transactional email system  ·  "Statement" design
// ----------------------------------------------------------------------------
// White card on warm grey · one deep-green accent · structured detail tables ·
// the number that matters (code / PIN / amount) blown up as the hero.
// Warm messages (confirmations, reminders, certificate) carry a calm banner;
// security + internal-alert mails stay clean and bannerless on purpose.
//
// All builders return a full HTML string ready for helper/mailer.js -> sendMail.
// ============================================================================

const BRAND = {
  name: "Choose Your Therapist",
  email: "hello@chooseyourtherapist.in",
  phone: "+91 80777 57951",
  site: "https://chooseyourtherapist.in",
  // brand theme (same as the website): deep green, gold accent, warm cream
  green: "#14532d",
  greenDark: "#0f3d24",
  greenSoft: "#eef6f1",
  greenLine: "#cfe3d6",
  gold: "#e3a83a",
  goldSoft: "#fdf6e7",
  ink: "#0b1712",
  soft: "#4b5a52",
  faint: "#7c8a83",
  line: "#e8e5dc",
  ground: "#f6f3ec",
  // the favicon logo mark (tree in a head), hosted on the site so every mail client can load it
  mark: "https://www.chooseyourtherapist.in/icons/cyt-icon-192.png",
  font: "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif",
};

const OK = "#15803d";   // confirmed / success
const WARN = "#b45309";  // pending / rescheduled
const STOP = "#b91c1c";  // cancelled
const INFO = "#14532d";  // neutral informational
const MUTE = "#7c8a83";  // low-key (security codes, check-ins)

// escape user-supplied text before it lands in markup
const esc = (s) =>
  String(s ?? "").replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[c]));

// first name for greetings: skips titles, so "Dr. Meera Nair" is greeted as "Meera"
const TITLES = /^(dr|mr|mrs|ms|miss|prof|sri|shri|smt)\.?$/i;
const firstNameOf = (n, fallback = "there") => {
  const parts = String(n || "").trim().split(/\s+/).filter(Boolean);
  while (parts.length > 1 && TITLES.test(parts[0])) parts.shift();
  return parts[0] || fallback;
};

const defaultFoot =
  `You're receiving this because you used ${BRAND.name}. Questions? Just reply to this email.`;

// ---- layout ---------------------------------------------------------------

// Emails used to carry a stock photo banner (hot-linked from Unsplash). It is gone: a thin gold rule under the
// header marks the "warmer" emails instead, so nothing depends on a third-party image.
const bannerRow = () => `
  <tr><td style="padding:0 32px;" class="px"><div style="height:3px;line-height:3px;font-size:0;background:${BRAND.gold};border-radius:3px;width:44px;">&nbsp;</div></td></tr>`;

const shell = ({ preheader = "", withBanner = false, body = "", foot }) => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light only" />
  <meta name="supported-color-schemes" content="light" />
  <title>${BRAND.name}</title>
  <style>
    @media only screen and (max-width: 600px) {
      .card { width: 100% !important; border-radius: 0 !important; }
      .px { padding-left: 20px !important; padding-right: 20px !important; }
      .outer { padding: 0 !important; }
      .h1 { font-size: 21px !important; }
    }
    a { color: ${BRAND.green}; }
  </style>
</head>
<body style="margin:0;padding:0;background:${BRAND.ground};-webkit-text-size-adjust:100%;">
  ${preheader ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${esc(preheader)}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</div>` : ""}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="outer" style="background:${BRAND.ground};padding:28px 12px;font-family:${BRAND.font};">
    <tr><td align="center">
      <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" class="card" style="width:560px;max-width:560px;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid ${BRAND.line};">
        <tr><td style="height:4px;line-height:4px;font-size:0;background:${BRAND.green};">&nbsp;</td></tr>
        <tr><td class="px" style="padding:20px 32px 18px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
            <td style="width:40px;vertical-align:middle;"><a href="${BRAND.site}" style="text-decoration:none;"><img src="${BRAND.mark}" width="40" height="40" alt="CYT" style="display:block;width:40px;height:40px;border:0;border-radius:10px;" /></a></td>
            <td style="padding-left:12px;vertical-align:middle;">
              <div style="font-size:16px;font-weight:800;line-height:1.15;color:${BRAND.green};letter-spacing:-.2px;font-family:${BRAND.font};">${BRAND.name}</div>
              <div style="font-size:11px;line-height:1.4;color:${BRAND.faint};margin-top:2px;font-family:${BRAND.font};">Verified psychologists &middot; online &amp; in person</div>
            </td>
          </tr></table>
        </td></tr>
        <tr><td style="padding:0 32px;" class="px"><div style="height:1px;line-height:1px;font-size:0;background:${BRAND.line};">&nbsp;</div></td></tr>
        ${withBanner ? `<tr><td style="height:24px;line-height:24px;font-size:0;">&nbsp;</td></tr>${bannerRow()}` : ""}
        <tr><td class="px" style="padding:${withBanner ? "18px" : "26px"} 32px 30px;color:${BRAND.ink};font-family:${BRAND.font};">
          ${body}
        </td></tr>
        <tr><td class="px" style="background:#fbfaf6;border-top:1px solid ${BRAND.line};padding:20px 32px 22px;font-family:${BRAND.font};">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
            <td style="font-size:12px;line-height:1.6;color:${BRAND.soft};">
              <b style="color:${BRAND.green};">${BRAND.name} LLP</b><br />
              <a href="mailto:${BRAND.email}" style="color:${BRAND.soft};text-decoration:none;">${BRAND.email}</a> &nbsp;&middot;&nbsp; <a href="tel:+918077757951" style="color:${BRAND.soft};text-decoration:none;">${BRAND.phone}</a>
            </td>
          </tr>
          <tr><td style="padding-top:12px;font-size:11px;line-height:1.6;color:${BRAND.faint};">
            ${foot || defaultFoot}
          </td></tr></table>
        </td></tr>
      </table>
      <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" class="card" style="width:560px;max-width:560px;">
        <tr><td class="px" style="padding:16px 32px 0;text-align:center;font-size:11px;line-height:1.6;color:${BRAND.faint};font-family:${BRAND.font};">
          In a crisis? Call Tele-MANAS <a href="tel:14416" style="color:${BRAND.soft};font-weight:700;text-decoration:none;">14416</a> (free, 24x7). We are not an emergency service.<br />
          <a href="${BRAND.site}" style="color:${BRAND.faint};text-decoration:underline;">chooseyourtherapist.in</a>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

// Some emails are written straight in controllers as a small HTML snippet (a few <p> lines, a table), not a full
// page. The mailer passes those through here so they go out in the same branded shell as every other email.
export const isFullEmailDocument = (html) => /^\s*(<!doctype|<html)/i.test(String(html || ""));
export const wrapEmailHtml = (html, subject = "") =>
  !html || isFullEmailDocument(html)
    ? html
    : shell({
        preheader: subject,
        body: `<div style="font-size:15px;line-height:1.65;color:${BRAND.soft};">${html}</div>`,
      });

// ---- components (callers escape their own dynamic values) ----------------

// "#rrggbb" + alpha → rgba() (8-digit hex is not safe in every mail client)
const tint = (hex, a) => {
  const n = parseInt(String(hex).replace("#", ""), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

// status label: a soft pill with a coloured dot
const eyebrow = (text, color = MUTE) =>
  `<div style="margin:0 0 14px;"><span style="display:inline-block;padding:5px 11px 5px 9px;border-radius:999px;background:${tint(color, 0.08)};border:1px solid ${tint(color, 0.22)};font-size:11px;font-weight:800;letter-spacing:.6px;text-transform:uppercase;color:${color};line-height:1.3;"><span style="display:inline-block;width:7px;height:7px;border-radius:7px;background:${color};margin-right:6px;vertical-align:1px;"></span>${text}</span></div>`;

const heading = (html) =>
  `<div class="h1" style="font-size:23px;font-weight:800;line-height:1.25;letter-spacing:-.3px;margin:0 0 10px;color:${BRAND.ink};">${html}</div>`;

const para = (html) =>
  `<div style="font-size:15px;color:${BRAND.soft};line-height:1.65;margin:0 0 18px;">${html}</div>`;

const note = (html) =>
  `<div style="font-size:12.5px;color:${BRAND.faint};line-height:1.6;margin:0 0 16px;">${html}</div>`;

// rows: [label, valueHtml, mono?]  — falsy rows are dropped. Sits in a soft panel.
const kvTable = (rows) => {
  const clean = rows.filter(Boolean);
  return `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;margin:0 0 20px;background:#fbfaf6;border:1px solid ${BRAND.line};border-radius:14px;">
    ${clean.map(([k, v, mono], i) => {
      const b = i === clean.length - 1 ? "0" : `1px solid ${BRAND.line}`;
      return `<tr>
      <td style="padding:12px 12px 12px 16px;border-bottom:${b};font-size:13px;color:${BRAND.faint};vertical-align:top;white-space:nowrap;">${k}</td>
      <td style="padding:12px 16px 12px 0;border-bottom:${b};font-size:13.5px;color:${BRAND.ink};font-weight:700;text-align:right;vertical-align:top;${mono ? "font-family:'SFMono-Regular',Menlo,Consolas,'Courier New',monospace;font-weight:600;" : ""}">${v}</td>
    </tr>`;
    }).join("")}
  </table>`;
};

const codeHero = (otp) => `
  <div style="background:${BRAND.greenSoft};border:1px solid ${BRAND.greenLine};border-radius:16px;text-align:center;padding:22px 12px 18px;margin:0 0 18px;">
    <div style="font-size:11px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;color:${BRAND.faint};margin-bottom:8px;">Your code</div>
    <div style="font-family:'SFMono-Regular',Menlo,Consolas,'Courier New',monospace;font-size:34px;font-weight:700;letter-spacing:9px;color:${BRAND.green};padding-left:9px;">${esc(otp)}</div>
    <div style="margin-top:12px;"><span style="display:inline-block;background:${BRAND.goldSoft};color:#8a5a0b;font-size:12px;font-weight:700;padding:4px 12px;border-radius:999px;">Valid for 10 minutes</span></div>
  </div>`;

const securityNote = `<div style="font-size:12.5px;color:${BRAND.faint};line-height:1.6;border-top:1px solid ${BRAND.line};padding-top:14px;">&#128274;&nbsp; ${BRAND.name} will never ask you for this code by call, chat or email. If you didn't request it, you can safely ignore this message.</div>`;

const pinBlock = (pin, caption = "Share with your therapist only when the session begins") => `
  <div style="border:1.5px dashed ${BRAND.gold};background:${BRAND.goldSoft};border-radius:16px;text-align:center;padding:16px;margin:0 0 20px;">
    <div style="font-size:11px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;color:#8a5a0b;margin-bottom:8px;">Session PIN</div>
    <div style="font-family:'SFMono-Regular',Menlo,Consolas,'Courier New',monospace;font-size:28px;font-weight:700;letter-spacing:8px;color:${BRAND.green};padding-left:8px;">${esc(pin)}</div>
    <div style="font-size:12px;color:${BRAND.soft};margin-top:6px;">${caption}</div>
  </div>`;

const meetBlock = (link, caption) => `
<div style="background:${BRAND.greenSoft};border:1px solid ${BRAND.greenLine};border-radius:16px;padding:16px 18px;margin:0 0 20px;">
  <div style="font-size:11px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:${BRAND.green};margin-bottom:6px;">&#127909;&nbsp; Google Meet link</div>
  <a href="${link}" style="font-size:15px;font-weight:700;color:${BRAND.green};text-decoration:none;word-break:break-all;">${esc(link)}</a>
  ${caption ? `<div style="font-size:13px;color:${BRAND.soft};margin-top:6px;line-height:1.55;">${esc(caption)}</div>` : ""}
</div>`;

const button = (label, href = BRAND.site) => `
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 4px;"><tr>
    <td style="background:${BRAND.green};border-radius:12px;">
      <a href="${href}" style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;font-family:${BRAND.font};border-radius:12px;">${label} &rarr;</a>
    </td>
  </tr></table>`;

// ============================================================================
// ONE-TIME CODES  (bannerless)
// ============================================================================

const otpMail = ({ title, greetingName, intro, otp, eyebrowText, eyebrowColor = MUTE }) =>
  shell({
    preheader: `${otp} is your ${BRAND.name} code`,
    body:
      eyebrow(eyebrowText, eyebrowColor) +
      heading(title) +
      (greetingName ? para(`Hi ${esc(greetingName)},`) : "") +
      para(intro) +
      codeHero(otp) +
      securityNote,
    foot: `${BRAND.name} &middot; Automated security message &middot; Please don't reply.`,
  });

export const loginOtpEmail = (name, otp) =>
  otpMail({ title: "Sign in to CYT", greetingName: name, intro: "Enter this code to finish signing in.", otp, eyebrowText: "Verification code" });

export const registrationOtpEmail = (name, otp) =>
  otpMail({ title: "Welcome to CYT", greetingName: name, intro: "One step left — confirm your email with the code below.", otp, eyebrowText: "Confirm your email", eyebrowColor: INFO });

export const newsletterSubscriptionOtpEmail = (_email, otp) =>
  otpMail({ title: "Confirm your subscription", intro: "Verify your email to start receiving the CYT newsletter.", otp, eyebrowText: "Confirm subscription", eyebrowColor: INFO });

export const therapistVerificationEmail = (_email, otp) =>
  otpMail({ title: "Verify your email", intro: "Your application is under review. Verify your email to continue onboarding.", otp, eyebrowText: "Therapist onboarding", eyebrowColor: INFO });

// in-person session: the client reads this code to their psychologist to start the session
export const sessionStartOtpMail = ({ name, therapistName, otp }) =>
  otpMail({
    title: "Your session code", greetingName: name, otp, eyebrowText: "In-person session",
    intro: `Your in-person session with ${esc(therapistName || "your psychologist")} is about to start. Share this code with them only when you are with them — it confirms the session has started.`,
  });

export const otpVerificationEmail = (otp) =>
  otpMail({ title: "Verify to continue", intro: "Use this one-time code to verify your email and continue.", otp, eyebrowText: "Verification code" });

export const passwordResetMail = ({ name, otp }) =>
  shell({
    preheader: `${otp} is your password reset code`,
    body:
      eyebrow("Password reset", WARN) +
      heading("Reset your password") +
      (name ? para(`Hi ${esc(name)},`) : "") +
      para("Use this code to set a new password. If you didn't ask for this, you can ignore this email.") +
      codeHero(otp) +
      securityNote,
    foot: `${BRAND.name} &middot; Automated security message &middot; Please don't reply.`,
  });

// ============================================================================
// BOOKING
// ============================================================================

export const bookingRequestReceivedMail = ({
  clientName, therapistName, service, format, sessionDateTime, sessionMode, whom, cname, relation_with_client, notes, bookingId,
}) =>
  shell({
    preheader: "Complete payment to confirm your session",
    body:
      eyebrow("Payment pending", WARN) +
      heading("We've got your request") +
      para(`Dear ${esc(clientName || "there")}, your session with ${esc(therapistName || "your therapist")} is being held for you. It's confirmed the moment payment is complete.`) +
      kvTable([
        ["Therapist", esc(therapistName || "—")],
        ["Service", esc(service || "Counselling")],
        ["Format", esc(format || "Video session")],
        sessionMode && ["Mode", esc(sessionMode)],
        ["Requested slot", esc(sessionDateTime || "To be confirmed")],
        cname && ["Patient", esc(cname)],
      ]) +
      note("You'll get your full confirmation by email as soon as payment succeeds — for online sessions it includes the meeting link.") +
      // opens this same booking ready to pay (no need to fill the form again)
      button("Complete payment", bookingId ? `${BRAND.site}/complete-payment/${bookingId}` : BRAND.site),
  });

// Second, gentler reminder ~a day later for a booking that is still unpaid (services/pendingPaymentMail.js).
// The slot is not held any more, so it says "still open" — /complete-payment checks it before taking payment.
export const bookingStillOpenMail = ({ clientName, therapistName, service, sessionDateTime, sessionMode, bookingId }) =>
  shell({
    preheader: `Your slot with ${therapistName || "your therapist"} is still open`,
    body:
      eyebrow("Still interested?", WARN) +
      heading("Your session isn't booked yet") +
      para(`Dear ${esc(clientName || "there")}, you started booking a session with ${esc(therapistName || "your therapist")} but the payment wasn't completed. The time you picked is still open — you can finish booking it in a minute.`) +
      kvTable([
        ["Therapist", esc(therapistName || "—")],
        ["Service", esc(service || "Counselling")],
        sessionMode && ["Mode", esc(sessionMode)],
        ["Slot", esc(sessionDateTime || "To be confirmed")],
      ]) +
      button("Complete my booking", bookingId ? `${BRAND.site}/complete-payment/${bookingId}` : BRAND.site) +
      note("Not the right time any more? You can pick another slot on the same page. If you don't want this session, just ignore this email — this is the last reminder."),
  });

export const bookingConfirmationMail = ({
  clientName, therapistName, clientAge, transactionId, service, format, sessionDateTime, sessionMode, whom, cname, relation_with_client, notes, meetLink,
}) =>
  shell({
    preheader: `Confirmed · ${sessionDateTime || "your session"}`,
    withBanner: true,
    body:
      eyebrow("Booking confirmed", OK) +
      heading(esc(therapistName || "Your session is confirmed")) +
      para(`${esc(service || "Counselling")} &middot; ${esc(format || "Video session")}`) +
      kvTable([
        ["Date & time", esc(sessionDateTime || "To be confirmed")],
        sessionMode && ["Mode", esc(sessionMode)],
        cname && ["Patient", `${esc(cname)}${clientAge ? " (" + esc(clientAge) + ")" : ""}`],
        transactionId && ["Transaction", esc(transactionId), true],
      ]) +
      (meetLink
        ? meetBlock(meetLink, "Join from My Bookings — it opens 15 minutes before your session. The same link is in your Google Calendar invite.")
        : /offline|in[- ]?person|clinic/i.test(`${format || ""} ${sessionMode || ""}`)
          ? note("This is an in-person session — please reach the clinic a few minutes early.")
          : note("Your meeting link will appear in My Bookings (and as a Google Calendar invite) before the session. Tap Join there — it opens 15 minutes before your session time.")) +
      button("View in dashboard"),
    foot: `${BRAND.name} LLP &middot; Keep this email as your receipt.`,
  });

export const therapistSessionMail = ({
  therapistName, clientName, clientAge, paymentAmount, transactionId, service, format, sessionDateTime, sessionMode, whom, cname, relation_with_client, notes, meetLink,
}) =>
  shell({
    preheader: `New session · ${clientName || ""} · ${sessionDateTime || ""}`,
    body:
      eyebrow("New session", INFO) +
      heading("New session assigned") +
      para(`Hello${therapistName ? " " + esc(therapistName) : ""}, a new session has been booked with you. Log in to verify it and view the details.`) +
      kvTable([
        ["Client", `${esc(clientName || "—")}${clientAge ? " (" + esc(clientAge) + ")" : ""}`],
        cname && cname !== clientName && ["Patient", esc(cname)],
        ["Service", esc(service || "N/A")],
        ["Format", esc(format || "N/A")],
        ["Date & time", esc(sessionDateTime || "To be confirmed")],
        sessionMode && ["Mode", esc(sessionMode)],
        transactionId && ["Transaction", esc(transactionId), true],
        notes && ["Notes", esc(notes)],
      ]) +
      (meetLink ? meetBlock(meetLink, "It's also on your Google Calendar. Join from your Appointments page so the session starts automatically when the client joins.") : "") +
      note(meetLink ? "Tap Join in your dashboard at the session time; tap End when you're done." : "Tap Start in your dashboard at the session time (no PIN needed), then End when you're done.") +
      button("Open therapist dashboard"),
  });

export const newSessionAdminMail = ({
  clientName, clientAge, paymentAmount, transactionId, therapistName, therapistId, service, format, sessionDateTime, sessionMode, whom, cname, relation_with_client, notes,
}) =>
  shell({
    preheader: "New booking recorded",
    body:
      eyebrow("Payment received", OK) +
      heading("New booking recorded") +
      kvTable([
        ["Client", `${esc(clientName || "—")}${clientAge ? " (" + esc(clientAge) + ")" : ""}`],
        cname && cname !== clientName && ["Patient", esc(cname)],
        ["Therapist", `${esc(therapistName || "—")}${therapistId ? " &middot; " + esc(therapistId) : ""}`],
        ["Service", esc(service || "N/A")],
        ["Format", esc(format || "N/A")],
        ["Date & time", esc(sessionDateTime || "To be confirmed")],
        sessionMode && ["Mode", esc(sessionMode)],
        relation_with_client && ["Relation", esc(relation_with_client)],
        (paymentAmount || paymentAmount === 0) && ["Amount", `&#8377;${esc(paymentAmount)}`],
        transactionId && ["Transaction", esc(transactionId), true],
        notes && ["Notes", esc(notes)],
      ]),
    foot: "CYT Management System &middot; Internal notification",
  });

export const sessionRescheduledMail = ({ clientName, therapistName, service, format, oldTime, newTime, meetLink, reason }) =>
  shell({
    preheader: `Your session moved to ${newTime}`,
    body:
      eyebrow("Session rescheduled", WARN) +
      heading("Your session has a new time") +
      para(`Dear ${esc(clientName || "there")}, ${esc(therapistName || "your therapist")} has moved your session.`) +
      kvTable([
        ["New time", esc(newTime), true],
        oldTime && ["Was", esc(oldTime)],
        ["Service", `${esc(service || "Counselling")} &middot; ${esc(format || "Online")}`],
        reason && ["Note from therapist", esc(reason)],
      ]) +
      (meetLink ? meetBlock(meetLink, "Same meeting link as before — Join from My Bookings, it opens 15 minutes before the new time.") : "") +
      button("View in My Bookings", `${BRAND.site.replace("://", "://www.")}/client/my-bookings`) +
      note(`If the new time doesn't work for you, reply to this email or write to <a href="mailto:${BRAND.email}" style="color:${BRAND.green};">${BRAND.email}</a>.`),
  });

export const bookingCancelledMail = ({ recipientName, otherPartyName, service, format, booking_date, action }) => {
  const label = action === "deleted" ? "removed" : "cancelled";
  const when = booking_date
    ? new Date(booking_date).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true }).replace(/\b(am|pm)\b/, (m) => m.toUpperCase()) + " IST"
    : null;
  return shell({
    preheader: `Your session has been ${label}`,
    body:
      eyebrow(`Booking ${label}`, STOP) +
      heading(`Your session was ${label}`) +
      para(`Dear ${esc(recipientName || "there")}, your session with ${esc(otherPartyName || "the other party")} has been ${label} by our team.`) +
      kvTable([
        ["Service", `${esc(service || "Counselling")} &middot; ${esc(format || "Video session")}`],
        when && ["Was scheduled", esc(when)],
      ]) +
      note(`Questions about this? Just reply to this email, or write to <a href="mailto:${BRAND.email}" style="color:${BRAND.green};">${BRAND.email}</a>.`),
  });
};

// ============================================================================
// APPOINTMENT REQUESTS  (pre-booking enquiry flow)
// ============================================================================

export const appointmentStatusMail = ({ firstName, isConfirmed, confirmedTime, concern, phone, adminNote }) =>
  shell({
    preheader: isConfirmed ? "Your appointment is confirmed" : "Your appointment has been rescheduled",
    withBanner: true,
    body:
      eyebrow(isConfirmed ? "Appointment confirmed" : "Appointment rescheduled", isConfirmed ? OK : WARN) +
      heading(`Hi ${esc(firstName || "there")}!`) +
      para(
        isConfirmed
          ? "Good news — your appointment has been confirmed. We look forward to seeing you."
          : "Your appointment has been rescheduled. Please note the updated time below."
      ) +
      kvTable([
        confirmedTime && [isConfirmed ? "Confirmed time" : "New time", esc(confirmedTime)],
        concern && ["Concern", esc(concern)],
        phone && ["Your phone", esc(phone)],
      ]) +
      (adminNote ? note(esc(adminNote)) : "") +
      note(`Any questions or need to reschedule? WhatsApp us at ${BRAND.phone} or reply to this email.`),
  });

// ============================================================================
// NOIDA CENTER — CALENDLY-STYLE BOOKING
// ============================================================================

export const noidaAppointmentConfirmationEmail = ({ name, date, slot, concern, rescheduled = false }) =>
  shell({
    preheader: `Your Noida center visit is booked for ${date}, ${slot}`,
    withBanner: true,
    body:
      eyebrow("Appointment confirmed", OK) +
      heading(`See you soon, ${esc(firstNameOf(name))}`) +
      para("Your in-person session at our Noida therapy center is booked. Please arrive 10 minutes early.") +
      kvTable([
        ["Date", esc(date)],
        ["Time", esc(slot)],
        concern && ["Concern", esc(concern)],
      ]) +
      // Reschedule policy (RESCHEDULES_PER_SESSION in NoidaAppointmentController)
      note(rescheduled
        ? `You've used this session's one reschedule. For any further change or to cancel, WhatsApp us at ${BRAND.phone} or reply to this email.`
        : `Reschedule policy: each session can be rescheduled once, from the Reschedule tab on the booking page. For any further change or to cancel, WhatsApp us at ${BRAND.phone} or reply to this email.`),
  });

// Asked after the desk marks a CYT Noida session "Done".
export const noidaReviewRequestEmail = ({ name, date, therapistName, link }) =>
  shell({
    preheader: "How was your session? It takes a minute.",
    withBanner: true,
    body:
      eyebrow("Your session at CYT Noida", OK) +
      heading(`How did it go, ${esc(firstNameOf(name))}?`) +
      para(`Thank you for visiting us${therapistName ? ` and meeting ${esc(therapistName)}` : ""}${date ? ` on ${esc(date)}` : ""}. Your feedback helps us care for you better — and helps someone else take their first step.`) +
      button("Rate your session", link) +
      note("It takes under a minute. You can choose not to show your name."),
  });

// ============================================================================
// INTERNAL ALERTS  (sent to the CYT inbox, not to clients)
// ============================================================================

export const leadNotificationEmail = (data) => {
  const { name, phone, email, concern, source, age, ...others } = data;
  const getVal = (v) => (v && v !== "Not provided" ? v : null);

  let displayAge = age || "";
  let displayConcern =
    getVal(concern) || getVal(others.reason) || getVal(others.service) || getVal(others.message) || "N/A";

  if (!displayAge && String(displayConcern).includes("Age:")) {
    const ageMatch = String(displayConcern).match(/Age:\s*(.+)/);
    const concernMatch = String(displayConcern).match(/Concern:\s*([\s\S]+)/);
    if (ageMatch) displayAge = ageMatch[1].trim();
    if (concernMatch) displayConcern = concernMatch[1].trim();
  }

  let num = phone ? String(phone).replace(/\D/g, "") : "";
  if (num.length === 10) num = "91" + num; // bare Indian mobile -> add country code
  const tel = num ? "+" + num : "";
  const wa = num ? "https://wa.me/" + num : "";
  const first = firstNameOf(name, "them");
  const now = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });

  const amount = getVal(others.amount);
  const kicker = amount ? `Paid consultation &middot; &#8377;${esc(amount)}` : "New consultation request";
  const link = (href, text) => `<a href="${href}" style="color:${BRAND.green};font-weight:700;text-decoration:none;">${text}</a>`;

  // Call + WhatsApp side by side
  const actions = tel
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 4px;"><tr>
        <td style="background:${BRAND.green};border-radius:12px;"><a href="tel:${tel}" style="display:inline-block;padding:14px 24px;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;font-family:${BRAND.font};">&#128222;&nbsp; Call ${esc(first)}</a></td>
        ${wa ? `<td style="width:10px;"></td><td style="border:1.5px solid ${BRAND.greenLine};border-radius:12px;background:#ffffff;"><a href="${wa}" style="display:inline-block;padding:12.5px 20px;font-size:15px;font-weight:700;color:${BRAND.green};text-decoration:none;font-family:${BRAND.font};">WhatsApp</a></td>` : ""}
      </tr></table>`
    : "";

  return shell({
    preheader: `New ${amount ? "paid " : ""}consultation lead: ${name || ""}`,
    body:
      eyebrow(kicker, amount ? OK : WARN) +
      heading(`${esc(name || "Someone")} has asked to talk`) +
      note(`Received ${esc(now)} IST &middot; Call back within 30 minutes (9 AM &ndash; 9 PM).`) +
      kvTable([
        ["Name", esc(name || "&mdash;")],
        ["Phone", tel ? link(`tel:${tel}`, esc(phone)) : esc(phone || "&mdash;")],
        email && ["Email", link(`mailto:${esc(email)}`, esc(email))],
        displayAge && ["Age", esc(displayAge)],
        ["Source", esc(source || "Website")],
      ]) +
      `<div style="font-size:11px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:${BRAND.faint};margin:0 0 8px;">In their words</div>
      <div style="border-left:3px solid ${BRAND.gold};background:${BRAND.goldSoft};border-radius:0 12px 12px 0;padding:14px 16px;margin:0 0 22px;font-size:15px;line-height:1.65;color:${BRAND.ink};">&ldquo;${esc(displayConcern)}&rdquo;</div>` +
      actions,
    foot: `Internal notification &middot; forwarded from the consultation form on ${BRAND.site.replace("https://", "")}.`,
  });
};

// ============================================================================
// INSTITUTION LEADS — Schools & Colleges page / Corporate (EAP) page enquiries
// ============================================================================

// Pull every field an institution enquiry can carry. New leads send them as separate fields; older ones
// only have the "Key: value" summary in `message`, so fall back to reading that.
export const institutionLeadInfo = (data = {}) => {
  const msg = String(data.message || "");
  const line = (key) => {
    const m = msg.match(new RegExp(`^${key}:\\s*(.+)$`, "im"));
    const v = m ? m[1].trim() : "";
    return v && v !== "Not specified" ? v : "";
  };
  const reqMatch = msg.match(/Requirements:\s*([\s\S]+)$/i);
  const val = (v) => (v && v !== "Not provided" && v !== "Not specified" ? String(v).trim() : "");
  const school = /school|college/i.test(String(data.source || "")) || /student wellbeing/i.test(String(data.concern || ""));
  const services = Array.isArray(data.services) ? data.services.join(", ") : val(data.services) || line("Needs");
  return {
    kind: school ? "school" : "corporate",
    org: val(data.company) || line("Institution") || line("Company"),
    designation: val(data.designation) || line("Designation"),
    type: val(data.industry) || line("Type") || line("Industry"),
    size: val(data.teamSize) || line("Students") || line("Employees"),
    city: val(data.location) || line("City") || line("City / Locations"),
    board: val(data.board) || line("Board / affiliation"),
    workModel: val(data.workModel) || line("Work model"),
    timeline: val(data.timeline) || line("Start") || line("Start timeline"),
    needs: services ? services.split(/\s*,\s*/).filter(Boolean) : [],
    requirements: val(data.requirements) || (reqMatch ? reqMatch[1].trim() : ""),
  };
};

export const isInstitutionLead = (data = {}) =>
  Boolean(data.company) || /Schools & Colleges Page|Corporate Page/i.test(String(data.source || ""));

export const institutionLeadSubject = (data = {}, { assigned = false } = {}) => {
  const i = institutionLeadInfo(data);
  const what = i.kind === "school" ? "School/College enquiry" : "Corporate EAP enquiry";
  const size = i.size ? ` (${i.size} ${i.kind === "school" ? "students" : "employees"})` : "";
  return `${assigned ? "Assigned to you — " : "New "}${what}: ${i.org || data.name || "Unknown"}${size}`;
};

// Full, readable email for the team (also used when a lead is assigned to someone).
export const institutionLeadEmail = (data = {}, { assignedTo = "" } = {}) => {
  const i = institutionLeadInfo(data);
  const school = i.kind === "school";
  const G = "#0f3d24", G2 = "#1e7a4c", GOLD = "#e0ab45", INK = "#111111", SOFT = "#5f645d", FAINT = "#8a8f88", LINE = "#ecece8";
  const name = String(data.name || "").trim();
  const first = firstNameOf(name, "them");
  let num = String(data.phone || "").replace(/\D/g, "");
  if (num.length === 10) num = "91" + num;
  const tel = num ? "+" + num : "";
  const waText = school
    ? `Hello ${first}, thank you for your enquiry about a student wellbeing program for ${i.org || "your institution"}. This is the Choose Your Therapist team — could we set up a 20-minute discovery call this week?`
    : `Hello ${first}, thank you for your enquiry about an Employee Assistance Program for ${i.org || "your company"}. This is the Choose Your Therapist team — could we set up a 20-minute discovery call this week?`;
  const wa = num ? `https://wa.me/${num}?text=${encodeURIComponent(waText)}` : "";
  const mailSubject = school ? `Student wellbeing program for ${i.org || "your institution"} — Choose Your Therapist` : `Employee Assistance Program for ${i.org || "your company"} — Choose Your Therapist`;
  const mailto = data.email ? `mailto:${esc(data.email)}?subject=${encodeURIComponent(mailSubject)}` : "";
  const now = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });

  const sectionTitle = (t) => `<div style="font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:${G2};margin:26px 0 10px;">${t}</div>`;
  const row = (k, v) => (v ? `<tr>
      <td style="padding:10px 14px 10px 0;border-bottom:1px solid ${LINE};font-size:12.5px;color:${FAINT};width:38%;vertical-align:top;">${k}</td>
      <td style="padding:10px 0;border-bottom:1px solid ${LINE};font-size:14px;color:${INK};font-weight:600;vertical-align:top;">${v}</td>
    </tr>` : "");
  const table = (rows) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">${rows.join("")}</table>`;
  const tile = (label, value) => `<td width="33%" style="padding:0 5px;vertical-align:top;">
      <div style="background:#f3f8f4;border:1px solid #dcebe1;border-radius:12px;padding:14px 10px;text-align:center;">
        <div style="font-size:15px;font-weight:800;color:${G};line-height:1.3;">${value ? esc(value) : "&mdash;"}</div>
        <div style="font-size:10.5px;font-weight:700;letter-spacing:.8px;text-transform:uppercase;color:${FAINT};margin-top:5px;">${label}</div>
      </div></td>`;
  const chips = i.needs.length
    ? i.needs.map((n) => `<span style="display:inline-block;margin:0 6px 8px 0;padding:7px 13px;border-radius:999px;background:#eef7f1;border:1px solid #cfe3d6;color:${G};font-size:13px;font-weight:600;">&#10003;&nbsp;${esc(n)}</span>`).join("")
    : `<span style="font-size:13.5px;color:${FAINT};">Not specified</span>`;
  const btn = (label, href, solid) => `<td style="padding:0 8px 8px 0;"><a href="${href}" style="display:inline-block;padding:12px 20px;border-radius:10px;font-size:13.5px;font-weight:700;text-decoration:none;font-family:Arial,sans-serif;${solid ? `background:${G};color:#ffffff;` : `background:#ffffff;color:${G};border:1.5px solid #cfe3d6;`}">${label}</a></td>`;

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>${BRAND.name} — ${school ? "school & college" : "corporate"} enquiry</title></head>
<body style="margin:0;padding:0;background:#eef1ec;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(i.org || name)} · ${esc(i.size || "")} ${school ? "students" : "employees"} · ${esc(name)}${i.designation ? `, ${esc(i.designation)}` : ""}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#eef1ec;padding:20px 10px;">
    <tr><td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;background:#ffffff;border-radius:18px;overflow:hidden;font-family:'Helvetica Neue',Arial,sans-serif;box-shadow:0 2px 6px rgba(0,0,0,.06),0 16px 34px rgba(0,0,0,.06);">
        <tr><td style="background:${G};background-image:linear-gradient(135deg,#1f7a4a 0%,#0f3d24 70%);padding:26px 28px 24px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
            <td style="font-size:11px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:#f6d58a;">${school ? "&#127979; School &amp; College enquiry" : "&#127970; Corporate EAP enquiry"}</td>
            <td align="right" style="font-size:11px;color:#cfe3d6;">${esc(now)} IST</td>
          </tr></table>
          ${assignedTo ? `<div style="display:inline-block;margin-top:14px;padding:5px 12px;border-radius:999px;background:${GOLD};color:#1f2a14;font-size:12px;font-weight:800;">Assigned to ${esc(assignedTo)}</div>` : ""}
          <div style="font-size:26px;font-weight:800;color:#ffffff;line-height:1.25;margin-top:12px;">${esc(i.org || "Institution not given")}</div>
          <div style="font-size:14.5px;color:#d9eadf;margin-top:6px;">${esc(name || "—")}${i.designation ? ` &middot; ${esc(i.designation)}` : ""}${i.city ? ` &middot; ${esc(i.city)}` : ""}</div>
        </td></tr>

        <tr><td style="padding:22px 23px 0;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
            ${tile(school ? "Students" : "Employees", i.size)}
            ${tile(school ? "Type" : "Industry", i.type)}
            ${tile("Wants to start", i.timeline)}
          </tr></table>
        </td></tr>

        <tr><td style="padding:0 28px;">
          ${sectionTitle("Contact person")}
          ${table([
            row("Name", esc(name || "—")),
            row("Designation", esc(i.designation)),
            row("Phone", tel ? `<a href="tel:${tel}" style="color:${G2};text-decoration:none;">${esc(data.phone)}</a>` : esc(data.phone || "—")),
            row("Email", data.email ? `<a href="mailto:${esc(data.email)}" style="color:${G2};text-decoration:none;">${esc(data.email)}</a>` : "—"),
          ])}

          ${sectionTitle(school ? "Institution" : "Company")}
          ${table([
            row(school ? "Institution" : "Company", esc(i.org)),
            row(school ? "Type" : "Industry", esc(i.type)),
            row(school ? "Students" : "Employees", esc(i.size)),
            row(school ? "Board / affiliation" : "Work model", esc(school ? i.board : i.workModel)),
            row(school ? "City" : "City / locations", esc(i.city)),
            row("Wants to start", esc(i.timeline)),
          ])}

          ${sectionTitle("What they need")}
          <div>${chips}</div>

          ${i.requirements ? `${sectionTitle("In their words")}
          <div style="background:#fbf8f0;border-left:4px solid ${GOLD};border-radius:0 12px 12px 0;padding:14px 16px;font-size:14.5px;line-height:1.7;color:#33332e;white-space:pre-line;">${esc(i.requirements)}</div>` : ""}

          ${sectionTitle("Reply")}
          <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
            ${tel ? btn(`Call ${esc(first)}`, `tel:${tel}`, true) : ""}
            ${wa ? btn("WhatsApp", wa, false) : ""}
            ${mailto ? btn("Email", mailto, false) : ""}
          </tr></table>
          <div style="font-size:12.5px;color:${SOFT};line-height:1.6;margin:8px 0 0;">The page promises a reply <b>within one working day</b>, then a 20-minute discovery call and a proposal sized to the ${school ? "institution" : "company"}.</div>
        </td></tr>

        <tr><td style="padding:24px 28px 0;"></td></tr>
        <tr><td style="background:#fafaf8;border-top:1px solid ${LINE};padding:14px 28px;font-size:11px;color:#9a9f97;line-height:1.6;">
          From the ${school ? "Schools &amp; Colleges" : "Corporate (EAP)"} page on chooseyourtherapist.in &middot; also saved in Admin &rarr; Leads
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
};

// "Ask a psychologist" — the client's question got an answer (AskController.answerQuestion)
export const questionAnsweredMail = ({ name, therapistName, therapistRole, question, answer, link }) => {
  const q = String(question || "");
  const a = String(answer || "");
  const qShort = q.length > 220 ? `${q.slice(0, 217).replace(/\s+\S*$/, "")}…` : q;
  const aShort = a.length > 700 ? `${a.slice(0, 697).replace(/\s+\S*$/, "")}…` : a;
  return shell({
    preheader: `${therapistName || "A psychologist"} answered your question`,
    body:
      eyebrow("Your question has an answer", OK) +
      heading(`${name ? esc(firstNameOf(name)) + ", a" : "A"} psychologist answered you`) +
      `<div style="font-size:11px;font-weight:700;letter-spacing:.8px;text-transform:uppercase;color:${BRAND.faint};margin:4px 0 6px;">You asked</div>
       <div style="font-size:13px;color:${BRAND.soft};line-height:1.6;font-style:italic;margin-bottom:16px;">&ldquo;${esc(qShort)}&rdquo;</div>
       <div style="background:#f3f8f4;border-left:3px solid ${BRAND.green};border-radius:0 10px 10px 0;padding:12px 14px;margin-bottom:8px;">
         <div style="font-size:12px;font-weight:700;color:${BRAND.green};margin-bottom:6px;">${esc(therapistName || "CYT psychologist")}${therapistRole ? ` &middot; <span style="font-weight:400;color:${BRAND.soft};">${esc(therapistRole)}</span>` : ""}</div>
         <div style="font-size:13px;color:${BRAND.ink};line-height:1.65;white-space:pre-line;">${esc(aShort)}</div>
       </div>
       ${a.length > 700 ? `<div style="font-size:11.5px;color:${BRAND.faint};margin-bottom:12px;">Read the full answer in your account.</div>` : `<div style="height:10px;"></div>`}` +
      button("Read the full answer", link) +
      `<div style="height:14px;"></div>` +
      note("Your name is never shown with your question. If you'd like to talk it through, you can book a session with this psychologist from your account.") +
      note("If you are in danger or thinking of harming yourself, call <b>Tele-MANAS 14416</b> (free, 24x7) or <b>112</b> now."),
  });
};

// ============================================================================
// ONBOARDING & LIFECYCLE
// ============================================================================

const PLAN_ROWS = [["Monthly", "₹999"], ["6 months", "₹4,999"], ["12 months", "₹7,300"]];
// opens the packages modal on /therapist-registration with their email filled in
const paymentLink = (email) => `${BRAND.site.replace("://", "://www.")}/therapist-registration?packages=1&email=${encodeURIComponent(email || "")}`;
const visibilityNote = note("Your subscription is for listing and visibility on Choose Your Therapist. We don't promise a number of clients — bookings depend on how complete and active your profile is. The full terms are shown before you pay.");

export const therapistSubscriptionReminderMail = ({ name, email, expired }) =>
  shell({
    preheader: expired
      ? "Your CYT profile is no longer live — renew to show up for clients again"
      : "Your CYT profile is not live yet — choose a package to go live",
    body:
      eyebrow(expired ? "Not live — package ended" : "Approved · not live yet", WARN) +
      heading(expired
        ? `${name ? esc(name) + ", your" : "Your"} profile is no longer live`
        : `${name ? esc(name) + ", your" : "Your"} profile is not live yet`) +
      para(expired
        ? "Your listing package on Choose Your Therapist has ended, so clients can no longer find your profile in our directory. Renew to show up for clients again."
        : "Your therapist profile is approved, but <b>clients can't see it yet</b>. Choose a listing package and complete your profile — it goes live within an hour after that.") +
      kvTable([["Login email", esc(email || "—"), true], ...PLAN_ROWS]) +
      para("<b>On every booking through CYT:</b> 70% of the session fee goes to you and 30% to CYT.") +
      button(expired ? "Renew to go live again" : "Choose a package", paymentLink(email)) +
      visibilityNote +
      note(`Questions? Write to <a href="mailto:${BRAND.email}" style="color:${BRAND.green};">${BRAND.email}</a>.`),
  });

// Automatic plan-ending / plan-ended email (services/renewalReminder.js). Paid plans only - free listings never get it.
// stage: "d7" | "d3" | "d1" (before the end date) or "after" (sent every day once it has ended).
export const therapistRenewalMail = ({ name, email, stage, daysLeft = 0, daysSince = 0, endsOn, planLabel, stats, imageCid }) => {
  const ended = stage === "after";
  const firstName = firstNameOf(name);
  const statRow = stats && (stats.views || stats.visitors || stats.book)
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 18px;border-collapse:separate;border-spacing:8px 0;"><tr>${
        [["Profile views", stats.views], ["People who visited", stats.visitors], ["Book clicks", stats.book]].map(([k, v]) =>
          `<td style="background:#f3f8f4;border-radius:12px;padding:12px 8px;text-align:center;width:33%;"><div style="font-size:22px;font-weight:800;color:${BRAND.green};">${Number(v || 0).toLocaleString("en-IN")}</div><div style="font-size:11.5px;color:${BRAND.soft};margin-top:2px;">${k}</div></td>`).join("")
      }</tr></table><div style="font-size:11.5px;color:${BRAND.faint};text-align:center;margin:-8px 0 16px;">Your profile in the last 30 days</div>`
    : "";
  const when = daysLeft <= 1 ? "tomorrow" : `in ${daysLeft} days`;
  return shell({
    preheader: ended
      ? "Your CYT plan has ended - you're no longer shown on the home page. Renew in a minute."
      : `Your CYT listing plan ends ${when} - renew to stay on the home page.`,
    body:
      (imageCid ? `<a href="${paymentLink(email)}" style="display:block;margin:0 0 20px;"><img src="cid:${imageCid}" width="560" alt="${ended ? "Get back on the CYT home page - renew your plan" : "Stay on the CYT home page - renew your plan"}" style="display:block;width:100%;max-width:560px;height:auto;border-radius:14px;border:0;" /></a>` : "") +
      eyebrow(ended ? `Plan ended${daysSince > 1 ? ` &middot; ${daysSince} days ago` : ""}` : `Plan ends ${when}`, ended ? STOP : WARN) +
      heading(ended ? `${esc(firstName)}, you're off the CYT home page` : `${esc(firstName)}, keep your spot on the home page`) +
      para(ended
        ? `Your ${planLabel ? `<b>${esc(planLabel)}</b> ` : ""}listing plan ended on <b>${esc(endsOn)}</b>. Your profile is still in our therapist directory, but it's <b>no longer shown on the CYT home page</b> - where most visitors start. Renew and you're back on the home page straight away.`
        : `Your ${planLabel ? `<b>${esc(planLabel)}</b> ` : ""}listing plan ends on <b>${esc(endsOn)}</b>. After that your profile stays in the directory, but it <b>won't be shown on the CYT home page</b>. Renew now and nothing changes for your clients.`) +
      statRow +
      kvTable([["Login email", esc(email || "-"), true], ...PLAN_ROWS]) +
      button(ended ? "Renew &amp; get back on the home page" : "Renew my plan", paymentLink(email)) +
      visibilityNote +
      note(`Questions? Write to <a href="mailto:${BRAND.email}" style="color:${BRAND.green};">${BRAND.email}</a> or call ${BRAND.phone}.`),
    foot: `You're receiving this because your listing plan on ${BRAND.name} ${ended ? "has ended" : "is ending"}. These emails stop as soon as you renew.`,
  });
};

const goLiveSteps = () => `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin-bottom:16px;">
    ${[
      ["1", "Choose a listing package", "Monthly, 6 months or 12 months — pay securely online."],
      ["2", "Complete your full profile", "Photo, About you, specialisations, fees and weekly availability."],
      ["3", "Goes live within 1 hour", "Once your package and profile are done, your profile shows on the website within an hour."],
      ["4", "We email your public link", "Share it on WhatsApp, Instagram and LinkedIn so clients can find you."],
    ].map(([n, t, d]) => `<tr>
      <td style="width:30px;padding:0 10px 12px 0;vertical-align:top;"><div style="width:24px;height:24px;border-radius:50%;background:#e8f2ec;color:${BRAND.green};font-size:12px;font-weight:700;text-align:center;line-height:24px;">${n}</div></td>
      <td style="padding:0 0 12px;vertical-align:top;font-size:12.5px;color:${BRAND.soft};line-height:1.55;"><b style="color:${BRAND.ink};">${t}</b><br>${d}</td>
    </tr>`).join("")}
  </table>`;

// Clinical Assessments add-on: the admin approved the therapist's details (next: consent + payment) or sent them back
export const addonReviewMail = ({ name, approved, reason }) =>
  shell({
    preheader: approved ? "Your Clinical Assessments details are approved — sign the consent and activate" : "Please update your Clinical Assessments details",
    body:
      eyebrow(approved ? "Details approved" : "Action needed", approved ? OK : WARN) +
      heading(approved ? `You're approved${name ? ", " + esc(name) : ""}` : "Please update your details") +
      (approved
        ? para("CYT has checked your qualification, registration number and signature for the Clinical Assessments add-on. Two short steps are left: read and accept the informed consent, then pay to activate it.")
        : para("CYT could not approve your Clinical Assessments details yet.") + (reason ? para(`<b>Reason:</b> ${esc(reason)}`) : "") + para("Please correct them and send them again.")) +
      button(approved ? "Continue" : "Update my details", "https://www.chooseyourtherapist.in/therapist-questionnaires?buy=1") +
      note(`Questions? Write to <a href="mailto:${BRAND.email}" style="color:${BRAND.green};">${BRAND.email}</a>.`),
  });

export const therapistApprovedMail = ({ name, email }) =>
  shell({
    preheader: "Your CYT therapist profile is approved — choose a package to go live",
    body:
      eyebrow("Profile approved", OK) +
      heading(`You're approved${name ? ", " + esc(name) : ""}`) +
      para("Your therapist profile has been approved. Here's how to go live on Choose Your Therapist:") +
      goLiveSteps() +
      kvTable([["Login email", esc(email || "—"), true], ...PLAN_ROWS]) +
      para("<b>On every booking through CYT:</b> 70% of the session fee goes to you and 30% to CYT.") +
      button("Choose a package", paymentLink(email)) +
      visibilityNote +
      note(`Any issues or questions? Write to <a href="mailto:${BRAND.email}" style="color:${BRAND.green};">${BRAND.email}</a>.`),
  });

// sent the first time a profile actually shows on the website
export const therapistProfileLiveMail = ({ name, link }) =>
  shell({
    preheader: "Your profile is live on Choose Your Therapist — here's your public link",
    withBanner: true,
    body:
      eyebrow("You're live", OK) +
      heading(`${name ? esc(name) + ", your" : "Your"} profile is now live`) +
      para("Clients can now find your profile on Choose Your Therapist and book sessions with you. Here is your public profile link:") +
      `<div style="background:#f0f4f1;border-radius:12px;padding:14px 16px;margin-bottom:16px;word-break:break-all;font-size:13px;"><a href="${link}" style="color:${BRAND.green};font-weight:700;text-decoration:none;">${esc(link)}</a></div>` +
      button("View my public profile", link) +
      para("<b>Tip:</b> share this link on WhatsApp, Instagram, LinkedIn and your website — profiles that are shared and kept up to date get found more often.") +
      note("Keep your weekly availability and fees updated so clients can book open slots."),
  });

export const therapistPaymentMail = ({ name, email }) =>
  shell({
    preheader: "Activate your Choose Your Therapist profile",
    body:
      eyebrow("Activate your profile", WARN) +
      heading(`${name ? esc(name) + ", your" : "Your"} profile is ready to go live`) +
      para("Your application is approved. Choose a subscription plan to make your profile visible to clients on Choose Your Therapist.") +
      kvTable(PLAN_ROWS) +
      button("Choose a plan", paymentLink(email)) +
      visibilityNote,
  });

export const therapistCompleteProfileMail = ({ name, items = [], note: msg, link, live }) =>
  shell({
    preheader: "A few details are missing from your therapist profile",
    body:
      eyebrow(live ? "Profile check" : "Complete your profile", WARN) +
      heading(`${name ? esc(name) + ", please" : "Please"} complete your profile`) +
      para(live
        ? "We're reviewing every live profile on Choose Your Therapist. Yours is missing the details below — complete profiles are shown higher and get far more enquiries."
        : "Your profile is missing the details below. Please add them so we can review and publish your profile.") +
      `<div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:10px;padding:12px 14px;margin-bottom:16px;">
        ${items.map((i) => `<div style="font-size:12.5px;color:#7c2d12;padding:3px 0;">&#9675;&nbsp; ${esc(i)}</div>`).join("")}
      </div>` +
      (msg ? `<div style="font-size:12.5px;color:${BRAND.ink};background:#f6f7f4;border-radius:10px;padding:10px 12px;margin-bottom:16px;">${esc(msg)}</div>` : "") +
      button("Complete my profile", link) +
      note(`This link works for 14 days. ${live ? "After you submit, our team checks your profile again." : "After you submit, our team reviews your profile."}`),
  });

export const noidaOfferCodeMail = ({ name, code, offer, personal = true }) =>
  shell({
    preheader: `Your code ${code} — ${offer.discount}`,
    body:
      eyebrow("Your offer code", OK) +
      heading(`Hi${name ? " " + esc(name) : ""}, here's your ${esc(offer.discount)} code`) +
      para(esc(offer.title) + ". Use this code when you book at our Noida centre.") +
      `<div style="margin:18px 0;padding:16px;border:2px dashed ${BRAND.green};border-radius:12px;text-align:center;font-family:Arial,sans-serif;font-size:24px;font-weight:800;letter-spacing:2px;color:${BRAND.green};">${esc(code)}</div>` +
      kvTable([
        offer.window && ["Valid for", esc(offer.window)],
        ["Applies to", offer.appliesTo === "package" ? "Packages" : offer.appliesTo === "session" ? "Single sessions" : "Sessions &amp; packages"],
        offer.validUntil && ["Book by", esc(offer.validUntil)],
        personal && ["Note", "Works once, with the phone number you claimed it with."],
      ]) +
      button("Book a session", "https://www.chooseyourtherapist.in/noida-appointment") +
      note("Enter the code in the Coupon box before paying."),
  });

// festival "book 1, get 1" offer — the free session's link
// Diwali 2026 (8 Nov): no gifted sessions that day. Shown only while it's still ahead.
const DIWALI_BLACKOUT = Date.now() < Date.parse("2026-11-09T00:00:00+05:30") ? ["Not available", "8 Nov (Diwali)"] : null;
const giftDay = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const giftLinkBox = (link) =>
  `<div style="margin:0 0 16px;padding:13px 14px;border:2px dashed #c9a24a;border-radius:12px;background:#fffaf0;text-align:center;">
    <div style="font-size:10px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:#8f6a14;margin-bottom:6px;">Free session link</div>
    <a href="${link}" style="font-size:13.5px;font-weight:700;color:#7a1426;text-decoration:none;word-break:break-all;">${esc(link)}</a>
  </div>`;

export const festivalGiftBuyerMail = ({ name, link, validTill, recipientName, offerTitle = "Diwali 1+1" }) =>
  shell({
    preheader: `Your free session link — use it before ${giftDay(validTill)}`,
    body:
      eyebrow(`${esc(offerTitle)} · Shubh Deepawali`, OK) +
      heading(`Hi ${esc(first(name))}, your free session is ready 🪔`) +
      para(`Thank you for booking with us. Your second session is <b>free</b> — ${recipientName ? `you chose to gift it to <b>${esc(recipientName)}</b>. Share this link with them (we've emailed them too, if you gave their email).` : "use it yourself, or gift it to someone you care about. Just share this link."}`) +
      giftLinkBox(link) +
      kvTable([["Use it by", esc(giftDay(validTill))], ["Mode", "In-person (Noida) or Online"], DIWALI_BLACKOUT]) +
      button("Book the free session", link) +
      note("You'll also find this link in My Space on the website. It works once."),
  });

export const festivalGiftRecipientMail = ({ name, from, link, validTill, offerTitle = "Diwali 1+1" }) =>
  shell({
    preheader: `${from} gifted you a free therapy session`,
    body:
      eyebrow(`A gift for you · Shubh Deepawali`, OK) +
      heading(`Hi ${esc(first(name))}, ${esc(from)} has gifted you a free session 🪔`) +
      para(`A one-to-one session with an experienced counselling psychologist at Choose Your Therapist — in person at our Noida centre or online, whichever suits you. It's completely free and private.`) +
      giftLinkBox(link) +
      kvTable([["Book by", esc(giftDay(validTill))], ["Cost", "Free"], DIWALI_BLACKOUT]) +
      button("Pick my time", link) +
      note(`Part of our ${esc(offerTitle)} offer. The link works once.`),
  });

export const therapistAvailabilityReminderMail =({ name, hasHours, freeCount, sample = [], link, unsubscribe }) =>
  shell({
    preheader: hasHours ? `${freeCount} of your session slots are still open` : "Set your session timings so clients can book you",
    body:
      eyebrow(hasHours ? "Open slots" : "Timings needed", WARN) +
      heading(hasHours ? `Hi${name ? " " + esc(name) : ""}, you have ${freeCount} open slots` : `Hi${name ? " " + esc(name) : ""}, set your timings`) +
      para(hasHours
        ? "These sessions in the next 3 days are still free. If your plans have changed, update your timings so clients only see hours you can actually take."
        : "You haven't set your weekly hours yet, so clients can't book a session with you. It takes a minute — tap the hours you're available.") +
      (sample.length ? kvTable([["Still open", esc(sample.join(" · "))]]) : "") +
      button(hasHours ? "Review my timings" : "Set my timings", link) +
      note(`Don't want these reminders? <a href="${unsubscribe}" style="color:${BRAND.green};">Stop availability reminders</a>.`),
  });

export const therapistApplicationRejectedMail = ({ name, reason }) =>
  shell({
    preheader: "An update on your CYT therapist application",
    body:
      eyebrow("Application update", STOP) +
      heading(`Hi${name ? " " + esc(name) : ""}, we couldn't approve your application`) +
      para("Thank you for applying to join Choose Your Therapist. After reviewing your application and documents, we're unable to approve it at this time.") +
      (reason ? kvTable([["Reason", esc(reason), true]]) : "") +
      para("If you think this is a mistake, or you can share updated documents, just reply to this email or apply again.") +
      button("Apply again", `${BRAND.site}/therapist-registration`) +
      note(`Questions? Write to <a href="mailto:${BRAND.email}" style="color:${BRAND.green};">${BRAND.email}</a>.`),
  });

export const therapistReuploadMail = ({ name, docs = [], note: msg, link }) =>
  shell({
    preheader: "Please re-upload a document for your CYT application",
    body:
      eyebrow("Action needed", WARN) +
      heading(`Hi${name ? " " + esc(name) : ""}, one more step`) +
      para("We're reviewing your therapist application and need a clearer or updated copy of the following:") +
      kvTable(docs.map((d) => [esc(d), "Please upload again", true])) +
      (msg ? para(`<strong>Note from our team:</strong> ${esc(msg)}`) : "") +
      button("Upload documents", link) +
      note("This link is valid for 7 days and only works for your application."),
  });

export const welcomeCredentialsMail = ({ name, email }) =>
  shell({
    preheader: `Welcome to ${BRAND.name}`,
    withBanner: true,
    body:
      eyebrow("Welcome", INFO) +
      heading(`Welcome to CYT${name ? ", " + esc(name) : ""}`) +
      para("Thank you for registering. Use the email below to sign in to your dashboard.") +
      kvTable([["Login email", esc(email || "—"), true]]) +
      button("Go to login", `${BRAND.site}/login`),
  });

export const certificateIssuedMail = ({ recipientName, certLabel, certNumber, role, startDate, endDate, verifyLink }) =>
  shell({
    preheader: `Your ${certLabel || "certificate"} from ${BRAND.name}`,
    withBanner: true,
    body:
      eyebrow("Certificate issued", OK) +
      heading(esc(certLabel || "Certificate")) +
      para(`Dear ${esc(recipientName || "there")}, congratulations! We're pleased to issue your ${esc(certLabel || "certificate")} from ${BRAND.name} LLP.`) +
      kvTable([
        certNumber && ["Certificate no.", esc(certNumber), true],
        role && ["Role / designation", esc(role)],
        startDate && ["Start date", esc(startDate)],
        endDate && ["End date", esc(endDate)],
        ["Organisation", `${BRAND.name} LLP`],
      ]) +
      (verifyLink ? para(`Anyone, such as your college or a future employer, can check that it is genuine by scanning the QR on it or opening <a href="${verifyLink}" style="color:${BRAND.green};">${esc(verifyLink.replace(/^https?:\/\/(www\.)?/, ""))}</a>.`) : "") +
      note(`&#128206; Your certificate is attached as a PDF. Contact <a href="mailto:${BRAND.email}" style="color:${BRAND.green};">${BRAND.email}</a> for a duplicate or any change.`) +
      `<div style="font-size:12px;color:${BRAND.soft};line-height:1.6;margin-top:14px;">With warm regards,<br><strong style="color:${BRAND.ink};">Mr. Deepak Kumar</strong><br>Director, Psychologist &middot; ${BRAND.name} LLP</div>`,
  });

export const broadcastMail = ({ firstName, message, ctaText, ctaLink }) =>
  shell({
    preheader: message ? String(message).replace(/\s+/g, " ").slice(0, 90) : `A note from ${BRAND.name}`,
    withBanner: true,
    body:
      eyebrow("From the CYT team", INFO) +
      heading(`Hi ${esc(firstName || "there")},`) +
      `<div style="font-size:13px;color:${BRAND.soft};line-height:1.7;white-space:pre-wrap;margin-bottom:16px;">${message || ""}</div>` +
      (ctaText && ctaLink ? button(esc(ctaText), ctaLink) : ""),
    foot: "You're receiving this as a member of Choose Your Therapist &middot; Unsubscribe anytime",
  });

export const reminderCheckinMail = ({ firstName, customNote }) =>
  shell({
    preheader: "A gentle check-in from Choose Your Therapist",
    withBanner: true,
    body:
      eyebrow("Checking in", MUTE) +
      heading(`It's been a while, ${esc(firstName || "there")}`) +
      para("Consistency is where therapy does its work. Whenever you're ready to pick things back up, booking your next session takes under a minute.") +
      (customNote ? note(esc(customNote)) : "") +
      button("Book your next session"),
    foot: "You're receiving this as a past client of CYT &middot; Unsubscribe anytime",
  });

// a therapist reached one or more achievements (services/achievementJob.js)
export const achievementUnlockedMail = ({ firstName, items = [], link }) =>
  shell({
    preheader: items.length > 1 ? `You unlocked ${items.length} achievements on CYT` : `You unlocked ${items[0]?.title || "an achievement"} on CYT`,
    withBanner: true,
    body:
      eyebrow("Achievement unlocked", OK) +
      heading(`Congratulations, ${esc(firstName || "there")}!`) +
      para(items.length > 1 ? "You've earned new achievements on Choose Your Therapist:" : "You've earned a new achievement on Choose Your Therapist:") +
      items.map((a) => `<div style="border:1px solid #e6d3a3;background:#fffaf0;border-radius:12px;padding:12px 14px;margin:0 0 10px;">
        <div style="font-size:15px;font-weight:700;color:#14532d;">&#127942; ${esc(a.title)}</div>
        <div style="font-size:12.5px;color:#5b6157;margin-top:3px;line-height:1.5;">Awarded ${esc(a.line)}.</div></div>`).join("") +
      note("Your certificate is ready to download and share — it has a code and QR that anyone can verify. Earned badges also show on your public profile.") +
      button("See my certificates", link),
    foot: "You're receiving this as a therapist on Choose Your Therapist.",
  });

// a week or more after a completed session with no next one booked (services/rebookNudge.js)
export const rebookNudgeMail = ({ firstName, therapistName, lastDate, slotText, bookHref, otherHref, credit, unsubscribe }) =>
  shell({
    preheader: `Ready for your next session with ${therapistName}?`,
    withBanner: true,
    body:
      eyebrow("Keep the momentum going", OK) +
      heading(`Hi ${esc(firstName || "there")}, how are you doing?`) +
      para(`Your last session with ${esc(therapistName)} was on ${esc(lastDate)}. Regular sessions are where therapy does its work — booking the next one takes under a minute.`) +
      (credit > 0 ? note(`You have <b>&#8377;${Number(credit).toLocaleString("en-IN")} referral credit</b> — it comes off your next booking automatically.`) : "") +
      button(slotText ? `Book ${esc(slotText)}` : `Book with ${esc(therapistName)}`, bookHref) +
      `<div style="text-align:center;margin-top:12px;font-size:12px;"><a href="${otherHref}" style="color:${BRAND.green};font-weight:600;">Pick another time</a></div>`,
    foot: `You're receiving this because you had a session with CYT &middot; <a href="${unsubscribe}" style="color:#9a9f97;">Stop these reminders</a>`,
  });

// ============================================================================
// PLAIN-TEXT BODIES  (unchanged — used alongside the HTML above)
// ============================================================================

const slotText = (d) => {
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return "to be confirmed";
  return (
    dt.toLocaleString("en-IN", {
      weekday: "short", day: "numeric", month: "short", year: "numeric",
      hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata",
    }) + " IST"
  );
};

export const clientText = (booking, txId) =>
  `Session Confirmed for ${slotText(booking.booking_date)}. Transaction: ${txId}.${booking.meet_link ? ` Google Meet link: ${booking.meet_link}` : ""}`;

export const therapistText = (booking, txId) =>
  `NEW SESSION assigned for ${slotText(booking.booking_date)}. Client: ${booking.client.name}. Transaction: ${txId}. Please log in to your dashboard for details.`;

export const adminText = (booking, txId) =>
  `CONFIRMED BOOKING: ${booking.client.name} with ${booking.therapist.user.name} on ${slotText(booking.booking_date)}. Amount: ₹${booking.amount}. Transaction: ${txId}.`;

// ============================================================================
// TEAM (staff system) — internal mails to team members and managers
// ============================================================================

const ADMIN_SITE = "https://cyt.chooseyourtherapist.in";
const teamFoot = `${BRAND.name} LLP &middot; Team workspace &middot; You're receiving this because you're part of the CYT team.`;
const fmtDay = (d) => (d ? new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "");
const LEAVE_TYPES = { casual: "Casual leave", sick: "Sick leave", emergency: "Emergency leave", other: "Other" };
const leaveRange = ({ from, to, halfDay }) => (from === to ? `${fmtDay(from)}${halfDay ? " (half day)" : ""}` : `${fmtDay(from)} → ${fmtDay(to)}`);
const multiline = (s) => esc(s).replace(/\n/g, "<br />");
const first = (n) => firstNameOf(n);

export const staffTaskMail = ({ name, title, note: details, due, priority, by }) =>
  shell({
    preheader: `New task: ${title}`,
    body:
      eyebrow(priority === "high" ? "New task · High priority" : "New task", priority === "high" ? STOP : INFO) +
      heading(esc(title)) +
      para(`Hi ${esc(first(name))}, ${by ? esc(by) + " has" : "you've been"} assigned you a new task.`) +
      (details ? `<div style="background:#f6f7f4;border-radius:10px;padding:12px 14px;font-size:12.5px;color:${BRAND.ink};line-height:1.6;margin-bottom:16px;">${multiline(details)}</div>` : "") +
      kvTable([
        ["Due", due ? esc(fmtDay(due)) : "No deadline"],
        ["Priority", priority === "high" ? `<span style="color:${STOP};">High</span>` : priority === "low" ? "Low" : "Normal"],
        by && ["Assigned by", esc(by)],
      ]) +
      button("Open my dashboard", `${ADMIN_SITE}/home`) +
      note("Mark it done from your dashboard once it's finished."),
    foot: teamFoot,
  });

export const staffNoticeMail = ({ name, title, body: message, important, by }) =>
  shell({
    preheader: `${important ? "Important: " : ""}${title}`,
    body:
      eyebrow(important ? "Important notice" : "Team notice", important ? WARN : INFO) +
      heading(esc(title)) +
      para(`Hi ${esc(first(name))},`) +
      (message ? `<div style="font-size:13px;color:${BRAND.ink};line-height:1.7;margin-bottom:16px;">${multiline(message)}</div>` : "") +
      (by ? note(`— ${esc(by)}`) : "") +
      button("View on dashboard", `${ADMIN_SITE}/home`),
    foot: teamFoot,
  });

export const staffLeaveRequestMail = ({ managerName, staffName, leave }) =>
  shell({
    preheader: `${staffName} requested leave: ${leaveRange(leave)}`,
    body:
      eyebrow("Leave request", WARN) +
      heading(`${esc(staffName)} has asked for leave`) +
      para(`Hi ${esc(first(managerName))}, a new leave request needs your approval.`) +
      kvTable([
        ["Dates", esc(leaveRange(leave))],
        ["Working days", String(leave.halfDay ? 0.5 : leave.days)],
        ["Type", LEAVE_TYPES[leave.type] || "Leave"],
        leave.reason && ["Reason", multiline(leave.reason)],
      ]) +
      button("Review request", `${ADMIN_SITE}/team`),
    foot: teamFoot,
  });

export const staffLeaveDecisionMail = ({ name, leave, approved, by, decisionNote }) =>
  shell({
    preheader: `Your leave ${approved ? "is approved" : "was not approved"}: ${leaveRange(leave)}`,
    body:
      eyebrow(approved ? "Leave approved" : "Leave not approved", approved ? OK : STOP) +
      heading(approved ? `Your leave is approved${name ? ", " + esc(first(name)) : ""}` : `Your leave request wasn't approved${name ? ", " + esc(first(name)) : ""}`) +
      para(approved ? "Enjoy your time off — the team has been updated." : "Please speak to your manager if you'd like to discuss it or apply for different dates.") +
      kvTable([
        ["Dates", esc(leaveRange(leave))],
        ["Type", LEAVE_TYPES[leave.type] || "Leave"],
        by && ["Decided by", esc(by)],
        decisionNote && ["Note", multiline(decisionNote)],
      ]) +
      button("Open my dashboard", `${ADMIN_SITE}/home`),
    foot: teamFoot,
  });

export const staffWfhRequestMail = ({ managerName, staffName, date, reason }) =>
  shell({
    preheader: `${staffName} asked to work from home on ${fmtDay(date)}`,
    body:
      eyebrow("Work from home request", WARN) +
      heading(`${esc(staffName)} wants to work from home`) +
      para(`Hi ${esc(first(managerName))}, this needs your approval.`) +
      kvTable([["Date", esc(fmtDay(date))], reason && ["Reason", multiline(reason)]]) +
      button("Review request", `${ADMIN_SITE}/team`),
    foot: teamFoot,
  });

export const staffWfhDecisionMail = ({ name, date, approved, by, decisionNote }) =>
  shell({
    preheader: `Work from home on ${fmtDay(date)}: ${approved ? "approved" : "not approved"}`,
    body:
      eyebrow(approved ? "WFH approved" : "WFH not approved", approved ? OK : STOP) +
      heading(approved ? `You can work from home, ${esc(first(name))}` : `Please come to the office, ${esc(first(name))}`) +
      para(approved ? "You can check in from anywhere on this day." : "Your work-from-home request for this day wasn't approved.") +
      kvTable([["Date", esc(fmtDay(date))], by && ["Decided by", esc(by)], decisionNote && ["Note", multiline(decisionNote)]]) +
      button("Open my dashboard", `${ADMIN_SITE}/home`),
    foot: teamFoot,
  });

// ============================================================================
// NOIDA COLLABORATION  (professionals practising at CYT Noida on a booking basis)
// ============================================================================

const COLLAB_FORM = `${BRAND.site}/collaborate-noida`;
const collabTerms = () => kvTable([
  ["Basis", "Booking basis — come in only for booked sessions"],
  ["Your share", "70% of each session fee"],
  ["Payout", "Weekly, with a statement"],
]);
const collabFoot = `${BRAND.name} &middot; CYT Noida, Sector 51 &middot; ${BRAND.phone}`;

export const collabApplicationReceivedMail = ({ name, role, preferred }) =>
  shell({
    preheader: "We've received your application to practise at CYT Noida",
    withBanner: true,
    body:
      eyebrow("Application received", INFO) +
      heading(`Thank you${name ? ", " + esc(name) : ""}`) +
      para("Thanks for applying to practise at <b>Choose Your Therapist, Noida (Sector 51)</b>. Our team will call you within <b>2 working days</b> for a short screening.") +
      kvTable([role && ["Profession", esc(role)], preferred && ["Preferred timing", esc(preferred)]]) +
      collabTerms() +
      note("Your timing is a preference — your final consultation hours are confirmed with you once your profile is verified."),
    foot: collabFoot,
  });

// status: screening | approved | on_hold | rejected
export const collabStatusMail = ({ name, status, phone }) => {
  const hi = `Hi${name ? " " + esc(name) : ""}`;
  const v = {
    screening: {
      pre: "Your CYT Noida application is in screening",
      body: eyebrow("In screening", WARN) + heading(`${hi}, your application is being reviewed`) +
        para(`We've started screening your application. Expect a call from our team${phone ? ` on <b>+91 ${esc(phone)}</b>` : ""} soon to talk about your practice.`) +
        para("Please keep your qualification and registration documents handy — we'll ask for them on the call."),
    },
    approved: {
      pre: "You're approved to practise at CYT Noida",
      body: eyebrow("Approved", OK) + heading(`Congratulations${name ? ", " + esc(name) : ""} — you're approved!`) +
        para("Your profile has been verified and you're approved to practise at <b>CYT Noida, Sector 51</b>.") +
        para("<b>Next step:</b> we'll confirm your consultation hours with you. Once they're set, you'll be listed on our Noida booking page and clients can book you.") +
        collabTerms(),
    },
    on_hold: {
      pre: "An update on your CYT Noida application",
      body: eyebrow("On hold", WARN) + heading(`${hi}, your application is on hold`) +
        para("We've paused your application for now — usually because the hours you'd like are full, or we're waiting on a document. We'll get back to you as soon as we can.") +
        para("If anything has changed on your side, just reply to this email."),
    },
    rejected: {
      pre: "An update on your CYT Noida application",
      body: eyebrow("Application update", STOP) + heading(`${hi}, thank you for applying`) +
        para("Thank you for your interest in practising at CYT Noida. After reviewing your application, we're unable to take it forward at this time.") +
        para("This may change as the centre grows — you're welcome to apply again later.") +
        button("Visit the application page", COLLAB_FORM),
    },
  }[status];
  if (!v) return null;
  return shell({
    preheader: v.pre,
    withBanner: status === "approved",
    body: v.body + note(`Questions? Reply to this email or call ${BRAND.phone}.`),
    foot: collabFoot,
  });
};

// slots: [{ day: "Monday", hours: "5–6 PM, 6–7 PM" }]
export const collabHoursMail = ({ name, slots = [], total = 0 }) =>
  shell({
    preheader: "Your confirmed consultation hours at CYT Noida",
    withBanner: true,
    body:
      eyebrow("Hours confirmed", OK) +
      heading(`${name ? esc(name) + ", your" : "Your"} consultation hours are set`) +
      para(`These are your confirmed weekly hours at <b>CYT Noida, Sector 51</b> — <b>${total} hour${total === 1 ? "" : "s"} a week</b>. Clients will book into these hours.`) +
      kvTable(slots.map((s) => [esc(s.day), esc(s.hours)])) +
      para("<b>You only need to come in when a session is booked</b> — we'll let you know in advance. If you need to change an hour, tell us and we'll rearrange it.") +
      collabTerms(),
    foot: collabFoot,
  });

// ============================================================================
// THERAPIST LISTING SUBSCRIPTION — payment received
// ============================================================================

const subDate = (d) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const subPlanLabel = (plan) => ({ "1_month": "Monthly", "3_month": "3 months", "6_month": "6 months", annual: "12 months", free: "Complimentary listing" }[plan] || plan);

export const therapistSubscriptionMail = ({ name, plan, amount, startedAt, expiresAt, paymentId }) =>
  shell({
    preheader: `Your CYT listing is active until ${subDate(expiresAt)}`,
    withBanner: true,
    body:
      eyebrow("Payment received", OK) +
      heading(`Thank you${name ? ", " + esc(name) : ""} — your listing is active`) +
      para("We've received your payment. Your profile is now listed on Choose Your Therapist for the period below.") +
      kvTable([
        ["Package", esc(subPlanLabel(plan))],
        ["Amount paid", Number(amount) > 0 ? `₹${Number(amount).toLocaleString("en-IN")}` : "Complimentary — no charge"],
        ["Listed from", esc(subDate(startedAt))],
        ["Valid until", esc(subDate(expiresAt))],
        ["Payment ID", esc(paymentId), true],
      ]) +
      para("<b>On every booking through CYT:</b> 70% of the session fee goes to you and 30% to CYT.") +
      button("Open my dashboard", `${BRAND.site}/therapist-dashboard`) +
      note("Your package is for listing and visibility — bookings depend on your profile, availability and client demand. Plans don't auto-renew — renew before the end date to stay listed.") +
      note(`Questions about billing? Write to <a href="mailto:${BRAND.email}" style="color:${BRAND.green};">${BRAND.email}</a>.`),
  });

export const adminSubscriptionMail = ({ name, email, phone, plan, amount, startedAt, expiresAt, paymentId }) =>
  shell({
    preheader: `${name || email} paid for a ${subPlanLabel(plan)} listing`,
    body:
      eyebrow("New listing payment", OK) +
      heading(`${esc(name || email)} subscribed — ${esc(subPlanLabel(plan))}`) +
      kvTable([
        ["Therapist", esc(name || "—")],
        ["Email", esc(email || "—"), true],
        ["Phone", esc(phone || "—")],
        ["Package", esc(subPlanLabel(plan))],
        ["Amount", `₹${Number(amount).toLocaleString("en-IN")}`],
        ["Valid", `${esc(subDate(startedAt))} → ${esc(subDate(expiresAt))}`],
        ["Payment ID", esc(paymentId), true],
      ]) +
      note("See all subscriptions in the admin panel → Subscriptions."),
    foot: `${BRAND.name} &middot; Internal notification`,
  });

// ============================================================================
// FUN REMINDERS — light, food-app-style nudges for approved therapists who haven't picked a
// package (and for expired ones). Kind, never mocking; never promise clients.
// ============================================================================

export const REMINDER_TEMPLATES = [
  // ── approved, never subscribed ──
  { id: "tadka", kind: "unpaid", subject: "Your profile is ready — it just needs the final tadka 🌶️",
    heading: "You're approved — but your profile is still in the kitchen 🍳",
    lines: ["Your profile is verified. Add the final tadka — a package — and serve it to clients.", "Monthly is just ₹999 — about the price of a daily cutting chai ☕"] },
  { id: "darwaza", kind: "unpaid", subject: "Clients are knocking 🚪 Shall we open the door?",
    heading: "The door's shut, and people are waiting outside 🚪",
    lines: ["Your profile is approved, but clients can't see it yet.", "Pick a package — the door opens and your profile shows up in our directory ✨"] },
  { id: "aboutme", kind: "unpaid", subject: "Your 'About me' is great… nobody can see it yet 😅",
    heading: "Such a good profile, and an audience of zero? 😅",
    lines: ["You put real effort into your profile — now let people see it.", "One package and your profile goes live within the hour ⏱️"] },
  { id: "chai", kind: "unpaid", subject: "₹33 = one chai ☕ or a full day of listing? 🤔",
    heading: "Chai vs listing — today's big question ☕",
    lines: ["The monthly package is ₹999 — roughly ₹33 a day.", "The chai can wait till tomorrow. Your profile can go live today 😉"] },
  { id: "tick", kind: "unpaid", subject: "Approved ✅ Verified ✅ Live ❌ — just one tick to go!",
    heading: "Two ticks down, one to go ✅✅",
    lines: ["Approved — done. Verified — done. Live — one package away.", "Get that third tick and be there for clients 🎯"] },
  { id: "spoiler", kind: "unpaid", subject: "Spoiler alert 👀 clients are online. Are you?",
    heading: "Spoiler: people are looking for a therapist right now 👀",
    lines: ["Every day, people search CYT for the right therapist.", "Your profile is approved — pick a package and start showing up in search 🔎"] },
  { id: "missyou", kind: "unpaid", subject: "Your profile misses you 💌",
    heading: "A little note from your profile 💌",
    lines: ["\"I'm all set — I just need to go live\" — your profile 😄", "Choose a package, finish your profile, and you're live 🚀"] },
  { id: "oneclick", kind: "unpaid", subject: "You're one click away from going live 🖱️",
    heading: "One click between you and going live 🖱️",
    lines: ["Tap the button below and pick a package — we'll take care of the rest.", "Bookings, reminders and payments, all in one place 📅"] },
  { id: "weekend", kind: "unpaid", subject: "Weekend plan: put your profile live ✨",
    heading: "Got your weekend plans sorted? ✨",
    lines: ["Netflix is great, but so is going live in 5 minutes 😌", "Monthly ₹999 · 6 months ₹4,999 · 12 months ₹7,300 (just ₹20/day)"] },
  { id: "seventy", kind: "unpaid", subject: "70% of every booking is yours 💚 Ready to start?",
    heading: "70% of every session goes straight to you 💚",
    lines: ["On CYT, 70% of every booking goes to you — we handle bookings, reminders and payments.", "All you need to get started is a package 🌱"] },

  // ── package ended, profile no longer live ──
  { id: "missing", kind: "expired", subject: "We miss you 🥺 Bring your profile back?",
    heading: "Your profile has gone on holiday 🏖️",
    lines: ["Your package has ended, so clients can't see your profile right now.", "Renew and you're back in the directory 🔆"] },
  { id: "plottwist", kind: "expired", subject: "Plot twist 🙈 your profile went into hiding",
    heading: "Plot twist: your profile is hiding 🙈",
    lines: ["When your package ended, your profile left the directory.", "One renewal and you're back in the spotlight 🎬"] },
  { id: "seat", kind: "expired", subject: "Your seat is still empty 🪑 Coming back?",
    heading: "Your spot is still waiting for you 🪑",
    lines: ["Your profile, reviews and details are all safe — only the listing is paused.", "Renew and pick up right where you left off ↩️"] },
  { id: "battery", kind: "expired", subject: "Listing battery at 0% 🔋 Time to recharge?",
    heading: "Battery low 🔋",
    lines: ["Your listing package has run out, so your profile isn't showing right now.", "Recharge (renew) from just ₹999 a month ⚡"] },
  { id: "comeback", kind: "expired", subject: "Time for a comeback 💪 Renew your profile",
    heading: "Every good story has a comeback 💪",
    lines: ["Your profile's comeback is just one renewal away.", "Renew and clients can find you again 🌟"] },
];

export const funReminderMail = ({ template, name, email }) =>
  shell({
    preheader: template.lines[0],
    body:
      eyebrow(template.kind === "expired" ? "Not live — package ended" : "Approved · not live yet", WARN) +
      heading(esc(template.heading)) +
      (name ? para(`Hi ${esc(name.split(/\s+/).find((w) => !/^(dr|prof|mr|mrs|ms)\.?$/i.test(w)) || name)},`) : "") +
      template.lines.map((l) => para(esc(l))).join("") +
      kvTable([["Login email", esc(email || "—"), true], ...PLAN_ROWS]) +
      button(template.kind === "expired" ? "Renew & go live again" : "Choose a package", paymentLink(email)) +
      visibilityNote +
      note(`Questions? Write to <a href="mailto:${BRAND.email}" style="color:${BRAND.green};">${BRAND.email}</a>.`),
  });

/* ── Therapist portal: notices, requests, payouts, report replies ── */
const PORTAL = "https://www.chooseyourtherapist.in";
const prefsFoot = note(`You can turn these emails off in <a href="${PORTAL}/settings?tab=account" style="color:${BRAND.green};">Settings → Account</a>.`);
const nl2br = (s) => esc(s || "").replace(/\n/g, "<br/>");

export const therapistNoticeMail = ({ name, title, body, link, linkLabel, important }) =>
  shell({
    preheader: title,
    body:
      eyebrow(important ? "Important notice" : "Notice from the CYT team", important ? WARN : INFO) +
      heading(esc(title)) +
      (name ? para(`Hi ${esc(name)},`) : "") +
      (body ? para(nl2br(body)) : "") +
      (link ? button(linkLabel || "Open", link) : button("Open your dashboard", `${PORTAL}/therapist-dashboard`)) +
      prefsFoot,
  });

export const therapistActionMail = ({ name, title, body, link, due }) =>
  shell({
    preheader: `Action needed: ${title}`,
    body:
      eyebrow("Action needed", WARN) +
      heading(esc(title)) +
      (name ? para(`Hi ${esc(name)},`) : "") +
      (body ? para(nl2br(body)) : "") +
      (due ? kvTable([["Please complete by", esc(due), true]]) : "") +
      button("Do it now", link || `${PORTAL}/therapist-dashboard`) +
      para("Once it's done, tap <b>Mark as done</b> on your dashboard so the team knows.") +
      prefsFoot,
  });

export const therapistPayoutMail = ({ name, amount, method, reference, period }) =>
  shell({
    preheader: `Payout sent · ${amount}`,
    body:
      eyebrow("Payout sent", OK) +
      heading(`${name ? esc(name) + ", your" : "Your"} payout is on its way`) +
      kvTable([["Amount", esc(amount), true], ...(period ? [["For", esc(period)]] : []), ["Sent to", esc(method)], ...(reference ? [["Reference", esc(reference)]] : [])]) +
      button("See all payouts", `${PORTAL}/therapists/payouts`) +
      note("Bank transfers can take up to 1 working day to show in your account.") +
      prefsFoot,
  });

export const therapistFeedbackReplyMail = ({ name, message, reply }) =>
  shell({
    preheader: "The CYT team replied to your report",
    body:
      eyebrow("Reply from the CYT team", INFO) +
      heading("We've replied to your message") +
      (name ? para(`Hi ${esc(name)},`) : "") +
      `<div style="border-left:3px solid ${BRAND.line};padding:4px 0 4px 12px;margin:0 0 14px;color:${BRAND.faint};font-size:13px;line-height:1.55;">${nl2br(message)}</div>` +
      para(nl2br(reply)) +
      button("Open Help & support", `${PORTAL}/therapists/help`) +
      prefsFoot,
  });

// ============================================================================
// SESSION REMINDER (1 hour before) + THERAPIST FOLLOW-UP
// ============================================================================

export const sessionReminderMail = ({ clientName, therapistName, sessionDateTime, inPerson, meetLink }) =>
  shell({
    preheader: `Your session with ${therapistName || "your therapist"} starts in about an hour`,
    body:
      eyebrow("Starts in 1 hour", OK) +
      heading(`See you soon${clientName ? ", " + esc(clientName) : ""}`) +
      para(`Your session with <b>${esc(therapistName || "your therapist")}</b> starts at <b>${esc(sessionDateTime)}</b>.`) +
      (inPerson
        ? note("This is an in-person session at <b>CYT Noida, Sector 51</b>. Please reach a few minutes early.")
        : meetLink
          ? meetBlock(meetLink, "Join from My Bookings — Join opens 15 minutes before the session.")
          : note("Open My Bookings and tap Join — it opens 15 minutes before the session.")) +
      note("Find a quiet, private spot, keep water nearby, and jot down anything you'd like to talk about.") +
      button(inPerson ? "View booking" : "Open My Bookings", `${BRAND.site.replace("://", "://www.")}/client/my-bookings`),
    foot: `${BRAND.name} LLP &middot; Need to reschedule? Reply to this email or call ${BRAND.phone}.`,
  });

export const therapistFollowupMail = ({ clientName, therapistName, bookHref, message }) =>
  shell({
    preheader: `A note from ${therapistName || "your therapist"}`,
    body:
      eyebrow("From your therapist", INFO) +
      heading(`Hi${clientName ? " " + esc(clientName) : ""},`) +
      para(esc(message).replace(/\n/g, "<br>")) +
      para(`— ${esc(therapistName || "Your therapist")}`) +
      button("Book your next session", bookHref),
    foot: `${BRAND.name} LLP &middot; Sent on behalf of ${esc(therapistName || "your therapist")} through Choose Your Therapist.`,
  });

// ============================================================================
// CAREERS  (/careers job applications)
// ============================================================================

// to the person who applied
export const careerApplicationReceivedMail = ({ name, jobTitle }) =>
  shell({
    preheader: `We received your application for ${jobTitle}`,
    withBanner: true,
    body:
      eyebrow("Application received", OK) +
      heading(`Thank you for applying, ${esc(String(name || "").split(" ")[0] || "there")}`) +
      para(`Your application for <b>${esc(jobTitle)}</b> at ${BRAND.name} has reached our team.`) +
      kvTable([
        ["1", "<b>We read it</b> — our team goes through your resume and answers"],
        ["2", "<b>We get in touch</b> — if your profile fits, we'll call or email you"],
        ["3", "<b>Next steps</b> — an interview or a small task, depending on the role"],
      ].map(([k, v]) => [k, `<span style="font-weight:400;">${v}</span>`])) +
      para("While you wait, get to know us and the work we do.") +
      button("See CYT", `${BRAND.site}/about-us`) +
      note(`Questions? Write to <a href="mailto:${BRAND.email}" style="color:${BRAND.green};">${BRAND.email}</a>. Please don't reply with a new resume — apply again on the careers page if something changes.`),
  });

// to the CYT team inbox (the resume is attached to this email)
export const careerApplicationAdminMail = ({ app, adminLink }) =>
  shell({
    preheader: `${app.name} applied for ${app.jobTitle}`,
    body:
      eyebrow("New job application", INFO) +
      heading(`${esc(app.name)} applied for ${esc(app.jobTitle)}`) +
      kvTable([
        ["Email", `<a href="mailto:${esc(app.email)}" style="color:${BRAND.green};">${esc(app.email)}</a>`],
        ["Phone", `<a href="tel:${esc(app.phone)}" style="color:${BRAND.green};">${esc(app.phone)}</a>`],
        app.city && ["City", esc(app.city)],
        app.experience && ["Experience", esc(app.experience)],
        app.noticePeriod && ["Can join", esc(app.noticePeriod)],
        app.currentRole && ["Current role / college", esc(app.currentRole)],
        app.qualification && ["Qualification", esc(app.qualification)],
        app.rciNumber && ["RCI number", esc(app.rciNumber), true],
        app.link && ["Link", `<a href="${esc(/^https?:\/\//.test(app.link) ? app.link : `https://${app.link}`)}" style="color:${BRAND.green};word-break:break-all;">${esc(app.link)}</a>`],
      ]) +
      (app.message ? `<div style="background:#f6f9f7;border-radius:10px;padding:11px 13px;font-size:12.5px;color:${BRAND.soft};line-height:1.6;margin-bottom:16px;white-space:pre-line;">${esc(app.message)}</div>` : "") +
      note(app.resumeName ? `📎 Resume attached: <b>${esc(app.resumeName)}</b>` : "No resume attached.") +
      button("Open in admin", adminLink),
    foot: `${BRAND.name} &middot; Careers &middot; this reached you because someone applied on chooseyourtherapist.in/careers`,
  });
