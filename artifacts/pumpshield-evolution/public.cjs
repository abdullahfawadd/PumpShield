const { chromium } = require("playwright");
const fs = require("node:fs");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.PS_BROWSER,
  });
  try {
    const page = await browser.newPage({ reducedMotion: "reduce" });
    const results = [];
    await page.route("**/api/tracking", (r) =>
      r.fulfill({
        json: {
          vehicle: "TEST 010",
          depot: "Synthetic depot",
          station: "Test station",
          expires_at: new Date(Date.now() + 1800000).toISOString(),
        },
      }),
    );
    await page.route("**/*", (r) =>
      r.request().url().startsWith("http://localhost:3881/")
        ? r.fallback()
        : r.abort(),
    );
    for (const [name, route] of Object.entries({
      offline: "/offline",
      recovery: "/offline/recovery",
      password: "/auth/password",
      missing: "/track/invalid",
      driver: "/track/" + "a".repeat(64),
      login: "/login",
    })) {
      await page.goto("http://localhost:3881" + route, { timeout: 120000 });
      await page.waitForTimeout(1200);
      await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
      for (const [width, height, colorScheme] of [
        [390, 844, "dark"],
        [1366, 768, "light"],
        [320, 640, "light"],
      ]) {
        await page.setViewportSize({ width, height });
        await page.emulateMedia({ colorScheme });
        await page.waitForTimeout(300);
        const file = name + "-" + width + "-" + colorScheme;
        await page.screenshot({
          path: __dirname + "/screens/" + file + ".jpg",
          style: "nextjs-portal{visibility:hidden}",
          timeout: 60000,
        });
        const check = await page.evaluate(async () => ({
          overflow: document.documentElement.scrollWidth - innerWidth,
          issues: (
            await axe.run({
              runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
            })
          ).violations.map((v) => [
            v.id,
            v.nodes.slice(0, 3).map((n) => [n.target, n.failureSummary]),
          ]),
        }));
        results.push({ file, ...check });
        console.log(file, check);
        fs.writeFileSync(
          __dirname + "/public-results.json",
          JSON.stringify(results, null, 2),
        );
      }
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
