import {
  createHmac,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from "node:crypto";
import { Buffer } from "node:buffer";
import bcrypt from "bcrypt";
import prisma from "./prismaClient.js";
import { sendResetCode } from "./mailer.js";

const minute = 60000;

function codeDigest(userId, code) {
  return createHmac("sha256", process.env.RESET_CODE_SECRET)
    .update(userId + ":" + code)
    .digest("hex");
}

async function lockAccount(tx, email) {
  const rows =
    await tx.$queryRaw`SELECT id FROM "User" WHERE email = ${email} FOR UPDATE`;
  return rows[0];
}

export async function issueReset(email) {
  const code = String(randomInt(1000000)).padStart(6, "0");
  const reset = await prisma.$transaction(async function (tx) {
    const user = await lockAccount(tx, email);
    if (!user) return;

    const userId = user.id;
    const existing = await tx.passwordReset.findUnique({ where: { userId } });
    const now = Date.now();
    if (existing && now - existing.createdAt.getTime() < minute) {
      const remaining = existing.createdAt.getTime() + minute - now;
      return {
        retryAfter: Math.ceil(remaining / 1000),
        canVerify: !existing.codeHash.startsWith("token:") && existing.attempts < 5,
      };
    }
    if (existing) await tx.passwordReset.delete({ where: { userId } });

    return tx.passwordReset.create({
      data: {
        userId,
        codeHash: codeDigest(userId, code),
        createdAt: new Date(now),
        expiresAt: new Date(now + 10 * minute),
      },
    });
  });

  if (!reset) return;
  if (reset.retryAfter) return reset;
  try {
    await sendResetCode(email, code);
    return { retryAfter: 60, canVerify: true };
  } catch {
    await prisma.passwordReset.deleteMany({ where: { id: reset.id } });
    console.error(
      "Could not send reset mail. Check the mail settings and restart Express to reconnect."
    );
  }
}

export async function verifyResetCode(email, code) {
  return prisma.$transaction(async function (tx) {
    const user = await lockAccount(tx, email);
    if (!user) return false;
    const userId = user.id;
    const reset = await tx.passwordReset.findUnique({ where: { userId } });
    if (
      !reset ||
      reset.codeHash.startsWith("token:") ||
      reset.attempts >= 5 ||
      reset.expiresAt.getTime() <= Date.now()
    ) {
      return false;
    }

    const expected = Buffer.from(reset.codeHash, "hex");
    const received = Buffer.from(codeDigest(userId, code), "hex");
    if (!timingSafeEqual(expected, received)) {
      await tx.passwordReset.update({
        where: { userId },
        data: { attempts: { increment: 1 } },
      });
      return false;
    }

    const resetToken = randomBytes(32).toString("hex");
    await tx.passwordReset.update({
      where: { userId },
      data: {
        codeHash: "token:" + codeDigest(userId, resetToken),
        expiresAt: new Date(Date.now() + 5 * minute),
      },
    });
    return resetToken;
  });
}

export async function resetPassword(email, resetToken, newPassword) {
  return prisma.$transaction(async function (tx) {
    const user = await lockAccount(tx, email);
    if (!user) return false;
    const userId = user.id;
    const result = await tx.passwordReset.deleteMany({
      where: {
        userId,
        codeHash: "token:" + codeDigest(userId, resetToken),
        expiresAt: { gt: new Date() },
      },
    });
    if (!result.count) return false;
    const passwordHash = await bcrypt.hash(newPassword, 12);
    return tx.user.update({
      where: { id: userId },
      data: { passwordHash, tokenVersion: { increment: 1 } },
      select: { id: true, name: true, email: true, tokenVersion: true },
    });
  });
}
