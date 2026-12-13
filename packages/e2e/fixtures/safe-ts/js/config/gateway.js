import { GATEWAY_URL_PRODUCTION, GATEWAY_URL_STAGING, IS_PRODUCTION } from "./constants.js";
import { localItem } from "../services/local-storage/local.js";
export const LS_KEY = "debugProdCgw";
export const cgwDebugStorage = localItem(LS_KEY);
export const GATEWAY_URL = IS_PRODUCTION || cgwDebugStorage.get() ? GATEWAY_URL_PRODUCTION : GATEWAY_URL_STAGING;
/** `new URL('/v1/…', base)` would drop the path of a gateway served under a prefix, so the path is appended. */
export const gatewayUrl = (path, base = GATEWAY_URL) => new URL(`${base.replace(/\/+$/, "")}${path}`);
