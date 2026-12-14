import type { DecodedIdToken, UserRecord } from "firebase-admin/auth";
import type { Request, RequestHandler } from "express";
import { getFirebaseServices } from "./firebase.js";
import { reportApiFailure } from "./observability.js";

declare global {
  namespace Express {
    interface Request {
      cmsUser?: DecodedIdToken;
    }
  }
}

export type CmsRole = "admin" | "editor";

export function roleOf(user: UserRecord): CmsRole | null {
  if (user.disabled) return null;
  const claims = user.customClaims ?? {};
  const adminEmails = new Set((process.env.CMS_ADMIN_EMAILS ?? "").split(",").map((email) => email.trim().toLowerCase()).filter(Boolean));
  if (claims.cmsRole === "admin" || claims.cmsAdmin === true || claims.admin === true || (user.emailVerified && user.email && adminEmails.has(user.email.toLowerCase()))) return "admin";
  if (claims.cmsRole === "editor" || claims.cmsEditor === true || claims.editor === true) return "editor";
  return null;
}

export function requireCmsRole(...allowedRoles: CmsRole[]): RequestHandler {
  return async (request: Request, response, next) => {
    const header = request.header("authorization");
    const token = header?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) {
      response.status(401).json({ error: "AUTH_REQUIRED", message: "A valid sign-in is required." });
      return;
    }

    try {
      const { auth } = getFirebaseServices();
      const decodedToken = await auth.verifyIdToken(token);
      const user = await auth.getUser(decodedToken.uid);
      const role = roleOf(user);
      if (!role || !allowedRoles.includes(role)) {
        response.status(403).json({ error: "FORBIDDEN", message: "You do not have access to this operation." });
        return;
      }

      request.cmsUser = decodedToken;
      next();
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("Firebase is not configured")) {
        await reportApiFailure("Firebase is not configured for CMS authentication", 503, response);
        response.status(503).json({ error: "FIREBASE_NOT_CONFIGURED", message: "The API is not connected to Firebase yet." });
        return;
      }
      response.status(401).json({ error: "INVALID_TOKEN", message: "The sign-in token is invalid or expired." });
    }
  };
}
