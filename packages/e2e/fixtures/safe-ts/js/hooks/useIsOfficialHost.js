import { useEffect, useState } from "../stubs/react.js";
import { IPFS_HOSTS, IS_OFFICIAL_HOST, OFFICIAL_HOSTS } from "../config/constants.js";
import { APP_VERSION } from "../config/version.js";
import useAsync from "../@safe-global/utils/hooks/useAsync.js";
const GITHUB_API_URL = "https://api.github.com/repos/5afe/safe-wallet-ipfs/releases/tags";
async function getGithubRelease(version) {
	const resp = await fetch(`${GITHUB_API_URL}/v${version}`, { headers: { Accept: "application/vnd.github.v3+json" } });
	if (!resp.ok) return false;
	return await resp.json();
}
async function isOfficialIpfs() {
	const data = await getGithubRelease(APP_VERSION);
	return data.body.includes(window.location.host);
}
function isIpfs() {
	return IPFS_HOSTS.test(window.location.host);
}
export const useIsOfficialHost = () => {
	// Use IS_OFFICIAL_HOST as initial value to match server-side rendering
	const [isOfficialHost, setIsOfficialHost] = useState(IS_OFFICIAL_HOST);
	useEffect(() => {
		// Update on client after hydration
		setIsOfficialHost(IS_OFFICIAL_HOST && OFFICIAL_HOSTS.test(window.location.host));
	}, []);
	const [isTrustedIpfs = false] = useAsync(() => {
		if (isOfficialHost || !isIpfs()) return;
		return isOfficialIpfs();
	}, [isOfficialHost]);
	return isOfficialHost || isTrustedIpfs;
};
