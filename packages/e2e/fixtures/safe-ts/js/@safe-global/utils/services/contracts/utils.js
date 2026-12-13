import semverSatisfies from "../../../../stubs/semver.js";
import { invariant } from "../../utils/helpers.js";
export const SAFE_VERSIONS = [
	"1.5.0",
	"1.4.1",
	"1.3.0",
	"1.2.0",
	"1.1.1",
	"1.0.0"
];
export const isLegacyVersion = (safeVersion) => {
	const LEGACY_VERSION = "<1.3.0";
	return semverSatisfies(safeVersion, LEGACY_VERSION);
};
export const isValidSafeVersion = (safeVersion) => {
	return !!safeVersion && SAFE_VERSIONS.some((version) => semverSatisfies(safeVersion, version));
};
// `assert` does not work with arrow functions
export function assertValidSafeVersion(safeVersion) {
	return invariant(isValidSafeVersion(safeVersion), `${safeVersion} is not a valid Safe account version`);
}
