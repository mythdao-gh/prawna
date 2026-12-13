import { isAddress } from "../../../../stubs/ethers.js";
import { sameAddress } from "../../../../@safe-global/utils/utils/addresses.js";
import { sanitizeName } from "../../../../@safe-global/utils/validation/names.js";
export const EMAIL_MAX_LENGTH = 255;
const SELF_INVITE_ERROR = "You can't invite yourself.";
export const INVALID_IDENTIFIER_ERROR = "Enter a valid email, wallet address, or ENS.";
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const isEmailAddress = (value) => EMAIL_REGEX.test(value);
export const normalizeInviteeIdentifier = (value) => value.trim();
export const buildInviteUserPayload = (data) => {
	const inviteeIdentifier = normalizeInviteeIdentifier(data.inviteeIdentifier);
	const name = sanitizeName(data.name);
	if (isEmailAddress(inviteeIdentifier)) {
		return {
			type: "email",
			email: inviteeIdentifier.toLowerCase(),
			role: data.role,
			name
		};
	}
	return {
		type: "wallet",
		address: inviteeIdentifier,
		role: data.role,
		name
	};
};
export const getInviteeIdentifierValidationError = ({ inviteeIdentifier, sessionEmail, walletAddresses }) => {
	const normalized = normalizeInviteeIdentifier(inviteeIdentifier);
	if (!normalized) {
		return undefined;
	}
	if (isEmailAddress(normalized)) {
		if (normalized.length > EMAIL_MAX_LENGTH) {
			return `Email must be ${EMAIL_MAX_LENGTH} characters or less.`;
		}
		if (sessionEmail && normalized.toLowerCase() === sessionEmail.toLowerCase()) {
			return SELF_INVITE_ERROR;
		}
		return undefined;
	}
	if (isAddress(normalized)) {
		if (walletAddresses?.some((walletAddress) => sameAddress(walletAddress, normalized))) {
			return SELF_INVITE_ERROR;
		}
		return undefined;
	}
	return INVALID_IDENTIFIER_ERROR;
};
