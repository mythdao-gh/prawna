import { getOriginPath } from "./url.js";
const HTTP_PROTOCOLS = new Set(["http:", "https:"]);
const toHttpOriginPath = (url) => {
	if (!url) return;
	try {
		if (!HTTP_PROTOCOLS.has(new URL(url).protocol)) return;
	} catch {
		return;
	}
	return getOriginPath(url);
};
export function buildDeclared(channel, app) {
	if (!app) return { channel };
	const appUrl = toHttpOriginPath(app.url);
	const appId = channel === "SAFE_APP" ? app.listedAppId : undefined;
	return {
		channel,
		...app.name && { appName: app.name },
		...appUrl && { appUrl },
		...appId !== undefined && { appId }
	};
}
