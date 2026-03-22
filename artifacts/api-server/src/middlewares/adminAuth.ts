import jwt from "jsonwebtoken";
import { type Request, type Response, type NextFunction } from "express";

export interface AdminRequest extends Request {
  adminEmail: string;
}

export function adminAuthMiddleware(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const token = authHeader.slice(7);
  const secret = process.env.ADMIN_JWT_SECRET;

  if (!secret) {
    res.status(500).json({ error: "Admin JWT secret not configured" });
    return;
  }

  let payload: { email: string };
  try {
    payload = jwt.verify(token, secret) as { email: string };
  } catch {
    res.status(401).json({ error: "Invalid or expired token" });
    return;
  }

  const allowedEmails = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  if (!allowedEmails.includes(payload.email.toLowerCase())) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  (req as AdminRequest).adminEmail = payload.email;
  next();
}
