import type { RequestHandler } from "express";
import { ok } from "../utils/http";

export const getHealth: RequestHandler = (_req, res) => {
  res.json(ok({ status: "ok", uptimeSeconds: Math.round(process.uptime()) }));
};
