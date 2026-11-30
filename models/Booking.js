import mongoose from "mongoose";
const { Schema } = mongoose;

const bookingSchema = new Schema({
  client: {
    type: Schema.Types.ObjectId,
    ref: "User",
    // a CYT Noida booking made without any email has no client account (the therapist still sees it)
    required: function () { return this.source !== "noida"; },
  },
  therapist: {
    type: Schema.Types.ObjectId,
    ref: "Therapists",
    required: true,
  },
  transaction: {
    type: Schema.Types.ObjectId,
    ref: "Transaction"
  },
  service: {
    type: String,
    required: true,
  },
  notes: {
    type: String,
    default: "",
  },
  file: {
    type: String,
    default: "",
  },
  format: {
    type: String,
    required: true,
  },
  session_type: {
    type: String,
    default: "",
  },
  whom: {
    type: String,
    default:"Whom"
  },
  cname: {
    type: String,
    default: "",
  },
  amount: {
    type: Schema.Types.Decimal128,
    required: true,
  },
  relation_with_client: {
    type: String,
    default: "",
  },
  guest_email_verified: {
    type: Boolean,
    default: false,
  },
  otp: {
    type: Number,
    required: true
  },
  age: {
    type: Number,
    default: null,
  },
  booking_date: {
    type: Date,
    required: true,
    default: Date.now,
  },

  session_started_at: {
    type: Date,
    default: null,
  },

  session_completed_at: {
    type: Date,
    default: null,
  },
  status: {
    type: String,
    default: "New",
  },
  payment_status: {
    type: String,
    enum: ["Pending Payment", "Paid", "Payment Failed"],
    default: "Pending Payment",
  },
  // Google Meet on the therapist's own calendar (helper/googleMeet.js)
  // clinical assessments booked with the session (fixed CYT fee each; therapist gets 30%)
  assessments: { type: [{ tool: String, fee: Number, _id: false }], default: [] },
  assessment_fee: { type: Number, default: 0 },
  assessment_therapist_share: { type: Number, default: 0 },
  otp_sent_at: { type: Date, default: null }, // in-person: when the start code was last emailed to the client
  meet_link: { type: String, default: "" },
  calendar_event_id: { type: String, default: "" },
  // who clicked Join (through CYT) and when — both joined = session started
  therapist_joined_at: { type: Date, default: null },
  client_joined_at: { type: Date, default: null },
  auto_completed: { type: Boolean, default: false }, // closed by the system because End wasn't tapped
  reminder_1h_sent_at: { type: Date, default: null }, // "your session starts in an hour" email to the client (sent once)
  pending_mail_sent_at: { type: Date, default: null }, // "complete your payment" reminder (sent once, if still unpaid)
  pending_mail2_sent_at: { type: Date, default: null }, // the second, last reminder ~a day later (if still unpaid and the slot is free)
  slot_released_at: { type: Date, default: null }, // client closed Razorpay without paying → the slot is free again
  // session packs (helper/sessionBundle.js): bought with this booking (size, the fee it was priced on, the
  // pack total charged), or this booking used one of the pack's sessions (bundle). amount = one session's share.
  pack_size: { type: Number, default: 0 },
  pack_fee: { type: Number, default: 0 },
  pack_total: { type: Number, default: 0 },
  pack_pct: { type: Number, default: 0 },  // the % off when booked (Admin → Pack Pricing may change later)
  pack_days: { type: Number, default: 0 }, // validity when booked
  bundle: { type: Schema.Types.ObjectId, ref: "SessionBundle", default: null },
  // the therapist's % of this session (helper/achievements.js splitLevelFor), set once when it is completed;
  // null = completed before levels existed → 70
  therapist_pct: { type: Number, default: null },
  // "book your next session" nudge after a completed session (services/rebookNudge.js): "sent" | "skip", and when
  rebook_nudge: { type: String, default: "" },
  rebook_nudge_at: { type: Date, default: null },
  // referrals (helper/referral.js): a friend's code used on this booking, and the client's own credit spent on it
  referral_code: { type: String, default: "" },
  referral_discount: { type: Number, default: 0 },
  credit_used: { type: Number, default: 0 },
  credit_settled: { type: Boolean, default: false },
  // a free-session coupon used on this booking (helper/probono.js); its amount is in referral_discount, funded by CYT
  probono_session: { type: Schema.Types.ObjectId, ref: "ProbonoSession", default: null },
  // the therapist's own coupon used on this booking (helper/coupon.js counts paid bookings as its uses)
  coupon_id: { type: Schema.Types.ObjectId, ref: "Coupon", default: null },
  coupon_code: { type: String, default: "" },
  // a CYT Noida centre appointment shown here too (helper/noidaBookingSync.js) — ₹0, the client paid CYT
  source: { type: String, default: "" }, // "noida" | "partner"
  // booked + paid on a partner website/app (POST /api/partner/bookings): which partner, their own payment/order
  // id (one booking per id — a retry returns the same booking) and what the client paid the partner.
  // amount stays the therapist's own fee, so payouts are counted the same as a site booking.
  partner: { type: String, default: undefined },
  partner_ref: { type: String, default: undefined },
  partner_amount: { type: Number, default: undefined },
  noida_appointment: { type: Schema.Types.ObjectId, ref: "NoidaAppointment", default: undefined },
  noida_client_code: { type: String, default: "" },
  noida_phone: { type: String, default: "" }, // the client's phone, for a Noida booking without a client account
  // an earlier Noida session (before the payouts system, 21 Oct 2026): shown as a record only — no earning, no payout
  noida_legacy: { type: Boolean, default: false },
  // what the client actually paid CYT for it — shown on the dashboards + invoice, never counted as therapist earning
  noida_amount: { type: Number, default: undefined },
  noida_fee: { type: Number, default: 0 },       // platform fee inside noida_amount
  noida_discount: { type: Number, default: 0 },
  noida_paid_via: { type: String, default: "" },
  // what this one session is worth for the therapist's 70% (no platform fee): the session fee, or one session's
  // share of a package — a package session is ₹0 at booking, and a package's first booking carries the whole package
  noida_session_value: { type: Number, default: undefined },
  // the therapist payout that covered this session (Admin → Payouts); null = not paid out yet
  payout_id: { type: Schema.Types.ObjectId, ref: "TherapistPayout", default: null }, // "Online (Razorpay)" / "UPI QR" / "Cash" / "Package session"
  // admin moved this session to another therapist (Client 360 → Replace therapist): newest last.
  // Shown in Client 360's history and on the new therapist's dashboard ("how this client came to you").
  reassignments: {
    type: [{
      from: { type: Schema.Types.ObjectId, ref: "Therapists" },
      fromName: { type: String, default: "" },
      to: { type: Schema.Types.ObjectId, ref: "Therapists" },
      toName: { type: String, default: "" },
      reason: { type: String, default: "" },
      by: { type: String, default: "" }, // admin's name
      at: { type: Date, default: Date.now },
      _id: false,
    }],
    default: [],
  },
});

// the therapist / client portals list bookings newest-first by these fields
bookingSchema.index({ therapist: 1, _id: -1 });
bookingSchema.index({ client: 1, _id: -1 });
bookingSchema.index({ coupon_id: 1 });
bookingSchema.index({ noida_appointment: 1 }, { unique: true, sparse: true });
bookingSchema.index({ partner: 1, partner_ref: 1 }, { unique: true, partialFilterExpression: { partner_ref: { $type: "string" } } });

export default mongoose.model("Booking", bookingSchema);
