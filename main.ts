// GRAVITY ISLES — Node 22+ entrypoint (TypeScript runs directly via type stripping).
//
//   node main.ts                         serve game/ on http://localhost:8080
//   node main.ts --port 8081             serve on another port
//   node main.ts build                   copy game/ + screenshots/ to out/, write out/dossier.json
//   MAKEFUN_OUTPUT_DIR=out node main.ts  the make.fun single-run build form
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, DossierError } from "./vendor/makefun-game.ts";
import type { DossierCaps } from "./vendor/makefun-game.ts";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const GAME_DIR = path.join(HERE, "game");
const SHOTS_DIR = path.join(HERE, "screenshots");
const OUT_DIR = path.join(HERE, "out");

const CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".wasm": "application/wasm",
  ".ts": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
};

// The bounty gate's caps: 160 KiB of dossier text, 4 screenshots of at most 256 KiB each,
// and the limits on the game tree itself.
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function build(): void {
  const out = process.env.MAKEFUN_OUTPUT_DIR
    ? path.resolve(process.env.MAKEFUN_OUTPUT_DIR)
    : OUT_DIR;

  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  fs.cpSync(GAME_DIR, path.join(out, "game"), { recursive: true });
  if (fs.existsSync(SHOTS_DIR)) {
    fs.cpSync(SHOTS_DIR, path.join(out, "screenshots"), { recursive: true });
  }

  try {
    const dossier = buildDossier(out, CAPS);
    fs.writeFileSync(path.join(out, "dossier.json"), dossier);
    console.log(`Built ${path.relative(HERE, out) || out}/`);
    console.log(`  game/        ${fs.readdirSync(path.join(out, "game")).join(", ")}`);
    console.log(`  screenshots/ ${fs.readdirSync(path.join(out, "screenshots")).join(", ")}`);
    console.log(`  dossier.json ${dossier.length.toLocaleString("en-US")} bytes`);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: no dossier.json written: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

function serve(port: number): void {
  const server = http.createServer((req, res) => {
    const method = req.method ?? "GET";
    if (method !== "GET" && method !== "HEAD") {
      res.writeHead(405, { Allow: "GET, HEAD" });
      res.end("method not allowed");
      return;
    }

    let pathname: string;
    try {
      pathname = decodeURIComponent((req.url ?? "/").split("?")[0] ?? "/");
    } catch {
      res.writeHead(400);
      res.end("bad request");
      return;
    }

    const relative = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
    let file = path.resolve(GAME_DIR, relative);
    if (file !== GAME_DIR && !file.startsWith(GAME_DIR + path.sep)) {
      res.writeHead(403);
      res.end("forbidden");
      return;
    }

    try {
      if (fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
    } catch {
      // The read below answers 404.
    }

    fs.readFile(file, (err, data) => {
      if (err) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("not found");
        return;
      }
      res.writeHead(200, {
        "Content-Type": CONTENT_TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      });
      if (method === "HEAD") res.end();
      else res.end(data);
    });
  });

  server.listen(port, "127.0.0.1", () => {
    console.log(`GRAVITY ISLES — http://localhost:${port}  (open in desktop Chrome)`);
  });
}

const args = process.argv.slice(2);
const portFlag = args.indexOf("--port");
const port = portFlag >= 0 ? Number(args[portFlag + 1]) || 8080 : Number(process.env.PORT) || 8080;

if (args.includes("build") || (process.env.MAKEFUN_OUTPUT_DIR && portFlag < 0)) {
  build();
} else if (portFlag >= 0 || args.length === 0) {
  serve(port);
} else {
  console.error(`Unknown argument: ${args.join(" ")}\nUse: node main.ts [--port 8081] | node main.ts build`);
  process.exitCode = 1;
}
