import { Buffer } from "node:buffer";
import { requireAuth } from "../middleware/auth.js";
import jwt from "jsonwebtoken";
import { rateLimit } from "express-rate-limit";
import { issueReset, resetPassword, verifyResetCode } from "../lib/recovery.js";
import { mailConfigured } from "../lib/mailer.js";
import express from "express";
import bcrypt from "bcrypt";
import { z } from "zod";
import prisma from "../lib/prismaClient.js";
import { starterRecipes } from "../data/starterRecipes.js";
import { validate } from "../middleware/validation.js";

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error(
    "Set JWT_SECRET to a random value of at least 32 characters."
  );
}

const router = express.Router();
const email = z.string().trim().toLowerCase().pipe(z.email());
const password = z
  .string()
  .min(8)
  .refine(function (value) {
    return Buffer.byteLength(value) <= 72;
  }, "Use at most 72 bytes for your password.");
const registerSchema = z.strictObject({
  name: z.string().trim().min(1).max(100),
  email,
  password,
});

router.post("/register", validate(registerSchema), async function (req, res) {
  const { name, email, password } = req.body;
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      startersAdded: true,
      recipes: { createMany: { data: starterRecipes } },
    },
    select: { id: true, name: true, email: true, tokenVersion: true },
  });
  res.status(201).json({ data: createSession(user) });
});

const loginSchema = z.strictObject({
  email,
  password: z
    .string()
    .min(1)
    .refine(function (value) {
      return Buffer.byteLength(value) <= 72;
    }),
});

router.post("/login", validate(loginSchema), async function (req, res) {
  const { email, password } = req.body;
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ error: "Email or password is incorrect." });
  }
  if (!user.startersAdded) await addStartersOnce(user.id);
  res.json({ data: createSession(user) });
});

async function addStartersOnce(userId) {
  await prisma.$transaction(async function (tx) {
    const updated = await tx.user.updateMany({
      where: { id: userId, startersAdded: false },
      data: { startersAdded: true },
    });
    if (!updated.count) return;
    const recipes = starterRecipes.map(function (recipe) {
      return { ...recipe, userId };
    });
    await tx.recipe.createMany({ data: recipes });
  });
}

function createSession(user) {
  const { id, name, email } = user;
  const token = jwt.sign(
    { sub: id, version: user.tokenVersion },
    process.env.JWT_SECRET,
    {
      algorithm: "HS256",
      expiresIn: "8h",
    }
  );
  return { account: { id, name, email }, token };
}

router.get("/me", requireAuth, function (req, res) {
  res.json({ data: req.user });
});

const deleteSchema = z.strictObject({ currentPassword: password });

router.delete(
  "/me",
  requireAuth,
  validate(deleteSchema),
  async function (req, res) {
    const id = req.user.id;
    const user = await prisma.user.findUniqueOrThrow({ where: { id } });
    if (!(await bcrypt.compare(req.body.currentPassword, user.passwordHash))) {
      return res.status(400).json({ error: "Current password is incorrect." });
    }
    await prisma.user.delete({
      where: { id, passwordHash: user.passwordHash },
    });
    res.json({ data: { deleted: true } });
  }
);

const forgotSchema = z.strictObject({ email });
const verifySchema = z.strictObject({
  email,
  code: z.string().regex(/^[0-9]{6}$/, "Enter the six-digit code."),
});
const resetSchema = z.strictObject({
  email,
  resetToken: z.string().regex(/^[a-f0-9]{64}$/),
  newPassword: password,
});

function recoveryLimit(limit) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many attempts. Please try again in 15 minutes." },
  });
}

function checkSecret(req, res, next) {
  const secret = process.env.RESET_CODE_SECRET;
  if (!secret || secret.length < 32 || secret === process.env.JWT_SECRET) {
    return res
      .status(503)
      .json({ error: "Password recovery is not configured." });
  }
  next();
}

router.post(
  "/forgot-password",
  recoveryLimit(10),
  validate(forgotSchema),
  checkSecret,
  function (req, res) {
    if (!mailConfigured()) {
      return res
        .status(503)
        .json({ error: "Password recovery email is not configured." });
    }
    res.status(202).json({
      data: { message: "If the account exists, a code will be sent." },
    });
    issueReset(req.body.email).catch(function () {
      console.error("Could not prepare a password reset.");
    });
  }
);

router.post(
  "/password/code",
  requireAuth,
  recoveryLimit(10),
  validate(z.strictObject({})),
  checkSecret,
  async function (req, res) {
    if (!mailConfigured()) {
      return res.status(503).json({ error: "Password recovery email is not configured." });
    }
    const result = await issueReset(req.user.email);
    if (!result) {
      return res.status(503).json({ error: "Could not send the code. Please try again." });
    }
    if (!result.canVerify) {
      return res.status(429).json({
        error: "Please wait " + result.retryAfter + " seconds before requesting a new code.",
      });
    }
    res.json({ data: { retryAfter: result.retryAfter } });
  }
);

async function verifyCode(req, res) {
  const address = (req.user && req.user.email) || req.body.email;
  const resetToken = await verifyResetCode(address, req.body.code);
  if (!resetToken) {
    return res.status(400).json({
      error: "Invalid or expired code. Check the code or request a new one.",
    });
  }
  res.set("Cache-Control", "no-store").json({ data: { resetToken } });
}

router.post(
  "/verify-reset-code",
  recoveryLimit(30),
  validate(verifySchema),
  checkSecret,
  verifyCode
);

router.post(
  "/password/verify",
  requireAuth,
  recoveryLimit(30),
  validate(verifySchema.omit({ email: true })),
  checkSecret,
  verifyCode
);

async function savePassword(req, res) {
  const address = (req.user && req.user.email) || req.body.email;
  const { resetToken, newPassword } = req.body;
  const user = await resetPassword(address, resetToken, newPassword);
  if (!user) {
    return res.status(410).json({
      error: "Verification expired. Request a new code to continue.",
    });
  }
  if (req.user) {
    return res.set("Cache-Control", "no-store").json({ data: createSession(user) });
  }
  res.json({ data: { updated: true } });
}

router.post(
  "/reset-password",
  recoveryLimit(30),
  validate(resetSchema),
  checkSecret,
  savePassword
);

router.patch(
  "/password",
  requireAuth,
  recoveryLimit(30),
  validate(resetSchema.omit({ email: true })),
  checkSecret,
  savePassword
);

export default router;
