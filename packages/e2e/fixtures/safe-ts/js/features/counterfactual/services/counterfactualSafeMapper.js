import { ZERO_ADDRESS } from "../../../@safe-global/utils/utils/constants.js";
export const toBackendDto = (chainId, address, props) => {
	const { safeAccountConfig } = props;
	const dto = {
		chainId,
		address,
		factoryAddress: props.factoryAddress,
		masterCopy: props.masterCopy,
		saltNonce: props.saltNonce,
		safeVersion: props.safeVersion,
		threshold: Number(safeAccountConfig.threshold),
		owners: safeAccountConfig.owners,
		fallbackHandler: safeAccountConfig.fallbackHandler,
		to: safeAccountConfig.to,
		data: safeAccountConfig.data,
		paymentReceiver: safeAccountConfig.paymentReceiver
	};
	if (safeAccountConfig.paymentToken) {
		dto.paymentToken = safeAccountConfig.paymentToken;
	}
	if (safeAccountConfig.payment != null) {
		dto.payment = String(safeAccountConfig.payment);
	}
	return dto;
};
/**
* Convert a flat backend DTO back to the nested ReplayedSafeProps format.
*/
export const fromBackendDto = (dto) => {
	return {
		chainId: dto.chainId,
		address: dto.address,
		props: {
			factoryAddress: dto.factoryAddress,
			masterCopy: dto.masterCopy,
			saltNonce: dto.saltNonce,
			safeVersion: dto.safeVersion,
			safeAccountConfig: {
				threshold: dto.threshold,
				owners: dto.owners,
				fallbackHandler: dto.fallbackHandler ?? ZERO_ADDRESS,
				to: dto.to ?? ZERO_ADDRESS,
				data: dto.data,
				paymentToken: dto.paymentToken ?? undefined,
				payment: dto.payment != null ? Number(dto.payment) : undefined,
				paymentReceiver: dto.paymentReceiver ?? ZERO_ADDRESS
			}
		}
	};
};
