import readline from "node:readline";
import { hashPassword } from "../src/lib/auth/password";

function readHiddenLine(promptText: string): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY) {
      let data = "";
      process.stdin.setEncoding("utf8");
      process.stdin.on("data", (chunk) => {
        data += chunk;
      });
      process.stdin.on("end", () => resolve(data.trim()));
      process.stdin.on("error", reject);
      return;
    }

    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stderr,
      terminal: true,
    });

    const stdin = process.stdin;
    let value = "";
    process.stderr.write(promptText);

    const onData = (charBuf: Buffer) => {
      const char = charBuf.toString("utf8");
      if (char === "\r" || char === "\n" || char === "\u0004") {
        stdin.setRawMode?.(false);
        stdin.pause();
        stdin.removeListener("data", onData);
        process.stderr.write("\n");
        rl.close();
        resolve(value);
      } else if (char === "\u0003") {
        stdin.setRawMode?.(false);
        rl.close();
        process.exit(130);
      } else if (char === "\u007f" || char === "\b") {
        value = value.slice(0, -1);
      } else {
        value += char;
      }
    };

    stdin.setRawMode?.(true);
    stdin.resume();
    stdin.on("data", onData);
  });
}

async function main() {
  const password = await readHiddenLine("Enter master password (min 12 chars): ");
  if (password.length < 12) {
    console.error("Error: Master password must be at least 12 characters long.");
    process.exit(1);
  }

  if (process.stdin.isTTY) {
    const confirm = await readHiddenLine("Confirm master password: ");
    if (password !== confirm) {
      console.error("Error: Passwords do not match.");
      process.exit(1);
    }
  }

  const hash = await hashPassword(password);
  console.error("\nArgon2id hash generated. Copy into BLOCKCHEST_ADMIN_PASSWORD_HASH (never commit):");
  process.stdout.write(`${hash}\n`);
}

main().catch((err) => {
  console.error("Failed to generate Argon2id hash:", err instanceof Error ? err.message : err);
  process.exit(1);
});
