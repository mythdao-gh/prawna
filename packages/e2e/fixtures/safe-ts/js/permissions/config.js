import { sameAddress } from "../@safe-global/utils/utils/addresses.js";
export let Role = /* @__PURE__ */ function(Role) {
	Role["Owner"] = "Owner";
	Role["NestedOwner"] = "NestedOwner";
	Role["Proposer"] = "Proposer";
	Role["Executioner"] = "Executioner";
	Role["ModuleRole"] = "ModuleRole";
	Role["Recoverer"] = "Recoverer";
	Role["SpendingLimitBeneficiary"] = "SpendingLimitBeneficiary";
	Role["NoWalletConnected"] = "NoWalletConnected";
	return Role;
}({});
export let Permission = /* @__PURE__ */ function(Permission) {
	Permission["CreateTransaction"] = "CreateTransaction";
	Permission["ProposeTransaction"] = "ProposeTransaction";
	Permission["SignTransaction"] = "SignTransaction";
	Permission["ExecuteTransaction"] = "ExecuteTransaction";
	Permission["CreateSpendingLimitTransaction"] = "CreateSpendingLimitTransaction";
	Permission["EnablePushNotifications"] = "EnablePushNotifications";
	return Permission;
}({});
/**
* Defines the permissions for each role.
*/
export default {
	[Role.Owner]: () => ({
		[Permission.CreateTransaction]: true,
		[Permission.ProposeTransaction]: true,
		[Permission.SignTransaction]: true,
		[Permission.ExecuteTransaction]: () => true,
		[Permission.EnablePushNotifications]: true
	}),
	[Role.Proposer]: () => ({
		[Permission.CreateTransaction]: true,
		[Permission.ProposeTransaction]: true,
		[Permission.ExecuteTransaction]: () => true,
		[Permission.EnablePushNotifications]: true
	}),
	[Role.Executioner]: () => ({
		[Permission.ExecuteTransaction]: () => true,
		[Permission.EnablePushNotifications]: true
	}),
	[Role.SpendingLimitBeneficiary]: ({ wallet }, { spendingLimits }) => ({
		[Permission.ExecuteTransaction]: () => true,
		[Permission.EnablePushNotifications]: true,
		[Permission.CreateSpendingLimitTransaction]: ({ tokenAddress } = {}) => {
			if (!wallet) return false;
			if (!tokenAddress) {
				// Check if the connected wallet has a spending limit for any token
				return spendingLimits.some((sl) => sameAddress(sl.beneficiary, wallet.address));
			}
			// Check if the connected wallet has a spending limit for the given token
			const spendingLimit = spendingLimits.find((sl) => sameAddress(sl.token.address, tokenAddress) && sameAddress(sl.beneficiary, wallet.address));
			if (spendingLimit) {
				// Check if the spending limit has not been reached
				return BigInt(spendingLimit.amount) - BigInt(spendingLimit.spent) > 0;
			}
			return false;
		}
	}),
	[Role.NoWalletConnected]: () => ({ [Permission.EnablePushNotifications]: false })
};
