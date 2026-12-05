import expressAsyncHandler from "express-async-handler";
import Joi from "joi";
import mongoose from "mongoose";
import crypto from "crypto";
import Razorpay from "razorpay";
import passwordComplexity from "joi-password-complexity";
import generateToken from "../config/generateToken.js";
import Users from "../models/Users.js";
import Admin from "../models/Admin.js";
import Role from "../models/Role.js";
import Therapists from "../models/Therapists.js";
import Lead from "../models/Lead.js";
import TherapistSubscriptionPayment from "../models/TherapistSubscriptionPayment.js";
import { PLAN_MONTHS, PLAN_AMOUNTS, activateTherapistSubscription, razorpayClient } from "../helper/therapistSubscription.js";
import TherapistSubscriptionOrder from "../models/TherapistSubscriptionOrder.js";
import { emitStaff } from "../services/staffEvents.js";
import { sendMail } from "../helper/mailer.js";
import { sendWhatsappOtp } from "../helper/whatsapp.js";
import { getTimeDifferenceInSeconds } from "../helper/time.js";
import { generate6DigitOTP, generateProfileCode } from "../helper/generate.js";
import { loginOtpEmail, otpVerificationEmail, registrationOtpEmail, therapistVerificationEmail, therapistApprovedMail, welcomeCredentialsMail, passwordResetMail, therapistSubscriptionMail, adminSubscriptionMail } from "../services/mailTemplates.js";

// A code sent in the last 15 minutes is sent again instead of a new one, so re-submitting the form or
// tapping "Resend" never leaves an older email with a code that no longer works.
const OTP_REUSE_MS = 15 * 60 * 1000;
const reusableOtp = (user) => (user?.otp && /^\d{6}$/.test(String(user.otp)) && user.updatedAt && Date.now() - new Date(user.updatedAt).getTime() < OTP_REUSE_MS ? String(user.otp) : null);

export const therapistRegister = expressAsyncHandler(async (req, res, next) => {
  const resumeFile      = req.files?.resume?.[0];
  const qualCertFile    = req.files?.qualification_certificate?.[0];
  const idCardFile      = req.files?.id_card?.[0];

  if (!resumeFile || !qualCertFile || !idCardFile) {
    res.status(400);
    return next(new Error("Please upload your resume, qualification certificate, and ID card."));
  } else {
    const registerSchema = Joi.object({
      name: Joi.string().min(3).max(30).required(),
      type: Joi.string().required(),
      serve: Joi.string().allow("").optional(),
      about: Joi.string().allow("").max(3000).optional(),
      officeAddress: Joi.string().allow("").max(400).optional(),
      officePincode: Joi.string().allow("").pattern(/^\d{6}$/).optional(),
      officeCity: Joi.string().allow("").max(80).optional(),
      officeState: Joi.string().allow("").max(80).optional(),
      officeLat: Joi.number().min(-90).max(90).optional(),
      officeLng: Joi.number().min(-180).max(180).optional(),
      email: Joi.string().email().required(),
      mode: Joi.number().required(),
      idCardType: Joi.string().required(),
      preferredPlan: Joi.string().valid("1_month", "6_month", "annual").optional(),
      planTermsAccepted: Joi.string().valid("true").optional(),
      phone: Joi.number()
        .integer()
        .min(10 ** 9)
        .max(10 ** 10 - 1)
        .required()
        .messages({
          "number.min": "Please enter a valid 10-digit phone number.",
          "number.max": "Please enter a valid 10-digit phone number.",
        }),
    });
    const session = await mongoose.startSession();

    try {
      session.startTransaction();
      const { error } = registerSchema.validate(req.body);

      if (error) {
        res.status(400);
        return next(new Error(error));
      }
      const { phone, name, type, mode, idCardType } = req.body;
      const serve = req.body.serve || "";
      const email = req.body.email.toLowerCase();

      // "About you" from the form becomes the profile bio (plain text — never HTML)
      const about = String(req.body.about || "").replace(/<[^>]*>/g, "").replace(/[ \t]+/g, " ").trim();
      const aboutWords = about ? about.split(/\s+/).length : 0;
      if (about && (aboutWords < 50 || aboutWords > 250)) {
        res.status(400);
        return next(new Error("Please write between 50 and 250 words about yourself."));
      }

      // In-person / both: where they practise (address + PIN + map pin)
      const inPerson = String(mode) === "2" || String(mode) === "3";
      const clean = (v) => String(v || "").replace(/<[^>]*>/g, "").trim();
      // package chosen on the form; only recorded together with the accepted terms
      const plan = req.body.preferredPlan && req.body.planTermsAccepted === "true"
        ? { preferred_plan: req.body.preferredPlan, plan_terms_accepted_at: new Date() } : {};
      const office = {};
      if (req.body.officeAddress !== undefined || req.body.officePincode !== undefined) {
        const addr = clean(req.body.officeAddress);
        const pin = clean(req.body.officePincode);
        if (inPerson && (addr.length < 10 || !/^\d{6}$/.test(pin))) {
          res.status(400);
          return next(new Error("Please add your full practice address with a 6-digit PIN code."));
        }
        const lat = Number(req.body.officeLat), lng = Number(req.body.officeLng);
        Object.assign(office, {
          office_address: addr,
          office_pincode: pin,
          office_city: clean(req.body.officeCity),
          office_state: clean(req.body.officeState),
          ...(req.body.officeLat !== undefined && Number.isFinite(lat) && Number.isFinite(lng) ? { office_location: { lat, lng } } : {}),
        });
      }
      const userExists = await Users.findOne({ email });

      if (userExists && userExists.is_verified === 1) {
        res.status(400);
        return next(new Error("This email is already registered with us"));
      }

      const url = resumeFile.filename;
      const qualificationCertificateUrl = qualCertFile.filename;
      const idCardUrl = idCardFile.filename;
      const otp = (userExists && userExists.is_verified === 0 && reusableOtp(userExists)) || generate6DigitOTP();
      const subject = "Therapist Registration – OTP Verification & Approval Process";
      const text = `Hello Thank you for registering.Best regards,CYT`;

      let user;

      if (userExists && userExists.is_verified === 0) {
        // Unverified user — update OTP and therapist info, resend mail
        await Users.findByIdAndUpdate(userExists._id, {
          otp: otp.toString(),
          otp_count: (userExists.otp_count || 0) + 1,
          role: 1, // an existing client account applying as a therapist becomes a therapist account
          name,
          phone: phone.toString(),
          ...(about ? { bio: about } : {}),
        });

        await Therapists.findOneAndUpdate(
          { user: userExists._id },
          {
            profile_type: type, mode, serve_type: serve, resume: url,
            qualification_certificate: qualificationCertificateUrl,
            id_card: idCardUrl,
            id_card_type: idCardType,
            ...office,
            ...plan,
            verification_status: "pending",
            verification_note: "",
            reupload_docs: [],
            reupload_token_hash: null,
          },
          { upsert: true }
        );

        await session.commitTransaction();
        session.endSession();

        // the OTP email is sent in the background: waiting for the mail server (up to a minute) made the reply
        // miss the proxy's timeout, and phones showed "couldn't reach the server" though the application was saved
        const html = therapistVerificationEmail(email, otp);
        sendMail(email, subject, text, html).catch(() => { /* resend from the OTP screen */ });
      } else {
        const newUser = await Users.create([{
          name,
          email,
          phone: phone.toString(),
          otp: otp.toString(),
          otp_count: 1,
          is_verified: 0,
          role: 1,
          ...(about ? { bio: about } : {}),
        }], { session });

        await Therapists.create([{
          _id: newUser[0]._id,
          user: newUser[0]._id,
          profile_type: type,
          mode,
          serve_type: serve,
          resume: url,
          qualification_certificate: qualificationCertificateUrl,
          id_card: idCardUrl,
          id_card_type: idCardType,
          ...office,
          ...plan,
          profile_code: generateProfileCode()
        }], { session });

        await session.commitTransaction();
        session.endSession();

        // the OTP email is sent in the background: waiting for the mail server (up to a minute) made the reply
        // miss the proxy's timeout, and phones showed "couldn't reach the server" though the application was saved
        const html = therapistVerificationEmail(email, otp);
        sendMail(email, subject, text, html).catch(() => { /* resend from the OTP screen */ });

        user = newUser;
      }

      const savedUser = userExists || (user && user[0]);
      // the lead made when they finished step 1 ("Therapist registration · started", or the older "· stopped after
      // step 1") is no longer a drop-off: mark it converted so the team doesn't chase someone who has applied
      Lead.updateMany(
        { email: String(email).trim().toLowerCase(), source: /^Therapist registration · (started|stopped after step 1)/, status: { $in: ["new", "contacted"] } },
        { $set: { status: "converted", source: "Therapist registration · submitted the application" } },
      ).catch(() => { /* never blocks the registration */ });
      res.status(201).json({
        status: true,
        message:
          "Thank you for submitting your resume. Our admin will review your profile soon. You will receive approval via email.",
        data: {
          name: savedUser?.name,
          email: savedUser?.email,
          phone: savedUser?.phone
        },
      });
    } catch (err) {
      await session.abortTransaction();
      session.endSession();
      return next(new Error(err.message));
    }
  }
});

export const checkTherapistEmail = expressAsyncHandler(async (req, res, next) => {
  const { email } = req.body;
  if (!email) {
    res.status(400);
    return next(new Error("Email is required"));
  }
  const exists = await Users.findOne({ email: email.toLowerCase() });
  if (exists && exists.is_verified === 1) {
    res.status(400);
    return next(new Error("This email is already registered with us"));
  }
  res.status(200).json({ status: true, message: "Email is available" });
});

export const checkTherapistStatus = expressAsyncHandler(async (req, res, next) => {
  const email = (req.body.email || req.query.email || "").toLowerCase().trim();
  if (!email) {
    res.status(400);
    return next(new Error("Email is required"));
  }

  const user = await Users.findOne({ email, role: 1 });
  if (!user) {
    res.status(404);
    return next(new Error("No therapist application found for this email"));
  }

  const therapist = await Therapists.findOne({ user: user._id });

  let stage = "review";       // application submitted, awaiting admin review
  if (user.otp && user.otp.length > 0) stage = "email_pending"; // OTP not yet verified
  else if (user.is_verified === 1) stage = "approved";          // admin approved

  const now = new Date();
  const hasActiveSubscription = !!(therapist?.subscription_expires_at && new Date(therapist.subscription_expires_at) > now);
  const isLive = therapist?.show_to_page === 1;                 // actually visible on the public directory

  res.status(200).json({
    status: true,
    data: {
      name: user.name,
      email: user.email,
      phone: user.phone,
      appliedOn: user.createdAt,
      stage,
      isLive,
      profileType: therapist?.profile_type || null,
      mode: therapist?.mode || null,
      services: therapist?.serve_type || null,
      subscription: hasActiveSubscription ? {
        plan: therapist.subscription_plan,
        amount: therapist.subscription_amount,
        startedAt: therapist.subscription_started_at,
        expiresAt: therapist.subscription_expires_at,
      } : null,
    },
  });
});

// "3_month" is no longer sold; kept so an order already paid on an old page still activates

// POST /therapist-subscription/order — { email, plan }: creates the Razorpay order with the
// plan's own price, under the same account whose secret verifies the payment afterwards.
const SELLABLE_PLANS = ["1_month", "6_month", "annual"];
export const createTherapistSubscriptionOrder = expressAsyncHandler(async (req, res, next) => {
  const email = String(req.body?.email || "").toLowerCase().trim();
  const plan = String(req.body?.plan || "");
  if (!SELLABLE_PLANS.includes(plan)) { res.status(400); return next(new Error("Choose a valid package.")); }
  const user = await Users.findOne({ email, role: 1 }).select("_id is_verified").lean();
  if (!user || user.is_verified !== 1) { res.status(403); return next(new Error("Packages can be bought once your therapist profile is approved.")); }
  try {
    const order = await razorpayClient().orders.create({
      amount: PLAN_AMOUNTS[plan] * 100,
      currency: "INR",
      receipt: `sub_${String(user._id).slice(-10)}_${Date.now().toString(36)}`,
      notes: { purpose: "therapist_listing", plan, email },
    });
    // recorded so the reconcile job / webhook can activate it even if the browser never comes back
    await TherapistSubscriptionOrder.create({
      orderId: order.id, user: user._id, email, plan, amount: PLAN_AMOUNTS[plan],
      termsVersion: String(req.body?.terms_version || "").slice(0, 20),
    });
    res.json({ status: true, data: { orderId: order.id, amount: PLAN_AMOUNTS[plan], keyId: process.env.RAZORPAY_KEY_ID } });
  } catch (err) {
    console.error("subscription order failed:", err?.error?.description || err.message);
    res.status(502); return next(new Error("Couldn't start the payment right now. Please try again in a minute."));
  }
});

// Asks Razorpay what was actually paid — the order amount comes from the browser, so the
// signature alone doesn't prove the right price was paid. Overridable in tests.
export const subscriptionPaymentSource = {
  fetchPayment: (paymentId) => new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET }).payments.fetch(paymentId),
};

export const verifyTherapistSubscriptionPayment = expressAsyncHandler(async (req, res, next) => {
  const {
    email, plan,
    razorpay_order_id, razorpay_payment_id, razorpay_signature,
    terms_accepted, terms_version,
  } = req.body;

  if (!email || !plan || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    res.status(400);
    return next(new Error("Missing required payment verification details"));
  }
  if (!PLAN_MONTHS[plan]) {
    res.status(400);
    return next(new Error("Invalid subscription plan"));
  }
  if (terms_accepted !== true) {
    res.status(400);
    return next(new Error("Please read and accept the subscription terms."));
  }

  const sign = razorpay_order_id + "|" + razorpay_payment_id;
  const expectedSign = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(sign.toString())
    .digest("hex");

  if (razorpay_signature !== expectedSign) {
    res.status(400);
    return next(new Error("Invalid payment signature"));
  }

  // the paid amount must be the plan's price, in rupees, for this very order
  let payment;
  try {
    payment = await subscriptionPaymentSource.fetchPayment(razorpay_payment_id);
  } catch (err) {
    console.error("subscription verify: could not fetch payment", razorpay_payment_id, err?.error?.description || err.message);
    res.status(502);
    return next(new Error("We couldn't confirm your payment with Razorpay just now. Please try again in a minute or contact support — your money is safe."));
  }
  const expectedPaise = PLAN_AMOUNTS[plan] * 100;
  const paidOk = payment
    && payment.order_id === razorpay_order_id
    && ["captured", "authorized"].includes(payment.status)
    && (payment.currency || "INR") === "INR"
    && Number(payment.amount) === expectedPaise;
  if (!paidOk) {
    console.error("subscription verify: amount/order mismatch", JSON.stringify({
      email, plan, expectedPaise, paid: payment?.amount, status: payment?.status, order: payment?.order_id, sentOrder: razorpay_order_id, paymentId: razorpay_payment_id,
    }));
    res.status(400);
    return next(new Error("This payment doesn't match the selected package. Please contact support at hello@chooseyourtherapist.in with your payment ID."));
  }

  const user = await Users.findOne({ email: email.toLowerCase().trim(), role: 1 });
  if (!user || user.is_verified !== 1) {
    res.status(403);
    return next(new Error("This email is not an approved therapist account"));
  }

  const out = await activateTherapistSubscription({
    userId: user._id, plan, orderId: razorpay_order_id, paymentId: razorpay_payment_id, termsVersion: terms_version, source: "browser",
  });

  res.status(200).json({
    status: true,
    message: "Subscription activated successfully",
    data: {
      plan: out?.plan || plan,
      amount: out?.amount ?? PLAN_AMOUNTS[plan],
      startedAt: out?.startedAt,
      expiresAt: out?.expiresAt,
    },
  });
});

export const aproveTherapist = expressAsyncHandler(async (req, res, next) => {
  const userId = req.params.userId;
  if (!userId) {
    res.status(400);
    return next(new Error("Please pass user ID"));
  }
  try {
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      res.status(400);
      return next(new Error("Invalid user ID format"));
    }
    const userExists = await Users.findById(userId);

    if (!userExists) {
      res.status(400);
      return next(new Error("This user is not exists"));
    }

    const subject = "Approved profile";
    const text = `Thank you for registering with Choose Your Therapist.`;

    const html = therapistApprovedMail({ name: userExists.name, email: userExists.email });

    const isMailSent = await sendMail(userExists.email, subject, text, html);

    const is_verified = 1;
    let is_mail_sent = isMailSent ? 1 : 0;

    const updatedUser = await Users.findByIdAndUpdate(
      userId,
      { is_verified, is_mail_sent, role: 1 },
      { new: true }
    );
    await Therapists.updateOne(
      { user: userId },
      { verification_status: "approved", verification_note: "", reupload_docs: [], reupload_token_hash: null, verified_by: req.user?._id || null, verified_at: new Date() }
    );

    res.status(201).json({
      message: "Therapist aproved successfully",
      data: {
        _id: updatedUser._id,
        name: updatedUser.name,
        email: updatedUser.email,
        phone: updatedUser.phone,
      },
      status: true,
    });
  } catch (error) {
    res.status(400);
    return next(new Error(error));
  }
});

export const sendAproveMail = expressAsyncHandler(async (req, res, next) => {
  const userId = req.params.userId;
  if (!userId) {
    res.status(400);
    return next(new Error("Please pass user ID"));
  }
  try {
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      res.status(400);
      return next(new Error("Invalid user ID format"));
    }
    const therapistDoc = await Therapists.findById(userId).populate("user", "name email");

    if (!therapistDoc) {
      res.status(400);
      return next(new Error("This user is not exists"));
    }
    // name and email live on the user, not the therapist document
    const userExists = { name: therapistDoc.user?.name, email: therapistDoc.user?.email };

    const subject = "Welcome to CYT";
    const text = `Hello Thank you for registering.Best regards,CYT`;

    const html = welcomeCredentialsMail({ name: userExists.name, email: userExists.email });
    const isMailSent = await sendMail(userExists.email, subject, text, html);

    let is_mail_sent = isMailSent ? 1 : 0;

    const updatedUser = await Therapists.findByIdAndUpdate(
      userId,
      { is_mail_sent },
      { new: true }
    );

    if (!updatedUser) {
      res.status(400);
      return next(new Error("Failed to update user"));
    }

    res.status(201).json({
      message: "Mail has been sent successfully",
      data: {},
      status: true,
    });
  } catch (error) {
    res.status(400);
    return next(new Error(error));
  }
});

export const register = expressAsyncHandler(async (req, res, next) => {
  const registerSchema = Joi.object({
    name: Joi.string().min(3).max(30).required(),
    email: Joi.string().email().required(),
    phone: Joi.number()
      .integer()
      .min(10 ** 9)
      .max(10 ** 10 - 1)
      .required()
      .messages({
        "number.min": "Mobile number should be 10 digit.",
        "number.max": "Mobile number should be 10 digit",
      }),
  });

  const { error } = registerSchema.validate(req.body);

  if (error) {
    return next(error);
  }

  const { name, phone } = req.body;
  let email = req.body.email;

  try {
    email = email.toLowerCase();
    const subject = "CYT Registration – Verify Your Account with OTP";
    const text = `Hello, thank you for registering. Best regards, CYT`;
    const otp = generate6DigitOTP();

    const user = await Users.findOne({ email });

    if (user && user.role === 1) {
      return res.status(400).json({
        status: false,
        message: 'This Email id is already registered as Therapist.',
      });
    }

    // if user already exists
    if (user) {
      const timeDiffInSeconds = getTimeDifferenceInSeconds(user.updatedAt);

      // check OTP sending limits
      if (user.otp_count >= 5 && timeDiffInSeconds < 3600) {
        return res.status(400).json({
          status: false,
          message: `Can't send OTP! Maximum limit exceeded. Please try again after ${parseInt(
            timeDiffInSeconds / 3600
          )} hour.`,
        });
      }

      if (user.otp_count < 5 && timeDiffInSeconds < 30) {
        return res.status(400).json({
          status: false,
          message: "Unable to send OTP. Please wait a few seconds before retrying.",
        });
      }

      // update OTP & count
      user.otp = otp;
      user.otp_count += 1;
      await user.save();

      const html = registrationOtpEmail(user.name, otp);

      await sendMail(email, subject, text, html);

      return res.status(201).json({
        status: true,
        message: "OTP has been sent to your mail ID",
        data: {},
      });
    }

    // if user does not exist
    const newUser = await Users.create({
      name,
      email,
      phone,
      otp,
      otp_count: 1,
    });

    if (!newUser) {
      return res.status(400).json({
        status: false,
        message: "Failed to create user",
      });
    }
    const html = registrationOtpEmail(newUser.name, otp);

    await sendMail(email, subject, text, html);

    return res.status(201).json({
      status: true,
      message: "OTP has been sent to your mail ID",
      data: {},
    });

  } catch (error) {
    console.error(error);
    return res.status(400).json({
      status: false,
      message: error.message || "Something went wrong",
    });
  }

});

export const resendTherapistOtp = expressAsyncHandler(async (req, res, next) => {
  const email = req.body.email?.toLowerCase();
  if (!email) {
    res.status(400);
    return next(new Error("Email is required"));
  }
  const user = await Users.findOne({ email });
  if (!user) {
    res.status(400);
    return next(new Error("No user found with this email"));
  }
  const reused = reusableOtp(user);
  const otp = reused || generate6DigitOTP().toString();
  await Users.findByIdAndUpdate(user._id, { otp, otp_count: (user.otp_count || 0) + 1 });
  console.log(`[resendOtp] ${reused ? "re-sent the same" : "new"} OTP for ${email}`);
  const subject = "Therapist Registration – Resend OTP";
  const text = `Your new OTP is ${otp}`;
  const html = therapistVerificationEmail(email, otp);
  await sendMail(email, subject, text, html);
  res.status(200).json({ status: true, message: "OTP resent to your email" });
});

export const sendOtpToMail = expressAsyncHandler(async (req, res) => {
  let email = req.body.email.toLowerCase();

  if (email) {
    try {
      const otp = generate6DigitOTP();
      const subject = "Welcome to CYT";
      const text = `Hello Thank you for registering/Booking.Best regards,CYT`;
      const html = otpVerificationEmail(otp);
      const isMailSent = await sendMail(email, subject, text, html);
      if (isMailSent) {
        res.status(201).json({
          message: "Otp has been sent to your mail id",
          data: {},
          status: true,
        });
      } else {
        res.status(400);
        return next(new Error("Please enter valid mail id"));
      }
    } catch (err) {
      res.status(400);
      return next(new Error(err.message));
    }
  } else {
    res.status(400);
    return next(new Error("Please enter email id"));
  }
});

export const sendForgotPasswordOtp = expressAsyncHandler(
  async (req, res, next) => {
    const validateSchema = Joi.object({
      email: Joi.string().email().required(),
    });
    const { error } = validateSchema.validate(req.body);

    if (error) {
      res.status(400);
      return next(new Error(error));
    }

    try {
      let email = req.body.email.toLowerCase();
      const user = await Users.findOne({ email });
      if (user) {
        if (
          user.otp_count >= 5 &&
          getTimeDifferenceInSeconds(user.updatedAt) < 3600
        ) {
          res.status(400);
          throw new Error(
            `Can't send otp! Maximum limit exceeded.Please try after ${parseInt(
              getTimeDifferenceInSeconds(user.updatedAt) / 3600
            )} hour.`
          );
        } else if (
          user.otp_count <= 5 &&
          getTimeDifferenceInSeconds(user.updatedAt) < 30
        ) {
          res.status(400);
          throw new Error("Unable to send OTP");
        } else {
          const otp = generate6DigitOTP();

          user.otp = otp;
          user.otp_count = user.otp_count + 1;
          await user.save();
          const subject = "Password Reset";
          const text = `OTP.`;

          const html = passwordResetMail({ name: user.name, otp });

          const isMailSent = await sendMail(user.email, subject, text, html);
          let is_mail_sent = isMailSent ? 1 : 0;
          if (is_mail_sent) {
            res.status(201).json({
              message: "Otp has been sent to your mail id",
              data: {},
              status: true,
            });
          } else {
            throw new Error("Unable to send OTP");
          }
        }
      } else {
        res.status(200).json({
          message: "This email id is not registered with us",
          status: false,
          data: {},
        });
      }
    } catch (err) {
      return next(new Error(err.message));
    }
  }
);

export const verifyOtp = expressAsyncHandler(async (req, res, next) => {
  const validateSchema = Joi.object({
    email: Joi.string().email().required(),
    otp: Joi.string()
      .length(6)
      .pattern(/^[0-9]+$/)
      .required()
      .messages({
        "string.pattern.base": "Please enter valid otp",
      }),
    portal: Joi.string().valid("site").optional(), // the website's sign-in (see login)
  });
  const { error } = validateSchema.validate(req.body);

  if (error) {
    return next(error);
  }
  let email = req.body.email.toLowerCase();
  let otp = req.body.otp;
  try {
    // The same email can belong to a team (Admin) account AND a client / therapist (Users) account.
    // Verify whichever account's pending code matches; otherwise fall back to the old order (Admin first).
    const site = req.body.portal === "site"; // website login: client / therapist accounts only (see login)
    const [adminAcc, userAcc] = await Promise.all([site ? null : Admin.findOne({ email }), Users.findOne({ email })]);
    const code = otp?.toString();
    let isAdminUser;
    let user;
    if (userAcc?.otp && userAcc.otp.toString() === code) { user = userAcc; isAdminUser = false; }
    else if (adminAcc?.otp && adminAcc.otp.toString() === code) { user = adminAcc; isAdminUser = true; }
    else if (userAcc && userAcc.otp) { user = userAcc; isAdminUser = false; } // a code is pending here — report it as invalid
    else { user = adminAcc || userAcc; isAdminUser = !!adminAcc; }

    if (user && !isAdminUser && !user.otp && user.role === 1 && user.is_verified === 0) {
      // the code was already used (e.g. the button was tapped twice) — say so instead of "Invalid OTP"
      return res.status(400).json({ status: false, code: "OTP_ALREADY_USED", message: "This code has already been used — your email is verified." });
    }
    if (user) {
      console.log(`[verifyOtp] email=${email} | match=${user.otp?.toString() === otp?.toString()}`);
      if (user.otp?.toString() === otp?.toString()) {
        const newTherapist = !isAdminUser && user.role === 1 && user.is_verified === 0;
        user.otp = "";
        user.otp_count = 0;
        await user.save();
        if (newTherapist) {
          // live alert in the admin panel: a new therapist has just finished signing up
          Therapists.findOne({ user: user._id }).select("profile_type").lean().then((t) => {
            emitStaff("therapist-registered", null, {
              id: t?._id || user._id, name: user.name, type: t?.profile_type || "", state: user.state || "", at: Date.now(),
            });
          }).catch(() => {});
        }
        let permissions = null;
        if (isAdminUser && user.roleId) {
          const role = await Role.findById(user.roleId).select("permissions");
          if (role) permissions = role.permissions;
        }

        res.status(201).json({
          message: "Otp verified successfully",
          data: {
            ...user.toObject(),
            role: isAdminUser ? 2 : user.role,
            permissions,
          },
          status: true,
          token: generateToken(user._id, isAdminUser ? 2 : user.role, isAdminUser ? (user.roleId || null) : null),
        });
      } else {
        res.status(400);
        return next(new Error("Invalid OTP — please use the code from the most recent email we sent."));
      }
    } else {
      res.status(400);
      return next(new Error("No user found with this email."));
    }
  } catch (err) {
    res.status(400);
    throw new Error(err.message);
  }
});

export const verifyOtpAndResetPassword = expressAsyncHandler(
  async (req, res, next) => {
    const complexityOptions = {
      min: 6,
      max: 250,
      lowerCase: 1,
      upperCase: 1,
      numeric: 1,
      symbol: 1,
      requirementCount: 2,
    };
    const validateSchema = Joi.object({
      password: passwordComplexity(complexityOptions).required().messages({
        "password.minOfUppercase":
          "{#label} should contain at least {#min} uppercase character",
        "password.minOfSpecialCharacters":
          "{#label} should contain at least {#min} special character",
        "password.minOfLowercase":
          "{#label} should contain at least {#min} lowercase character",
        "password.minOfNumeric":
          "{#label} should contain at least {#min} numeric character",
        "password.noWhiteSpaces": "{#label} should not contain white spaces",
      }),
      email: Joi.string().email().required(),
      otp: Joi.string()
        .length(6)
        .pattern(/^[0-9]+$/)
        .required()
        .messages({
          "string.pattern.base": "Please enter valid otp",
        }),
    });
    const { error } = validateSchema.validate(req.body);

    if (error) {
      return next(error);
    }
    let email = req.body.email.toLowerCase();
    let { password, otp } = req.body;
    // password = crypto.randomBytes(8).toString("hex");
    try {
      const user = await Users.findOne({ email });
      if (user) {
        if (user.otp == otp) {
          user.otp = "";
          user.otp_count = 0;
          user.password = password;
          await user.save();
          res.status(201).json({
            message: "Password changed successfully.You may login now.",
            data: {},
            status: true,
          });
        } else {
          res.status(400);
          return next(new Error("Invalid OTP"));
        }
      } else {
        res.status(201).json({
          message: "No such user found with this email.",
          data: {},
          status: false,
        });
      }
    } catch (err) {
      res.status(400);
      throw new Error(err.message);
    }
  }
);

// "Is this you?" identity confirmation on the admin login screen, shown
// before the captcha/OTP step. Deliberately Admin-only (this panel never
// authenticates regular Users) and returns a masked name — full name
// would let anyone who already has an admin's email address confirm it
// and grab their real name pre-auth, which is useful for phishing.
function maskName(fullName) {
  const parts = String(fullName).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "";
  const first = parts[0];
  if (parts.length === 1) {
    return first.length <= 2 ? first : `${first.slice(0, 2)}${"*".repeat(first.length - 2)}`;
  }
  return `${first} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

export const getAdminNameByEmail = expressAsyncHandler(async (req, res, next) => {
  try {
    const { email } = req.body;

    if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: "A valid email is required", status: false });
    }

    const admin = await Admin.findOne({ email: email.toLowerCase() }).select("name");

    if (!admin) {
      return res.status(200).json({ status: false, data: null });
    }

    return res.status(200).json({
      status: true,
      data: { maskedName: maskName(admin.name) },
    });
  } catch (err) {
    return next(err);
  }
});

export const login = expressAsyncHandler(async (req, res, next) => {
  try {
    let { email } = req.body;

    if (!email) {
      return res.status(400).json({ message: "Email is required!", status: false });
    }

    email = email.toLowerCase();
    // The website ({ portal: "site" }) signs in client / therapist accounts only. Without this a team
    // member whose email also has a client account got the code on the Admin account, received an
    // admin token the website can't use, and was logged straight back out.
    const site = req.body.portal === "site";
    let user = site ? null : await Admin.findOne({ email });

    if (!user) {
      user = await Users.findOne({ email });
    }

    if (!user) {
      return res.status(404).json({ message: "User does not exist", status: false });
    }

    if (user.role === 1 && user.is_verified === 0) {
      return res.status(403).json({ message: "This email id is not activated yet", status: false });
    }

    const timeDiffSec = getTimeDifferenceInSeconds(user.updatedAt);
    const otp = generate6DigitOTP();

    if (user.otp_count >= 5 && timeDiffSec < 3600) {
      const hours = Math.ceil((3600 - timeDiffSec) / 3600);
      return res.status(429).json({
        message: `Can't send OTP! Maximum limit exceeded. Please try after ${hours} hour(s).`,
        status: false,
      });
    }

    if (user.otp_count <= 5 && timeDiffSec < 30) {
      return res.status(429).json({ message: "Unable to send OTP. Try again later.", status: false });
    }

    user.otp = otp;
    user.otp_count = (user.otp_count || 0) + 1;
    await user.save();

    const subject = "Welcome Again";
    const text = `CYT Login – Your OTP for Secure Access`;
    const html = loginOtpEmail(user.name, otp);

    // same code on WhatsApp too (site accounts with a phone on file); admins have no phone, email only
    const [, onWhatsapp] = await Promise.all([
      sendMail(email, subject, text, html),
      sendWhatsappOtp(user.phone, otp, user.name),
    ]);

    return res.status(201).json({
      message: onWhatsapp ? "OTP has been sent to your email and WhatsApp" : "OTP has been sent to your email",
      status: true,
      data: { whatsapp: onWhatsapp },
    });
  } catch (err) {
    return next(err);
  }
});

export const adminRegister = expressAsyncHandler(async (req, res, next) => {
  const { name, email, password, designation } = req.body;
  try {
    const adminExists = await Admin.findOne({ email: email.toLowerCase() });
    if (adminExists) {
      res.status(400);
      return next(new Error("Admin already exists"));
    }
    const admin = await Admin.create({
      name,
      email: email.toLowerCase(),
      password,
      designation,
    });

    if (admin) {
      res.status(201).json({
        status: true,
        message: "Admin created successfully",
        data: {
          _id: admin._id,
          name: admin.name,
          email: admin.email,
        },
      });
    } else {
      res.status(400);
      throw new Error("Failed to create admin");
    }
  } catch (err) {
    return next(err);
  }
});

export const adminLogin = expressAsyncHandler(async (req, res) => {
  const { password } = req.body;
  let email = req.body.email.toLowerCase();
  const admin = await Admin.findOne({ email });

  if (admin) {
    admin.comparePassword(password).then((isMatched) => {
      if (isMatched) {
        res.status(200).json({
          message: "Login successfully",
          status: true,
          data: {
            id: admin._id,
            name: admin.name,
            email: admin.email,
            profile: admin.profile,
            designation: admin.designation,
            role: 2,
            token: generateToken(admin._id, 2),
          },
        });
      } else {
        return res.status(200).json({
          message: "Invalid email or password",
          status: false,
        });
      }
    });
  } else {
    res.status(400);
    throw new Error("Failed to login");
  }
});

