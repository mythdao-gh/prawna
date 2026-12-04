import { spawn } from "node:child_process";
import { ethers } from "ethers";

const anvil = spawn("anvil", ["--port", "18547", "--silent"], { stdio: "ignore" });
process.on("exit", () => anvil.kill());
await new Promise((r) => setTimeout(r, 1000));
const provider = new ethers.JsonRpcProvider("http://127.0.0.1:18547");
try {
  const res = await provider.send("eth_call", [{ to: "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512", data: "0xb61771e5000000000000000000000000000000000000000000000000000000000000" }, "latest"]);
  console.log("result:", res);
} catch (e) {
  console.log("threw:", e.message.slice(0, 200));
}
anvil.kill();
process.exit(0);
