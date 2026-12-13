import { checksumAddress } from "../../@safe-global/utils/utils/addresses.js";
import { Builder } from "../Builder.js";
import { faker } from "../../stubs/@faker-js__faker.js";
export function spaceMemberUserBuilder() {
	return Builder.new().with({ id: 1 });
}
export function spaceMemberBuilder() {
	return Builder.new().with({
		role: "MEMBER",
		name: faker.person.firstName(),
		invitedBy: faker.number.int({
			min: 1,
			max: 10
		}),
		inviteExpiresAt: null,
		status: "ACTIVE",
		user: spaceMemberUserBuilder().build()
	});
}
export function spaceBuilder() {
	return Builder.new().with({
		uuid: faker.string.uuid(),
		name: faker.company.name(),
		safeCount: 0,
		memberCount: 1,
		members: [spaceMemberBuilder().build()],
		experimentalFeatures: [],
		setupStatus: null
	});
}
export function spaceAddressBookRequestBuilder() {
	return Builder.new().with({
		id: faker.number.int(),
		name: faker.person.fullName(),
		address: checksumAddress(faker.finance.ethereumAddress()),
		chainIds: ["1"],
		requestedBy: faker.internet.email(),
		requestedByUserId: faker.number.int(),
		reviewedBy: null,
		reviewedByUserId: null,
		status: "PENDING",
		createdAt: faker.date.recent().toISOString()
	});
}
const TAG_COLORS = [
	"slate",
	"clay",
	"rose",
	"lilac",
	"iris",
	"cobalt",
	"sky",
	"lagoon"
];
export function spaceAddressBookTagBuilder() {
	return Builder.new().with({
		id: faker.number.int({
			min: 1,
			max: 1e6
		}),
		name: faker.string.alpha({ length: {
			min: 3,
			max: 12
		} }),
		color: faker.helpers.arrayElement(TAG_COLORS),
		contactCount: faker.number.int({
			min: 0,
			max: 20
		})
	});
}
/** Tags with distinct ids, names and colours, as a space has them; at most 8. */
export const buildSpaceAddressBookTags = (count) => faker.helpers.shuffle(TAG_COLORS).slice(0, count).map((color, index) => spaceAddressBookTagBuilder().with({
	id: index + 1,
	name: `${faker.word.noun()} ${index}`,
	color
}).build());
export function spaceAddressBookItemBuilder() {
	return Builder.new().with({
		name: faker.person.fullName(),
		address: checksumAddress(faker.finance.ethereumAddress()),
		chainIds: ["1"],
		tagIds: [],
		createdBy: faker.internet.email(),
		createdByUserId: faker.number.int({
			min: 1,
			max: 1e3
		}),
		lastUpdatedBy: faker.internet.email(),
		lastUpdatedByUserId: faker.number.int({
			min: 1,
			max: 1e3
		}),
		createdAt: faker.date.past().toISOString(),
		updatedAt: faker.date.recent().toISOString()
	});
}
