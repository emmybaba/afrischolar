import { clerkClient, getAuth } from "@clerk/express";
import type { RequestHandler } from "express";

export const requireUser: RequestHandler = (req, res, next) => {
  if (!getAuth(req).userId) {
    res.status(401).json({error: "Sign in to continue."});
    return;
  }
  next();
};

// Never infer privileged access from sign-up order, profile data or browser state.
export const requireAdmin: RequestHandler = async (req, res, next) => {
  const { userId } = getAuth(req);
  if (!userId) { res.status(401).json({error: "Sign in to continue."}); return; }
  const user = await clerkClient.users.getUser(userId);
  if (user.publicMetadata.role !== "admin") {
    res.status(403).json({error: "Administrator access is required. An owner must grant your account the admin role."});
    return;
  }
  next();
};
