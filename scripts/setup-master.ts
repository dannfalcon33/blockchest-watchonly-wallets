import readline from "node:readline";
import dotenv from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient, ThemePreset } from "../src/generated/prisma/client";
import { hashPassword } from "../src/lib/auth/password";

dotenv.config({ path: ".env.local", quiet: true });
dotenv.config({ path: ".env", quiet: true });

function readFlag(flagName: string): string | undefined {
  const args = process.argv.slice(2);
  const idx = args.indexOf(flagName);
  if (idx !== -1 && args[idx + 1] && !args[idx + 1]?.startsWith("--")) {
    return args[idx + 1]?.trim();
  }
  return undefined;
}

function readVisibleLine(promptText: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stderr,
    });
    rl.question(promptText, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

function readHiddenLine(promptText: string): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY) {
      reject(new Error("Interactive terminal (TTY) required for password entry."));
      return;
    }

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
        resolve(value);
      } else if (char === "\u0003") {
        stdin.setRawMode?.(false);
        process.stderr.write("\n");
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
  const connectionString =
    process.env.DIRECT_URL || process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error("Missing DATABASE_URL / DIRECT_URL in .env.local or .env.");
  }

  const pool = new Pool({ connectionString });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

  try {
    const existing = await prisma.user.findUnique({
      where: { singletonKey: "MASTER" },
      select: { username: true, email: true },
    });

    if (existing) {
      console.log(
        `La cuenta maestra ya existe (${existing.username} / ${existing.email}). No se sobrescribió.`,
      );
      console.log(
        "Si necesitas cambiar la contraseña, usa `npm run auth:hash-password` + `npm run auth:reset-password -- --confirm`.",
      );
      return;
    }

    const username =
      readFlag("--username") || (await readVisibleLine("Usuario maestro (ej. Hulkermaster33): "));
    const emailRaw =
      readFlag("--email") || (await readVisibleLine("Correo maestro: "));
    const email = emailRaw.toLowerCase();

    if (!/^[a-zA-Z0-9._-]{3,32}$/.test(username)) {
      throw new Error("El usuario debe tener entre 3 y 32 caracteres (letras, números, ., _, -).");
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error("Ingresa un correo electrónico válido.");
    }

    const password = await readHiddenLine(
      "Crea tu contraseña maestra (mínimo 12 caracteres, no se verá al escribir): ",
    );
    if (password.length < 12) {
      throw new Error("La contraseña debe tener al menos 12 caracteres.");
    }

    const confirm = await readHiddenLine("Confirma tu contraseña maestra: ");
    if (password !== confirm) {
      throw new Error("Las contraseñas no coinciden.");
    }

    const passwordHash = await hashPassword(password);

    const created = await prisma.user.create({
      data: {
        singletonKey: "MASTER",
        username,
        email,
        passwordHash,
        settings: {
          create: {
            theme: ThemePreset.CRIMSON_PROTOCOL,
            baseCurrency: "USD",
          },
        },
      },
      select: { username: true, email: true },
    });

    console.log(`\nCuenta maestra creada correctamente en Neon: ${created.username} (${created.email})`);
    console.log("La contraseña se guardó únicamente como hash Argon2id.");
    console.log("\nSiguiente paso: ejecuta `npm run dev` y abre http://localhost:3000");
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((err) => {
  console.error("\nError:", err instanceof Error ? err.message : err);
  process.exit(1);
});
