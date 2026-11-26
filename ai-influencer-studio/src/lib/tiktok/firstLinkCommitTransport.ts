import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { TIKTOK_CALLBACK_URI } from "./config";
import type { createTikTokFirstLinkOAuthHttp } from "./firstLinkOAuthHttp";
import type { TikTokFirstLinkTransport } from "./firstLinkTokenConnectionStore";

type WriteState = Parameters<typeof createTikTokFirstLinkOAuthHttp>[0]["writeState"];
type StateOperation = Parameters<WriteState>[0];
type StoreOperation = Parameters<TikTokFirstLinkTransport["call"]>[0];
type StoreArgs = Parameters<TikTokFirstLinkTransport["call"]>[1];
type Operation = StateOperation | StoreOperation;
type Value = string | number | Buffer | null;

// These fixed statements describe the isolated SQL candidate only.
const STATEMENTS = {
  issue: "SELECT aif_tiktok_first_link_lab.issue($1::uuid, $2::text, $3::bigint, $4::text, $5::bigint, $6::bigint, $7::text, $8::text, $9::text, $10::bigint)",
  consumeDenied: "SELECT aif_tiktok_first_link_lab.consume_denied($1::uuid, $2::text, $3::bigint, $4::text, $5::bigint, $6::bigint, $7::bytea, $8::text, $9::text, $10::text, $11::bigint)",
  consume: "SELECT aif_tiktok_first_link_lab.consume($1::uuid, $2::text, $3::bigint, $4::text, $5::bigint, $6::bigint, $7::text, $8::text, $9::text, $10::bigint, $11::text)",
  save: "SELECT aif_tiktok_first_link_lab.save($1::uuid, $2::text, $3::bigint, $4::text, $5::bigint, $6::bigint, $7::text, $8::bytea, $9::bytea, $10::bytea, $11::bytea, $12::bigint, $13::bigint)",
} as const;
const DIGEST = /^[0-9a-f]{64}$/;

type Write = Readonly<{ operation: Operation; stateHash: string; receiptHash?: string; values: readonly Value[] }>;
type Run = Readonly<{ id: string; operation: Operation; stateHash: string; receiptHash?: string }>;
type Command = Readonly<{
  run: Run;
  phase: "begin" | "statement" | "commit" | "rollback";
  text: string;
  values: readonly Value[];
}>;

/** This injected boundary supplies observations in protocol order. Each frame must refer to
 * its original command and lease. A fresh lease object represents each exclusive checkout.
 * Releasing or discarding a lease retires it synchronously. */
type Checkout = Readonly<{
  execute: (command: Command) => PromiseLike<unknown>;
  isActive: () => boolean;
  release: () => void;
  discard: () => void;
}>;
type Driver = Readonly<{ checkout: () => PromiseLike<Checkout> }>;
type Frame = Readonly<{ checkout: Checkout; command: Command }> & (
  | { kind: "complete"; tag: string; rows?: unknown }
  | { kind: "ready"; status: "T" | "I" | "E" }
);

function isDigest(value: unknown): value is string {
  return typeof value === "string" && DIGEST.test(value);
}

function stateWrite(operation: StateOperation, { binding, state }: Parameters<WriteState>[1]): Write | null {
  if (operation !== "issue" && operation !== "consumeDenied") return null;
  if (binding.mode !== "sandbox" || binding.memberId !== state.memberId || binding.mode !== state.mode ||
      binding.keyGeneration !== state.keyGeneration || state.consumedAt !== null || state.callbackUri !== TIKTOK_CALLBACK_URI ||
      !isDigest(state.stateHash) || !isDigest(state.browserNonceHash) || state.stateHash === state.browserNonceHash) return null;

  const values: Value[] = [binding.memberId, binding.mode, binding.keyGeneration, binding.appScope,
    binding.approvalGeneration, binding.expectedRevision];
  if (operation === "consumeDenied") {
    values.push(binding.subject === null ? null : Buffer.from(binding.subject));
  }
  values.push(state.stateHash, state.browserNonceHash, state.callbackUri, state.expiresAt);
  return { operation, stateHash: state.stateHash, values };
}

function storeWrite(operation: StoreOperation, args: Readonly<StoreArgs>): Write | null {
  if (args.p_environment !== "sandbox" || !isDigest(args.p_state)) return null;
  const values: Value[] = [args.p_user, args.p_environment, args.p_generation, args.p_app_scope,
    args.p_epoch, args.p_revision, args.p_state];
  if (operation === "consume" && "p_receipt_hash" in args) {
    const { p_receipt_hash, p_nonce_hash, p_callback, p_expiry } = args;
    if (!isDigest(p_receipt_hash) || !isDigest(p_nonce_hash) || args.p_state === p_nonce_hash ||
        p_callback !== TIKTOK_CALLBACK_URI) return null;
    values.push(p_nonce_hash, p_callback, p_expiry, p_receipt_hash);
    return { operation, stateHash: args.p_state, receiptHash: p_receipt_hash, values };
  }
  if (operation === "save" && "p_receipt" in args) {
    const { p_receipt, p_subject, p_access, p_refresh, p_access_expiry, p_refresh_expiry } = args;
    if (!Buffer.isBuffer(p_receipt) || p_receipt.length !== 32 || !Buffer.isBuffer(p_subject) ||
        !Buffer.isBuffer(p_access) || !Buffer.isBuffer(p_refresh)) return null;
    const receipt = Buffer.from(p_receipt);
    const receiptHash = createHash("sha256").update(receipt).digest("hex");
    values.push(receipt, Buffer.from(p_subject), Buffer.from(p_access), Buffer.from(p_refresh), p_access_expiry, p_refresh_expiry);
    return { operation, stateHash: args.p_state, receiptHash, values };
  }
  return null;
}

function bound<T>(work: () => PromiseLike<T>, timeoutMs: number, onLate?: (value: T) => void): Promise<T> {
  return new Promise((resolve, reject) => {
    let expired = false;
    const timer = setTimeout(() => {
      expired = true;
      reject();
    }, timeoutMs);
    Promise.resolve().then(work).then(
      (value) => {
        clearTimeout(timer);
        if (expired) onLate?.(value);
        else resolve(value);
      },
      () => {
        clearTimeout(timer);
        reject();
      },
    );
  });
}

function linked(frame: unknown, checkout: Checkout, command: Command): frame is Frame {
  return typeof frame === "object" && frame !== null && "checkout" in frame && "command" in frame &&
    frame.checkout === checkout && frame.command === command;
}

/** Isolated adapter model. A real driver must establish the frame and lease guarantees. */
export function createTikTokFirstLinkCommitTransport(driver: Driver, commandTimeoutMs = 5000) {
  const used = new WeakSet<Checkout>();
  // A retired handle may refer to a physical connection that has since been reassigned.
  const retired = new WeakSet<Checkout>();

  function discard(checkout: Checkout) {
    if (typeof checkout !== "object" || checkout === null || retired.has(checkout)) return;
    retired.add(checkout);
    try {
      checkout.discard();
    } catch {
      // Discard a suspect lease once. A cleanup failure never confirms a write.
    }
  }

  function active(checkout: Checkout) {
    return !retired.has(checkout) && checkout.isActive() === true;
  }

  async function execute(checkout: Checkout, command: Command, tag: string, status: "T" | "I") {
    if (!active(checkout)) return null;
    const frames = await bound(async () => active(checkout) ? checkout.execute(command) : null, commandTimeoutMs);
    if (!active(checkout) || !Array.isArray(frames) || frames.length !== 2) return null;
    const [complete, ready] = frames;
    if (!linked(complete, checkout, command) || complete.kind !== "complete" || complete.tag !== tag ||
        !linked(ready, checkout, command) || ready.kind !== "ready" || ready.status !== status) return null;
    return complete;
  }

  async function write(input: Write | null) {
    if (!input) return null;
    const { operation, stateHash, receiptHash, values } = input;
    const run = Object.freeze({ id: randomUUID(), operation, stateHash, receiptHash });
    const command = (phase: Command["phase"], text: string, params: readonly Value[] = []): Command =>
      Object.freeze({ run, phase, text, values: Object.freeze(params) });

    let checkout: Checkout | undefined;
    let open = false;
    try {
      checkout = await bound(() => driver.checkout(), commandTimeoutMs, discard);
      if (typeof checkout !== "object" || checkout === null || used.has(checkout) || retired.has(checkout)) return null;
      used.add(checkout);
      if (!await execute(checkout, command("begin", "BEGIN"), "BEGIN", "T")) return null;

      // During a pending command the transaction state is unknown. A trusted ready frame
      // can reestablish that it is open for cleanup.
      const statement = await execute(checkout, command("statement", STATEMENTS[operation], values), "SELECT 1", "T");
      if (!statement) return null;
      open = true;
      const rows = statement.rows;
      if (!Array.isArray(rows) || rows.length !== 1 || !Object.hasOwn(rows, 0)) return null;
      const row = rows[0];
      if (!Array.isArray(row) || row.length !== 1 || !Object.hasOwn(row, 0)) return null;
      const data = row[0];
      if (typeof data !== "boolean") return null;

      open = false;
      if (!await execute(checkout, command("commit", "COMMIT"), "COMMIT", "I") || !active(checkout)) return null;
      checkout.release();
      if (retired.has(checkout) || checkout.isActive() !== false) return null;
      retired.add(checkout);
      return {
        data, error: null, completion: "committed", operation,
        ...(receiptHash === undefined ? { stateHash } : { receiptHash }),
        statementSessionId: run.id, commitSessionId: run.id, commitTag: "COMMIT",
      };
    } catch {
      return null;
    } finally {
      if (checkout && !retired.has(checkout)) {
        try {
          if (open) await execute(checkout, command("rollback", "ROLLBACK"), "ROLLBACK", "I");
        } catch {
          // Cleanup cannot provide evidence of a committed write.
        } finally {
          discard(checkout);
        }
      }
      for (const value of values) {
        if (Buffer.isBuffer(value)) value.fill(0);
      }
    }
  }

  const transport: TikTokFirstLinkTransport = {
    kind: "direct-sql",
    call(operation, args) {
      return write(storeWrite(operation, args));
    },
  };
  const writeState: WriteState = (operation, input) => write(stateWrite(operation, input));
  return { transport, writeState };
}
