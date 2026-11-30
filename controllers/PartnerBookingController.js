// Bookings made on a partner website/app that has ALREADY taken the client's payment.
// Each call needs  x-partner-key: <key>  (middlewares/partnerKey.js — server-to-server only).
//
//   POST /api/partner/bookings               save a paid booking (body below)
//   GET  /api/partner/bookings/:paymentRef   a booking this partner made (status, Meet link once ready)
//
// The booking is checked like a site booking: the therapist must be live on CYT, the service + mode must be
// one the therapist charges for, the amount paid must cover the therapist's fee, and the start must be a free
// slot (the same list GET /api/public/therapist-slots gives). It is then saved as Paid and confirmed the same
// way as a paid site booking (client + therapist emails, notifications, Google Meet link for online sessions).
// payment_ref is the partner's own payment/order id: one booking per id, so a retry never books twice.
import expressAsyncHandler from "express-async-handler";
import Joi from "joi";
import mongoose from "mongoose";
import Booking from "../models/Booking.js";
import Therapists from "../models/Therapists.js";
import Users from "../models/Users.js";
import Transaction from "../models/Transaction.js";
import { PAYMENT_STATUS } from "../helper/status.js";
import { generate6DigitOTP } from "../helper/generate.js";
import { feeFor } from "../helper/sessionBundle.js";
import { busyStarts, busyNear } from "../helper/therapistBusy.js";
import { freeSlotDays, dayOffsetOf, SLOT_DAYS_AHEAD } from "../helper/therapistSlots.js";
import { loadForConfirm, confirmPaidBooking } from "./BookingController.js";

const SITE = "https://www.chooseyourtherapist.in";

const schema = Joi.object({
  therapist_id: Joi.string().hex().length(24).required(),
  service: Joi.string().trim().max(120).required(),                 // e.g. "Individual Counselling" (the therapist's fee list)
  mode: Joi.string().trim().lowercase().valid("video", "audio", "in-person").required(),
  start: Joi.date().iso().required(),                                // a slot's "start" from the slots API
  client: Joi.object({
    name: Joi.string().trim().min(2).max(80).required(),
    email: Joi.string().trim().lowercase().email().max(120).required(),
    phone: Joi.string().trim().pattern(/^[0-9]{10}$/).allow("", null),
    age: Joi.number().integer().min(1).max(120).allow(null),
  }).required(),
  booking_for: Joi.string().valid("self", "other").default("self"),
  other_person: Joi.when("booking_for", {
    is: "other",
    then: Joi.object({
      name: Joi.string().trim().min(2).max(80).required(),
      relation: Joi.string().trim().min(2).max(40).required(),
      age: Joi.number().integer().min(1).max(120).allow(null),
    }).required(),
    otherwise: Joi.any().strip(),
  }),
  notes: Joi.string().trim().max(1000).allow("", null),
  amount_paid: Joi.number().min(0).required(),                       // what the client paid the partner, INR
  payment_ref: Joi.string().trim().min(3).max(100).pattern(/^[A-Za-z0-9._:\/-]+$/).required(),
}).options({ stripUnknown: true });

const istLabel = (d) => new Date(d).toLocaleString("en-IN", {
  timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true,
});

// what the partner sees of a booking (never the client's start code or CYT-internal fields)
const summary = (b, therapistName) => ({
  booking_id: String(b._id),
  status: b.status,
  payment_status: b.payment_status,
  therapist: { id: String(b.therapist?._id || b.therapist), name: therapistName || b.therapist?.user?.name || "" },
  service: b.service,
  mode: b.session_type || b.format,
  start: new Date(b.booking_date).toISOString(),
  start_label: `${istLabel(b.booking_date)} IST`,
  client: { name: b.client?.name || "", email: b.client?.email || "" },
  for_other: b.whom === "For Other" ? { name: b.cname, relation: b.relation_with_client } : null,
  fee: Number(b.amount?.toString?.() ?? b.amount),
  amount_paid: b.partner_amount ?? null,
  payment_ref: b.partner_ref,
  meet_link: b.meet_link || null, // online sessions: filled a few seconds after booking (GET this booking again)
  client_dashboard: `${SITE}/client/my-bookings`,
  created_at: new mongoose.Types.ObjectId(String(b._id)).getTimestamp(), // Booking has no createdAt
});

const loadSummary = async (filter) => {
  const b = await Booking.findOne(filter)
    .populate("client", "name email")
    .populate({ path: "therapist", select: "user", populate: { path: "user", select: "name" } })
    .lean();
  return b ? summary(b) : null;
};

export const createPartnerBooking = expressAsyncHandler(async (req, res) => {
  const { error, value: v } = schema.validate(req.body || {}, { abortEarly: false });
  if (error) return res.status(400).json({ status: false, message: "Invalid booking details.", errors: error.details.map((d) => d.message) });
  const partner = req.partner;

  // a retry of a booking already saved → the same booking, nothing new
  const again = await loadSummary({ partner, partner_ref: v.payment_ref });
  if (again) return res.status(200).json({ status: true, duplicate: true, message: "This payment_ref is already booked.", data: again });

  const therapist = await Therapists.findOne({ _id: v.therapist_id, show_to_page: 1 }).select("_id user fees availabilities").populate("user", "name").lean();
  if (!therapist) return res.status(404).json({ status: false, message: "Therapist not found or not taking bookings on CYT." });

  // price: the therapist's own fee for this service + mode — the partner must have charged at least that
  const fee = await feeFor(therapist._id, v.service, v.mode);
  if (!fee) {
    const offered = (therapist.fees || [])
      .map((s) => ({ service: s?.name, modes: (s?.formats || []).filter((f) => Number(f?.fee) > 0).map((f) => ({ mode: f.type, fee: Number(f.fee) })) }))
      .filter((s) => s.service && s.modes.length);
    return res.status(400).json({ status: false, message: "This therapist doesn't offer that service and mode.", offered });
  }
  if (v.amount_paid + 1 < fee) {
    return res.status(400).json({ status: false, message: `amount_paid is less than the therapist's fee (₹${fee}) for this session.`, fee });
  }

  // the start must be one of the therapist's free slots right now
  const start = new Date(v.start);
  const off = dayOffsetOf(new Date(start.getTime() + 330 * 60000).toISOString().slice(0, 10));
  if (!(off >= 0 && off < SLOT_DAYS_AHEAD)) {
    return res.status(409).json({ status: false, message: "start must be a free slot from now up to 13 days ahead (India time)." });
  }
  const [day] = freeSlotDays(therapist.availabilities, await busyStarts(therapist._id), [off]);
  if (!day.slots.some((s) => s.start === start.toISOString())) {
    return res.status(409).json({ status: false, message: "That slot is not free. Pick one of the free slots below.", date: day.date, free_slots: day.slots });
  }

  // the client's CYT account (made if new) — they see the session on their CYT dashboard and get the emails
  let user = await Users.findOne({ email: v.client.email });
  if (user && (user.is_verified === 1 || user.role === 1)) {
    return res.status(409).json({ status: false, message: "This email belongs to a therapist account on CYT. Please use the client's own email." });
  }
  if (!user) {
    user = await Users.create({ name: v.client.name, email: v.client.email, phone: v.client.phone || "", age: v.client.age ?? undefined, otp: generate6DigitOTP(), otp_count: 1 });
  } else {
    const fill = {};
    if (!user.name) fill.name = v.client.name;
    if (v.client.phone && !user.phone) fill.phone = v.client.phone;
    if (v.client.age && !user.age && v.booking_for === "self") fill.age = v.client.age;
    if (Object.keys(fill).length) await Users.updateOne({ _id: user._id }, { $set: fill });
  }

  const other = v.booking_for === "other" ? v.other_person : null;
  let booking;
  try {
    booking = await Booking.create({
      therapist: therapist._id,
      client: user._id,
      service: v.service,
      format: v.mode,
      session_type: v.mode,
      booking_date: start,
      whom: other ? "For Other" : "Self",
      cname: other?.name || "",
      relation_with_client: other?.relation || "",
      age: other ? other.age ?? null : v.client.age ?? null,
      notes: v.notes || "",
      amount: fee,
      otp: generate6DigitOTP(),
      payment_status: "Pending Payment", // Paid once the transaction record below is saved
      source: "partner",
      partner,
      partner_ref: v.payment_ref,
      partner_amount: v.amount_paid,
    });
  } catch (e) {
    if (e?.code === 11000) { // the same payment_ref sent twice at once — the other call saved it
      const dup = await loadSummary({ partner, partner_ref: v.payment_ref });
      if (dup) return res.status(200).json({ status: true, duplicate: true, message: "This payment_ref is already booked.", data: dup });
    }
    throw e;
  }

  // someone booked a clashing slot while this was being saved → undo, the slot is gone
  if (await busyNear(therapist._id, start, { excludeBookingId: booking._id })) {
    await Booking.deleteOne({ _id: booking._id });
    return res.status(409).json({ status: false, message: "That slot was just taken. Please pick another free slot." });
  }

  const tx = await Transaction.create({
    booking: booking._id, bookingModel: "Booking", user: user._id, amount: fee,
    payment_method: `Partner: ${partner}`, status: PAYMENT_STATUS.SUCCESS, is_payment_success: true,
    transaction_id: `PARTNER-${partner}-${v.payment_ref}`,
  });
  await Booking.updateOne({ _id: booking._id }, { $set: { transaction: tx._id, payment_status: "Paid" } });

  // emails + Meet link take a few seconds — answer first, confirm in the background (as for pack bookings)
  loadForConfirm(booking._id).then((full) => confirmPaidBooking(full, tx.transaction_id))
    .catch((e) => console.error(`[partner:${partner}] confirm failed:`, e.message));

  console.log(`[partner:${partner}] booked ${booking._id} ref=${v.payment_ref} therapist=${therapist._id} at=${start.toISOString()} paid=${v.amount_paid} fee=${fee}`);
  return res.status(201).json({
    status: true,
    message: "Booking saved and confirmed. The client and therapist get the confirmation emails.",
    data: await loadSummary({ _id: booking._id }),
  });
});

export const getPartnerBooking = expressAsyncHandler(async (req, res) => {
  const ref = String(req.params.paymentRef || "").trim().slice(0, 100);
  const b = ref ? await loadSummary({ partner: req.partner, partner_ref: ref }) : null; // only this partner's own bookings
  if (!b) return res.status(404).json({ status: false, message: "No booking with this payment_ref." });
  return res.json({ status: true, data: b });
});
