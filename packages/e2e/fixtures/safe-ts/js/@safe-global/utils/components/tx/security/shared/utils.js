import { SecuritySeverity } from "../../../../services/security/modules/types.js";
export const defaultSecurityContextValues = {
	blockaidResponse: {
		warnings: [],
		description: undefined,
		classification: undefined,
		reason: undefined,
		balanceChange: undefined,
		severity: SecuritySeverity.NONE,
		contractManagement: undefined,
		isLoading: false,
		error: undefined
	},
	needsRiskConfirmation: false,
	isRiskConfirmed: false,
	setIsRiskConfirmed: () => {},
	isRiskIgnored: false,
	setIsRiskIgnored: () => {}
};
