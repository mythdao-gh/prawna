/**
* Pulls each cluster's members contiguous, placed at their lead's sorted slot (lead = anchor if any,
* else first member; anchors go first inside the band). Non-clustered groups stay in place.
*/
export const orderGroupsBySimilarity = (groups, similarityGroups, anchorAddresses) => {
	if (!similarityGroups || similarityGroups.size === 0) return groups;
	const clusterOf = (group) => similarityGroups.get(group.parent.address.toLowerCase());
	const isAnchor = (group) => Boolean(anchorAddresses?.has(group.parent.address.toLowerCase()));
	const membersByCluster = new Map();
	const leadByCluster = new Map();
	for (const group of groups) {
		const cluster = clusterOf(group);
		if (!cluster) continue;
		const members = membersByCluster.get(cluster);
		if (members) members.push(group);
		else membersByCluster.set(cluster, [group]);
		// Lead = first-seen member (first in sort order), upgraded to an anchor if one appears.
		const lead = leadByCluster.get(cluster);
		if (!lead || isAnchor(group) && !isAnchor(lead)) leadByCluster.set(cluster, group);
	}
	const result = [];
	for (const group of groups) {
		const cluster = clusterOf(group);
		if (!cluster) {
			result.push(group);
			continue;
		}
		// Emit the whole cluster once, at its lead's position; skip the other members here.
		if (leadByCluster.get(cluster) !== group) continue;
		// Every clustered group was collected in the first loop, so the members always exist.
		const anchors = [];
		const rest = [];
		for (const member of membersByCluster.get(cluster) ?? []) {
			;
			(isAnchor(member) ? anchors : rest).push(member);
		}
		result.push(...anchors, ...rest);
	}
	return result;
};
