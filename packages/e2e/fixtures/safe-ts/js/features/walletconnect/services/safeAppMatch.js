import { getOriginPath } from "../../../@safe-global/utils/utils/url.js";
import { trimTrailingSlash } from "../../../utils/url.js";
export const getSafeAppHostname = (url) => {
	try {
		return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
	} catch {
		return undefined;
	}
};
// When several apps share a hostname, only an exact path match is trusted, so no wrong app is suggested
export const findMatchingSafeApp = (apps = [], dappUrl = "") => {
	const hostname = getSafeAppHostname(dappUrl);
	if (!hostname) return undefined;
	const matches = apps.filter((app) => getSafeAppHostname(app.url) === hostname);
	if (matches.length === 1) return matches[0];
	const dappOriginPath = trimTrailingSlash(getOriginPath(dappUrl));
	return matches.find((app) => trimTrailingSlash(getOriginPath(app.url)) === dappOriginPath);
};
