const { chromium } = require("playwright");
const path = require("node:path"),
  fs = require("node:fs");
const url = "http://localhost:3881";
const dir = __dirname + "/screens/";
fs.mkdirSync(dir, { recursive: true });
const full = process.argv.includes("full");
const prior = process.argv.includes("resume")
  ? require("./browser-results.json")
  : { results: [], errors: [] };
const { results, errors } = prior;
(async () => {
  const browser = await chromium.launch({
    args: ["--disable-webgl"],
    executablePath: process.env.PS_BROWSER,
  });
  try {
    for (const role of ["owner", "munshi"]) {
      const context = await browser.newContext({
        bypassCSP: true,
        reducedMotion: "reduce",
        viewport: { width: 1440, height: 900 },
      });
      await context.route("**/*", (route) =>
        route.request().url().startsWith(url) ||
        route.request().url().startsWith("http://127.0.0.1:4881/")
          ? route.continue()
          : route.abort(),
      );
      const p = await context.newPage();
      p.setDefaultTimeout(60000);
      p.on("pageerror", (e) => {
        errors.push(e.message);
        console.log(e.message.slice(0, 180));
      });
      p.on("response", (r) => {
        if (r.status() >= 400) console.log(r.status(), r.url().split("?")[0]);
      });
      await p.goto(url + "/login", { timeout: 150000 });
      await p.waitForSelector(".station-auth-submit:enabled", {
        timeout: 60000,
      });
      async function snap(page, width, theme, axe = false) {
        const name = [page, width, theme].join("-");
        await p.evaluate(() => document.fonts.ready);
        if (page.endsWith("-operations"))
          await p
            .getByText("Loading saved station work…")
            .waitFor({ state: "hidden", timeout: 60000 });
        await p.waitForTimeout(90);
        const meta = await p.evaluate(() => ({
          overflow: document.documentElement.scrollWidth - innerWidth,
          theme: document.querySelector("[data-workspace-theme]")?.dataset
            .workspaceTheme,
          heading: document.querySelector("h1")?.innerText,
          js: performance
            .getEntriesByType("resource")
            .filter((e) => e.name.includes(".js"))
            .reduce((s, e) => s + e.transferSize, 0),
          oversized: [...document.querySelectorAll("main *")]
            .filter(
              (x) =>
                x.clientWidth &&
                x.scrollWidth > x.clientWidth + 3 &&
                getComputedStyle(x).overflowX === "visible",
            )
            .map((x) => x.className)
            .filter((x) => typeof x === "string")
            .slice(0, 8),
        }));
        if (meta.overflow || meta.theme !== theme) console.log(name, meta);
        await p.screenshot({
          path: dir + name + ".jpg",
          quality: 82,
          timeout: 60000,
          style: "nextjs-portal{visibility:hidden}",
        });
        if (axe) {
          if (!(await p.evaluate(() => !!window.axe)))
            await p.addScriptTag({
              path: require.resolve("axe-core/axe.min.js"),
            });
          meta.issues = await p.evaluate(async () =>
            (
              await window.axe.run({
                runOnly: [
                  "wcag2a",
                  "wcag2aa",
                  "wcag21a",
                  "wcag21aa",
                  "wcag22aa",
                ],
              })
            ).violations.map((v) => [
              v.id,
              v.nodes.length,
              v.nodes.slice(0, 5).map((n) => [n.target, n.failureSummary]),
            ]),
          );
        }
        const previous = results.findIndex((r) => r.name === name);
        if (previous >= 0) results.splice(previous, 1);
        results.push({ name, ...meta });
        fs.writeFileSync(
          __dirname + "/browser-results.json",
          JSON.stringify({ results, errors }, null, 2),
        );
      }
      if (role === "owner") {
        await snap("login", 1440, "light", full);
        if (full) {
          for (const [btn, name] of [
            ["Create an account", "signup"],
            ["Back to sign in", "signin"],
            ["Forgot password", "reset"],
            ["Back to sign in", "signin-again"],
          ]) {
            await p.getByRole("button", { name: btn }).click();
            await snap(name, 1440, "light");
          }
          await p.setViewportSize({ width: 320, height: 640 });
          await snap("login", 320, "light", true);
          await p.setViewportSize({ width: 1440, height: 900 });
        }
      }
      await p.locator("[name=email]").fill(role + "@example.test");
      await p.locator("[name=password]").fill("local-test-only");
      await p.locator(".station-auth-submit").click();
      await p
        .waitForSelector(".app-shell", { timeout: 100000 })
        .catch(async (e) => {
          console.log((await p.locator("body").innerText()).slice(0, 500));
          throw e;
        });
      await p.waitForTimeout(950);
      console.log(role, await p.locator("h1").first().innerText());
      const pages =
        role === "owner"
          ? [
              "overview",
              "stock",
              "credit",
              "deliveries",
              "shifts",
              "operations",
              "documents",
              "settings",
            ]
          : ["overview", "deliveries", "shifts", "credit", "operations"];
      for (const [w, h] of full
        ? [
            [1440, 900],
            [320, 640],
            [390, 844],
            [768, 1024],
            [1920, 1080],
            [1366, 768],
            [360, 800],
            [430, 932],
          ]
        : [
            [1440, 900],
            [320, 640],
          ]) {
        await p.setViewportSize({ width: w, height: h });
        for (const theme of full ? ["light", "dark"] : ["light"]) {
          await p.emulateMedia({ colorScheme: theme });
          await p
            .locator('[data-workspace-theme="' + theme + '"]')
            .first()
            .waitFor();
          for (const view of full ? pages : pages.slice(0, 3)) {
            if (
              results.some(
                (row) => row.name === [role + "-" + view, w, theme].join("-"),
              )
            )
              continue;
            await p.evaluate((view) => {
              history.pushState({}, "", "/app?view=" + view);
              window.dispatchEvent(new Event("popstate"));
              scrollTo(0, 0);
            }, view);
            await p.waitForSelector('[data-workspace-view="' + view + '"]');
            await snap(
              role + "-" + view,
              w,
              theme,
              full && [1440, 320].includes(w),
            );
          }
        }
        console.log(role, w);
      }
      await context.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
