import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Extensionless paths without a trailing slash (e.g. "/features", "/ar").
function needsSlash(pathname) {
  if (pathname.endsWith("/")) return false;
  if (/^\/(@|_|node_modules\/|src\/)/.test(pathname)) return false;
  return !pathname.split("/").pop().includes(".");
}

function findPages(dir, base = "") {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (!entry.isDirectory()) return [];
    const route = `${base}/${entry.name}`;
    const nested = findPages(path.join(dir, entry.name), route);
    return fs.existsSync(path.join(dir, entry.name, "index.html")) ? [route, ...nested] : nested;
  });
}

// Astro leaves trailing-slash handling of prerendered pages to the host. Cloudflare's built-in
// handling answers with temporary 307s, so emit explicit permanent redirects in `_redirects`.
export default function trailingSlash() {
  return {
    name: "trailing-slash-redirects",
    hooks: {
      "astro:config:setup": ({ updateConfig }) => {
        updateConfig({
          vite: {
            plugins: [
              {
                name: "trailing-slash-dev-redirect",
                enforce: "post",
                configureServer(server) {
                  // Astro unshifts a middleware that answers these paths with a 404 warning page;
                  // unshifting after it (post hook of a post plugin) puts the redirect in front.
                  return () => {
                    server.middlewares.stack.unshift({
                      route: "",
                      handle(req, res, next) {
                        if (req.method !== "GET" && req.method !== "HEAD") return next();
                        const url = new URL(req.url ?? "/", "http://localhost");
                        if (!needsSlash(url.pathname)) return next();
                        res.statusCode = 301;
                        res.setHeader("Location", `${url.pathname}/${url.search}`);
                        res.end();
                      },
                    });
                  };
                },
              },
            ],
          },
        });
      },
      "astro:build:done": ({ dir }) => {
        const outDir = fileURLToPath(dir);
        const file = path.join(outDir, "_redirects");
        const existing = fs.existsSync(file) ? fs.readFileSync(file, "utf8").trimEnd() + "\n" : "";
        const rules = ["/index.html / 301"];
        for (const route of findPages(outDir).sort()) {
          rules.push(`${route} ${route}/ 301`, `${route}/index.html ${route}/ 301`);
        }

        // Redirect non-target locale URLs for language-specific guides to that locale's home page.
        const guidesPath = path.join(process.cwd(), "src/data/guides.json");
        if (fs.existsSync(guidesPath)) {
          const allLocales = ["en", "ar", "fr", "id", "ur", "de", "tr"];
          const guides = JSON.parse(fs.readFileSync(guidesPath, "utf8"));
          for (const g of Object.values(guides)) {
            if (!Array.isArray(g.locales)) continue;
            const slug = g.path.replace(/^\/|\/$/g, "");
            for (const loc of allLocales) {
              if (g.locales.includes(loc)) continue;
              const prefix = loc === "en" ? "" : `/${loc}`;
              const target = loc === "en" ? "/" : `/${loc}/`;
              rules.push(`${prefix}/${slug} ${target} 301`, `${prefix}/${slug}/ ${target} 301`);
            }
          }
        }

        fs.writeFileSync(file, existing + rules.join("\n") + "\n");
      },
    },
  };
}
