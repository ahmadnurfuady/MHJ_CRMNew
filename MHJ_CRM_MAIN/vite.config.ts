import { fileURLToPath, URL } from "node:url";
import { readdirSync, readFileSync, watch } from "node:fs";
import { join, relative } from "node:path";

import { defineConfig, loadEnv } from "vite";
import vue from "@vitejs/plugin-vue";
import vueDevTools from "vite-plugin-vue-devtools";

type PostCssDeclaration = {
  prop: string;
  value: string;
  parent?: { selector?: string };
};

const iconSelectorPattern =
  /(?:\.|#)(?:fa\b|fa-|fas\b|far\b|fab\b|icon\b|icon-|icofont\b|icofont-|solar-icon\b|mhj-icon\b|spinner\b|loader\b)|::?(?:before|after)|\bsvg\b/i;

const mhjIconVirtualId = "virtual:mhj-icon-markup";
const resolvedMhjIconVirtualId = `\0${mhjIconVirtualId}`;
const mhjIconRoot = fileURLToPath(new URL("./public/icons/mhj", import.meta.url));

function collectMhjIconMarkup(directory: string): Record<string, string> {
  const icons: Record<string, string> = {};

  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const absolutePath = join(directory, entry.name);
    if (entry.isDirectory()) {
      Object.assign(icons, collectMhjIconMarkup(absolutePath));
      continue;
    }
    if (!entry.isFile() || !entry.name.toLowerCase().endsWith(".svg")) continue;

    const publicPath = `/icons/mhj/${relative(mhjIconRoot, absolutePath).replaceAll("\\", "/")}`;
    icons[publicPath] = readFileSync(absolutePath, "utf8");
  }

  return icons;
}

const inlineMhjIconsPlugin = {
  name: "mhj-inline-icons",
  resolveId(id: string) {
    return id === mhjIconVirtualId ? resolvedMhjIconVirtualId : undefined;
  },
  load(id: string) {
    if (id !== resolvedMhjIconVirtualId) return undefined;
    return `export default ${JSON.stringify(collectMhjIconMarkup(mhjIconRoot))};`;
  },
  configureServer(server: {
    moduleGraph: { getModuleById: (id: string) => unknown; invalidateModule: (mod: unknown) => void };
    ws: { send: (payload: { type: string }) => void };
  }) {
    // Re-scan ikon MHJ saat ada file SVG baru/berubah agar ikon inline
    // langsung aktif tanpa perlu restart dev server.
    watch(mhjIconRoot, { recursive: true }, (_event, filename) => {
      if (!filename || !filename.toLowerCase().endsWith(".svg")) return;
      const mod = server.moduleGraph.getModuleById(resolvedMhjIconVirtualId);
      if (mod) server.moduleGraph.invalidateModule(mod);
      server.ws.send({ type: "full-reload" });
    });
  },
};

/** Menambahkan offset aksesibilitas pada setiap deklarasi ukuran teks hasil build. */
const globalFontSizeOffsetPlugin = {
  postcssPlugin: "mhj-global-font-size-offset",
  Declaration(declaration: PostCssDeclaration) {
    if (declaration.prop.toLowerCase() !== "font-size") return;

    const value = declaration.value.trim();
    const selector = declaration.parent?.selector ?? "";
    if (
      !value ||
      value === "0" ||
      value.includes("--app-font-size-offset") ||
      iconSelectorPattern.test(selector) ||
      /^(?:inherit|initial|unset|revert|revert-layer|medium|xx-small|x-small|small|large|x-large|xx-large|xxx-large|smaller|larger)$/i.test(value) ||
      !/(?:\d|(?:calc|clamp|min|max|var)\()/i.test(value)
    ) {
      return;
    }

    declaration.value = `calc(${value} + var(--app-font-size-offset, 2px))`;
  },
};

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  // White-label: judul tab dari env (.env / .env.idm)
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const appTitle = `${env.VITE_APP_NAME || "MHJ CRM"} - ${env.VITE_COMPANY_NAME || "PT. Mulya Husada Jaya"}`;
  const brandHtmlPlugin = {
    name: "brand-html",
    transformIndexHtml: (html: string) => {
      let out = html.replace(/%APP_TITLE%/g, appTitle);
      // Favicon klien: public/images/<VITE_BRAND_LOGO_DIR>/favicon.png & favicon.ico
      const logoDir = env.VITE_BRAND_LOGO_DIR;
      if (logoDir && logoDir !== "logo") {
        out = out
          .replace('href="/images/favicon.png"', `href="/images/${logoDir}/favicon.png"`)
          .replace('href="/favicon.ico"', `href="/images/${logoDir}/favicon.ico"`);
      }
      return out;
    },
  };
  return {
  base: "/",
  // devtools hanya saat dev, tidak ikut build production
  plugins: [brandHtmlPlugin, inlineMhjIconsPlugin, vue(), ...(command === "serve" ? [vueDevTools()] : [])],
  resolve: {
    extensions: ['.ts', '.vue', '.js', '.mjs', '.tsx', '.jsx', '.json'],
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  optimizeDeps: {
    esbuildOptions: {
      define: {
        global: "globalThis",
      },
    },
  },
  css: {
    postcss: {
      plugins: [globalFontSizeOffsetPlugin],
    },
  },
  build: {
    sourcemap: false,
    reportCompressedSize: false,
    chunkSizeWarningLimit: 3000,
  },
  };
});
