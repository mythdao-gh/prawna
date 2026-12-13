import { faker } from "../../stubs/@faker-js__faker.js";
import { Builder } from "../Builder.js";
export const sessionProposalBuilder = (overrides = {}) => {
	const id = faker.number.int({
		min: 1,
		max: 999999
	});
	const origin = overrides.origin ?? faker.internet.url({ appendSlash: false });
	return {
		id,
		params: {
			id,
			expiryTimestamp: Date.now() + 3e5,
			pairingTopic: faker.string.hexadecimal({
				length: 64,
				prefix: ""
			}),
			proposer: {
				publicKey: faker.string.hexadecimal({
					length: 64,
					prefix: ""
				}),
				metadata: {
					name: overrides.name ?? faker.company.name(),
					description: faker.lorem.sentence(),
					url: overrides.url ?? origin,
					icons: [`${origin}/icon.png`]
				}
			},
			requiredNamespaces: { eip155: {
				methods: ["eth_sendTransaction"],
				chains: overrides.chains ?? ["eip155:1"],
				events: ["chainChanged"]
			} },
			optionalNamespaces: {},
			relays: [{ protocol: "irn" }]
		},
		verifyContext: { verified: {
			validation: overrides.validation ?? "VALID",
			origin,
			verifyUrl: "https://verify.walletconnect.org",
			isScam: overrides.isScam ?? false
		} }
	};
};
export const safeAppBuilder = () => {
	const url = faker.internet.url({ appendSlash: false });
	return Builder.new().with({
		id: faker.number.int({
			min: 1,
			max: 999
		}),
		url,
		name: faker.company.name(),
		iconUrl: `${url}/icon.png`,
		description: faker.lorem.sentence(),
		chainIds: ["1"],
		accessControl: { type: "NO_RESTRICTIONS" },
		tags: [],
		features: [],
		socialProfiles: [],
		featured: false
	});
};
