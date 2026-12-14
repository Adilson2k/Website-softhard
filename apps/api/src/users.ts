import { Router } from "express";
import type { UserRecord } from "firebase-admin/auth";
import { requireCmsRole } from "./auth.js";
import { getFirebaseServices } from "./firebase.js";
import { reportApiFailure } from "./observability.js";

export const adminUsersRouter = Router();
adminUsersRouter.use(requireCmsRole("admin"));

function serializeUser(user: UserRecord) {
  const email = user.email ?? null;
  const adminEmails = new Set((process.env.CMS_ADMIN_EMAILS ?? "").split(",").map((value) => value.trim().toLowerCase()).filter(Boolean));
  const claims = user.customClaims ?? {};
  const role = claims.cmsRole === "admin" || claims.cmsAdmin === true || claims.admin === true || (user.emailVerified && email && adminEmails.has(email.toLowerCase()))
    ? "admin"
    : claims.cmsRole === "editor" || claims.cmsEditor === true || claims.editor === true ? "editor" : null;
  return {
    uid: user.uid,
    email,
    displayName: user.displayName ?? "",
    photoURL: user.photoURL ?? null,
    disabled: user.disabled,
    role,
    createdAt: user.metadata.creationTime,
  };
}

adminUsersRouter.get("/", async (_request, response) => {
  try {
    const { auth } = getFirebaseServices();
    const result = await auth.listUsers(1000);
    response.json({ items: result.users.map(serializeUser).sort((a, b) => (a.email ?? "").localeCompare(b.email ?? "")) });
  } catch (error) {
    const status = (error as { status?: number }).status ?? 500;
    if (status >= 500) {
      console.error("Admin users list failed", error instanceof Error ? error.name : "unknown error");
      await reportApiFailure("Admin users list failed", status, response);
    }
    response.status(status).json({ error: status === 400 ? "INVALID_REQUEST" : "INTERNAL_ERROR", message: status === 400 && error instanceof Error ? error.message : "The user list could not be loaded." });
  }
});

adminUsersRouter.post("/", async (request, response) => {
  const body = request.body as Record<string, unknown>;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    response.status(400).json({ error: "INVALID_REQUEST", message: "A JSON object is required." });
    return;
  }

  const displayName = typeof body.displayName === "string" ? body.displayName.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const role = body.role;

  if (displayName.length < 2 || displayName.length > 100) {
    response.status(400).json({ error: "INVALID_REQUEST", message: "Enter a name between 2 and 100 characters." });
    return;
  }
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    response.status(400).json({ error: "INVALID_REQUEST", message: "Enter a valid email address." });
    return;
  }
  if (password.length < 8 || password.length > 128) {
    response.status(400).json({ error: "INVALID_REQUEST", message: "The initial password must contain between 8 and 128 characters." });
    return;
  }
  if (role !== "admin" && role !== "editor") {
    response.status(400).json({ error: "INVALID_REQUEST", message: "Role must be admin or editor." });
    return;
  }

  const { auth } = getFirebaseServices();
  let createdUid: string | undefined;
  try {
    const created = await auth.createUser({ email, displayName, password, emailVerified: false, disabled: false });
    createdUid = created.uid;
    await auth.setCustomUserClaims(created.uid, { cmsRole: role });
    const user = await auth.getUser(created.uid);
    response.status(201).json({ user: serializeUser(user) });
  } catch (error) {
    if (createdUid) {
      await auth.deleteUser(createdUid).catch(() => undefined);
    }
    const code = (error as { code?: string }).code;
    const status = code === "auth/email-already-exists" ? 409 : code?.startsWith("auth/invalid-") || code === "auth/weak-password" ? 400 : 500;
    if (status >= 500) {
      console.error("Admin user creation failed", error instanceof Error ? error.name : "unknown error");
      await reportApiFailure("Admin user creation failed", status, response);
    }
    response.status(status).json({
      error: status === 409 ? "EMAIL_ALREADY_EXISTS" : status === 400 ? "INVALID_USER" : "INTERNAL_ERROR",
      message: status === 409 ? "An account with this email already exists." : status === 400 ? "The Firebase account details are invalid." : "The account could not be created.",
    });
  }
});

adminUsersRouter.patch("/:uid", async (request, response) => {
  const body = request.body as Record<string, unknown>;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    response.status(400).json({ error: "INVALID_REQUEST", message: "A JSON object is required." });
    return;
  }

  const displayName = typeof body.displayName === "string" ? body.displayName.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const role = body.role;
  const disabled = body.disabled;

  if (displayName.length < 2 || displayName.length > 100) {
    response.status(400).json({ error: "INVALID_REQUEST", message: "Enter a name between 2 and 100 characters." });
    return;
  }
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    response.status(400).json({ error: "INVALID_REQUEST", message: "Enter a valid email address." });
    return;
  }
  if (role !== "admin" && role !== "editor" && role !== "none") {
    response.status(400).json({ error: "INVALID_REQUEST", message: "Role must be admin, editor, or none." });
    return;
  }
  if (typeof disabled !== "boolean") {
    response.status(400).json({ error: "INVALID_REQUEST", message: "disabled must be a boolean." });
    return;
  }

  const uid = String(request.params.uid);
  if (uid === request.cmsUser?.uid && (role !== "admin" || disabled)) {
    response.status(409).json({ error: "SELF_ACCESS_CHANGE", message: "You cannot remove your own administrator access or disable your own account." });
    return;
  }

  const adminEmails = new Set((process.env.CMS_ADMIN_EMAILS ?? "").split(",").map((value) => value.trim().toLowerCase()).filter(Boolean));
  if (role !== "admin" && adminEmails.has(email)) {
    response.status(409).json({ error: "ADMIN_EMAIL_REQUIRED", message: "This email is configured as a CMS administrator and cannot have its administrator access removed." });
    return;
  }

  const { auth } = getFirebaseServices();
  try {
    const currentUser = await auth.getUser(uid);
    const emailChanged = currentUser.email?.toLowerCase() !== email;
    await auth.updateUser(uid, {
      displayName,
      email,
      disabled,
      ...(emailChanged ? { emailVerified: false } : {}),
    });

    const customClaims = { ...(currentUser.customClaims ?? {}) };
    delete customClaims.cmsAdmin;
    delete customClaims.admin;
    delete customClaims.cmsEditor;
    delete customClaims.editor;
    if (role === "none") delete customClaims.cmsRole;
    else customClaims.cmsRole = role;
    await auth.setCustomUserClaims(uid, customClaims);

    const updatedUser = await auth.getUser(uid);
    response.json({ user: serializeUser(updatedUser) });
  } catch (error) {
    const code = (error as { code?: string }).code;
    const status = code === "auth/user-not-found" ? 404
      : code === "auth/email-already-exists" ? 409
        : code?.startsWith("auth/invalid-") ? 400
          : 500;
    if (status === 500) {
      console.error("Admin user update failed", error instanceof Error ? error.name : "unknown error");
      await reportApiFailure("Admin user update failed", status, response);
    }
    response.status(status).json({
      error: status === 404 ? "USER_NOT_FOUND" : status === 409 ? "EMAIL_ALREADY_EXISTS" : status === 400 ? "INVALID_USER" : "INTERNAL_ERROR",
      message: status === 404 ? "The user could not be found." : status === 409 ? "An account with this email already exists." : status === 400 ? "The Firebase account details are invalid." : "The account could not be updated.",
    });
  }
});

adminUsersRouter.delete("/:uid", async (request, response) => {
  const uid = String(request.params.uid);
  if (uid === request.cmsUser?.uid) {
    response.status(409).json({ error: "SELF_DELETE", message: "You cannot delete your own account while signed in." });
    return;
  }

  const { auth } = getFirebaseServices();
  try {
    const user = await auth.getUser(uid);
    const adminEmails = new Set((process.env.CMS_ADMIN_EMAILS ?? "").split(",").map((value) => value.trim().toLowerCase()).filter(Boolean));
    const isAdmin = (candidate: UserRecord) => {
      const email = candidate.email?.toLowerCase();
      const claims = candidate.customClaims ?? {};
      return claims.cmsRole === "admin"
        || claims.cmsAdmin === true
        || claims.admin === true
        || (candidate.emailVerified && email !== undefined && adminEmails.has(email));
    };

    if (!user.disabled && isAdmin(user)) {
      let activeAdminCount = 0;
      let pageToken: string | undefined;
      do {
        const page = await auth.listUsers(1000, pageToken);
        activeAdminCount += page.users.filter((candidate) => !candidate.disabled && isAdmin(candidate)).length;
        pageToken = page.pageToken;
      } while (pageToken && activeAdminCount < 2);

      if (activeAdminCount <= 1) {
        response.status(409).json({ error: "LAST_ADMIN", message: "The last active administrator cannot be deleted." });
        return;
      }
    }

    await auth.deleteUser(uid);
    response.status(204).end();
  } catch (error) {
    const code = (error as { code?: string }).code;
    const status = code === "auth/user-not-found" ? 404 : 500;
    if (status === 500) {
      console.error("Admin user deletion failed", error instanceof Error ? error.name : "unknown error");
      await reportApiFailure("Admin user deletion failed", status, response);
    }
    response.status(status).json({
      error: status === 404 ? "USER_NOT_FOUND" : "INTERNAL_ERROR",
      message: status === 404 ? "The user could not be found." : "The account could not be deleted.",
    });
  }
});
