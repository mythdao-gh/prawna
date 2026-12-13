import { TypedDataEncoder, concat, keccak256, AbiCoder } from "../../../../../stubs/ethers.js";
/** keccak256("TransactionProposal(uint64 epoch,address oracle,bytes oracleData,bytes32 safeTxHash)") */
export const TRANSACTION_PROPOSAL_TYPEHASH = "0x9c6706f5afdb1de99f5ad39011e7770ce471f51d78380634f6cedb21a648b8d0";
const abiCoder = AbiCoder.defaultAbiCoder();
export const transactionProposalHash = ({ chainId, consensus, epoch, oracle, oracleDataHash, safeTxHash }) => {
	const domainSeparator = TypedDataEncoder.hashDomain({
		chainId: BigInt(chainId),
		verifyingContract: consensus
	});
	const structHash = keccak256(abiCoder.encode([
		"bytes32",
		"uint64",
		"address",
		"bytes32",
		"bytes32"
	], [
		TRANSACTION_PROPOSAL_TYPEHASH,
		BigInt(epoch),
		oracle,
		oracleDataHash,
		safeTxHash
	]));
	return keccak256(concat([
		"0x1901",
		domainSeparator,
		structHash
	]));
};
