import { getModuleInstance, KnownContracts } from "../../../stubs/@gnosis.pm__zodiac.js";
import useWallet from "../../../hooks/wallets/useWallet.js";
import { useWeb3ReadOnly } from "../../../hooks/wallets/web3ReadOnly.js";
import useAsync from "../../../@safe-global/utils/hooks/useAsync.js";
import useSafeInfo from "../../../hooks/useSafeInfo.js";
import { getPatchedSignerProvider } from "../../../hooks/useIsValidExecution.js";
import { useRecoveryTxState } from "./useRecoveryTxState.js";
import { useIsRecoverer } from "../public/hooks/useIsRecoverer.js";
export function useIsValidRecoveryExecTransactionFromModule(delayModifierAddress, safeTx) {
	const wallet = useWallet();
	const { safe } = useSafeInfo();
	const web3ReadOnly = useWeb3ReadOnly();
	const isRecoverer = useIsRecoverer();
	return useAsync(async () => {
		if (!isRecoverer || !safeTx || !wallet || !web3ReadOnly || !delayModifierAddress) {
			return;
		}
		const provider = getPatchedSignerProvider(wallet, safe.chainId, web3ReadOnly);
		const delayModifier = getModuleInstance(KnownContracts.DELAY, delayModifierAddress, provider);
		const signer = await provider.getSigner();
		const contract = delayModifier.connect(signer);
		return contract.execTransactionFromModule.staticCall(safeTx.data.to, safeTx.data.value, safeTx.data.data, safeTx.data.operation);
	}, [
		isRecoverer,
		safeTx,
		wallet,
		web3ReadOnly,
		safe.chainId,
		delayModifierAddress
	]);
}
export function useIsValidRecoveryExecuteNextTx(recovery) {
	const wallet = useWallet();
	const { safe } = useSafeInfo();
	const web3ReadOnly = useWeb3ReadOnly();
	const { isExecutable } = useRecoveryTxState(recovery);
	return useAsync(async () => {
		if (!isExecutable || !wallet?.address || !web3ReadOnly) {
			return;
		}
		const provider = getPatchedSignerProvider(wallet, safe.chainId, web3ReadOnly);
		const delayModifier = getModuleInstance(KnownContracts.DELAY, recovery.address, provider);
		const signer = await provider.getSigner();
		const contract = delayModifier.connect(signer);
		const { to, value, data, operation } = recovery.args;
		await contract.executeNextTx.staticCall(to, value, data, operation);
		return true;
	}, [
		isExecutable,
		recovery.address,
		recovery.args,
		safe.chainId,
		wallet,
		web3ReadOnly
	]);
}
export function useIsValidRecoverySkipExpired(recovery) {
	const wallet = useWallet();
	const { safe } = useSafeInfo();
	const web3ReadOnly = useWeb3ReadOnly();
	const { isExpired } = useRecoveryTxState(recovery);
	return useAsync(async () => {
		if (!isExpired || !wallet?.address || !web3ReadOnly) {
			return;
		}
		const provider = getPatchedSignerProvider(wallet, safe.chainId, web3ReadOnly);
		const delayModifier = getModuleInstance(KnownContracts.DELAY, recovery.address, provider);
		const signer = await provider.getSigner();
		const contract = delayModifier.connect(signer);
		await contract.skipExpired.staticCall();
		return true;
	}, [
		isExpired,
		recovery.address,
		safe.chainId,
		wallet,
		web3ReadOnly
	]);
}
