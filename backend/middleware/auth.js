import jwt from "jsonwebtoken";
import prisma from "../lib/prismaClient.js";

export async function requireAuth(req, res, next) {
  const authHeader = (req.get("Authorization") || "").trim();
  const parts = authHeader.split(" ");

  let token = null;
  if (parts.length === 2 && parts[0].toLowerCase() === "bearer" && parts[1]) {
    token = parts[1];
  }
  const error = "Your session has ended. Please sign in again.";
  if (!token) return res.status(401).json({ error });

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    });
  } catch {
    return res.status(401).json({ error });
  }
  if (typeof payload.sub !== "string" || !Number.isInteger(payload.version))
    return res.status(401).json({ error });

  req.user = await prisma.user.findUnique({
    where: { id: payload.sub, tokenVersion: payload.version },
    select: { id: true, name: true, email: true },
  });
  if (!req.user) return res.status(401).json({ error });
  next();
}
