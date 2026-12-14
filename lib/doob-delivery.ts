import { Connection, Keypair, PublicKey, Transaction } from "@solana/web3.js";
import {
  createAssociatedTokenAccountInstruction,
  createTransferInstruction,
  getAssociatedTokenAddress,
} from "@solana/spl-token";
import { decodeBase58, DOOB_DECIMALS, DOOB_MINT, isSolanaWallet } from "./doob-sale";

/**
 * Server-side DOOB delivery: transfers tokens from the configured sales
 * ("treasury") wallet to the buyer's Solana address.
 *
 * SECURITY MODEL: DOOB_TREASURY_KEY is a HOT key living on the server. Only
 * keep sell inventory in it — never the project's whole treasury — and fund it
 * with a small SOL balance for fees and new-wallet token accounts.
 */

/** Accepts Phantom-exported base58 or a JSON keypair file body. */
export function parseTreasuryKey(raw: string): Keypair | null {
  const text = raw.replace(/^\uFEFF/, "").trim();
  try {
    if (text.startsWith("[")) return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(text) as number[]));
    if (text.startsWith("{")) {
      const parsed = JSON.parse(text) as { secretKey?: number[] };
      if (!Array.isArray(parsed.secretKey)) return null;
      return Keypair.fromSecretKey(Uint8Array.from(parsed.secretKey));
    }
    const bytes = decodeBase58(text);
    if (bytes && bytes.length === 64) return Keypair.fromSecretKey(bytes);
  } catch {
    return null;
  }
  return null;
}

export async function deliverDoobTokens(params: { wallet: string; tokens: string }): Promise<{ signature: string }> {
  const raw = process.env.DOOB_TREASURY_KEY;
  if (!raw) throw new Error("DOOB_TREASURY_KEY is not configured, so automatic delivery is unavailable.");
  const treasury = parseTreasuryKey(raw);
  if (!treasury) throw new Error("DOOB_TREASURY_KEY is not a readable Solana keypair.");
  const expected = process.env.DOOB_TREASURY_PUBKEY;
  if (expected && treasury.publicKey.toBase58() !== expected.trim()) {
    throw new Error("DOOB_TREASURY_KEY does not match DOOB_TREASURY_PUBKEY; refusing to deliver.");
  }
  if (!isSolanaWallet(params.wallet)) throw new Error("The destination is not a valid Solana wallet address.");
  let rawAmount: bigint;
  try {
    rawAmount = BigInt(params.tokens) * 10n ** BigInt(DOOB_DECIMALS);
  } catch {
    throw new Error("The order carries an invalid DOOB amount.");
  }

  const rpcUrl = process.env.SOLANA_RPC || "https://api.mainnet-beta.solana.com";
  const host = new URL(rpcUrl).host;
  const connection = new Connection(rpcUrl, "confirmed");
  const mint = new PublicKey(DOOB_MINT);
  const source = await getAssociatedTokenAddress(mint, treasury.publicKey);

  // Network failures (DNS, egress, RPC blocking datacenter IPs) surface as raw
  // "fetch failed" TypeErrors — translate them into a fix the operator can act on.
  const translate = (error: unknown): Error => {
    const message = error instanceof Error ? error.message : String(error);
    if (/The sales wallet has no DOOB|The sales wallet holds/.test(message)) {
      return error instanceof Error ? error : new Error(message); // already an actionable inventory message
    }
    if (/fetch failed|fetch:|network|ECONN|ENOTFOUND|ETIMEDOUT|EAI_AGAIN|socket|certificate|aborted|terminated/i.test(message)) {
      const cause = error instanceof Error && error.cause ? String((error.cause as { code?: string; message?: string }).code ?? (error.cause as { message?: string }).message ?? error.cause) : "unknown";
      return new Error(
        `The Solana RPC at ${host} is unreachable from this server (${message}${cause === "unknown" ? "" : " — " + cause}). ` +
          "Set SOLANA_RPC in the environment to a reachable endpoint — e.g. https://solana-rpc.publicnode.com or a Helius/QuickNode URL — and retry delivery."
      );
    }
    return error instanceof Error ? error : new Error(message);
  };

  let balance: string;
  try {
    const sourceInfo = await withRpcRetry(host, () => connection.getAccountInfo(source));
    if (!sourceInfo) throw new Error("The sales wallet has no DOOB token account yet — load sell inventory into it first.");
    balance = (await withRpcRetry(host, () => connection.getTokenAccountBalance(source))).value.amount;
  } catch (error) {
    throw translate(error);
  }
  if (BigInt(balance) < rawAmount) {
    throw new Error(`The sales wallet holds ${balance} raw DOOB but the order needs ${rawAmount.toString()}.`);
  }

  const destination = new PublicKey(params.wallet);
  const target = await getAssociatedTokenAddress(mint, destination);
  const instructions = [];
  try {
    if (!(await withRpcRetry(host, () => connection.getAccountInfo(target)))) {
      // First-time buyer on this token: the sales wallet funds the token account.
      instructions.push(createAssociatedTokenAccountInstruction(treasury.publicKey, target, destination, mint));
    }
    const { blockhash, lastValidBlockHeight } = await withRpcRetry(host, () => connection.getLatestBlockhash());
    instructions.push(createTransferInstruction(source, target, treasury.publicKey, rawAmount));
    const transaction = new Transaction().add(...instructions);
    transaction.feePayer = treasury.publicKey;
    transaction.recentBlockhash = blockhash;
    transaction.sign(treasury);
    const signature = await connection.sendRawTransaction(transaction.serialize(), { maxRetries: 3 });
    const confirmation = await connection.confirmTransaction({ signature, blockhash, lastValidBlockHeight }, "confirmed");
    if (confirmation.value.err) {
      throw new Error(`Delivery transaction failed on chain: ${JSON.stringify(confirmation.value.err)}`);
    }
    return { signature };
  } catch (error) {
    throw translate(error);
  }
}

/** One retry for transient RPC failures; gives slow public endpoints a second chance. */
async function withRpcRetry<T>(host: string, operation: () => Promise<T>): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      const message = error instanceof Error ? error.message : String(error);
      const transient = /fetch failed|fetch:|network|ECONNRESET|ETIMEDOUT|aborted/i.test(message);
      if (!transient || attempt === 2) break;
      await new Promise((resolve) => setTimeout(resolve, 1200));
    }
  }
  throw lastError;
}
