/**
* Builds a Hypernative EIP-712 message assessment request payload
*
* @param params - Parameters required to build the request
* @returns HypernativeMessageAssessmentRequestDto
*/
export const buildHypernativeMessageRequestData = ({ safeAddress, chainId, messageHash, typedData, proposer, origin }) => {
	// Ensure EIP712Domain is present in types
	const types = typedData.types.EIP712Domain ? typedData.types : {
		EIP712Domain: [],
		...typedData.types
	};
	return {
		safeAddress,
		messageHash,
		message: {
			types,
			domain: typedData.domain,
			message: typedData.message,
			primaryType: typedData.primaryType
		},
		...proposer ? { proposer } : {},
		...origin ? { url: origin } : {},
		chain: typedData.domain.chainId ? typedData.domain.chainId.toString() : chainId
	};
};
