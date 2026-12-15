const { chromium } = require("playwright"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const site = "http://localhost:3881",
  log = process.argv.includes("resume-munshi")
    ? require("./interactions.json").filter(([role]) => role === "owner")
    : [];
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.PS_BROWSER,
  });
  try {
    for (const role of ["owner", "munshi"]) {
      if (role === "owner" && process.argv.includes("resume-munshi")) continue;
      const ctx = await browser.newContext({
        bypassCSP: true,
        viewport: { width: 1366, height: 768 },
      });
      await ctx.route("**/*", (r) =>
        [site, "http://127.0.0.1:4881"].includes(
          new URL(r.request().url()).origin,
        )
          ? r.continue()
          : r.abort(),
      );
      const p = await ctx.newPage();
      p.setDefaultTimeout(90000);
      const el = (s) => p.locator(s).first(),
        btn = (name) => p.getByRole("button", { name, exact: true }).first();
      const nav = async (v) => {
        await el('.sidebar [data-module="' + v + '"]').click();
        await el('[data-workspace-view="' + v + '"]').waitFor();
      };
      const shot = async (n) => {
        await p.waitForTimeout(450);
        await p.screenshot({
          path: __dirname + "/screens/" + role + "-" + n + ".jpg",
          style: "nextjs-portal{visibility:hidden}",
          animations: "disabled",
        });
      };
      const test = async (title, cb) => {
        try {
          await cb();
          log.push([role, title, "pass"]);
        } catch (e) {
          log.push([role, title, e.message.slice(0, 240)]);
          await shot("failure-" + log.length);
          await p.keyboard.press("Escape");
        }
        console.log(log.at(-1));
        fs.writeFileSync(
          __dirname + "/interactions.json",
          JSON.stringify(log, null, 2),
        );
      };
      await p.goto(site + "/login", {
        waitUntil: "domcontentloaded",
        timeout: 150000,
      });
      await el(".station-auth-submit:enabled").waitFor();
      await el(".station-auth-submit").click();
      assert(await el("input:invalid").count());
      await el("[name=email]").fill(role + "@example.test");
      await el("[name=password]").fill("synthetic-only");
      await el(".station-auth-submit").click();
      await el(".app-shell").waitFor({ timeout: 90000 });
      await p.waitForTimeout(1200);
      await test("Keyboard navigation and history", async () => {
        const target = el(".sidebar [data-module=shifts]");
        await target.focus();
        await p.keyboard.press("Enter");
        await el("[data-workspace-view=shifts]").waitFor();
        await p.goBack();
        await el("[data-workspace-view=overview]").waitFor();
        await p.goForward();
        await el("[data-workspace-view=shifts]").waitFor();
        await p.reload();
        await el("[data-workspace-view=shifts]").waitFor();
      });
      await test("Filtered open shift remains actionable", async () => {
        await nav("shifts");
        await el(".shift-register-toolbar select").selectOption("verified");
        assert.equal(await btn("Close shift").count(), 1);
        await btn("Close shift").click();
        await el("[role=dialog]").waitFor();
        await shot("close-shift");
        await p.keyboard.press("Escape");
        await el("[role=dialog]").waitFor({ state: "hidden" });
      });
      await test("Delivery search and empty state", async () => {
        await nav("deliveries");
        const search = el(".delivery-search input");
        await search.fill("unavailable");
        await shot("delivery-empty");
        assert(!(await p.locator("main").innerText()).includes("ISB 4060"));
        await search.fill("");
      });
      if (role === "owner") {
        await test("New delivery form and required fields", async () => {
          await btn("New delivery").click();
          await el("[role=dialog]").waitFor();
          await shot("dispatch");
          assert((await p.locator("[role=dialog] :invalid").count()) > 0);
          await p.keyboard.press("Escape");
        });
        await test("Account match and mask", async () => {
          await nav("credit");
          await el(".account-finder input").fill("not found");
          assert.equal(await p.locator(".account-comparison").count(), 0);
          await el(".account-finder input").fill("TEST 100");
          await el(".account-comparison").waitFor();
          await el(".workspace-privacy-button").click();
          assert(
            !(await el(".account-comparison").innerText()).includes("312,000"),
          );
          await el(".workspace-privacy-button").click();
        });
        await test("Document filters and PDF", async () => {
          await nav("documents");
          await el('[aria-label="Search documents"]').fill("unavailable");
          await p.getByText("No matching documents").waitFor();
          await btn("Clear filters").click();
          await el(".document-list a").click();
          await el("[role=dialog]").waitFor();
          await el(".record-preview-report").waitFor({ timeout: 90000 });
          await shot("claim");
          const res = await ctx.request.get(
            site + "/api/documents/claim/00000000-0000-4000-8000-000000000042",
          );
          assert.equal((await res.body()).subarray(0, 4).toString(), "%PDF");
          await p.keyboard.press("Escape");
        });
      } else {
        await test("Arrival detail", async () => {
          await nav("overview");
          await el(".field-arrivals button").click();
          await el("[role=dialog]").waitFor();
          await shot("arrival");
          await p.keyboard.press("Escape");
        });
        await test("Vehicle pass validation", async () => {
          await nav("credit");
          await btn("New parchi").click();
          await el('[aria-label="Vehicle pass code"]').fill("invalid");
          await btn("Check vehicle").click();
          await shot("pass");
          assert(await el("[role=alert]").count());
          await p.keyboard.press("Escape");
        });
      }
      if (role === "munshi") {
        await test("Late context response cannot undo offline mode", async () => {
          try {
            await p.evaluate(() => {
              const request = window.fetch;
              window.fetch = async (...args) => {
                const result = await request(...args);
                if (
                  args[0] === "/api/field" &&
                  JSON.parse(args[1].body).op === "context"
                ) {
                  window.fetch = request;
                  await new Promise((release) => {
                    window.releaseContext = release;
                  });
                }
                return result;
              };
              window.dispatchEvent(new Event("focus"));
            });
            await p.waitForFunction(() => !!window.releaseContext, null, {
              timeout: 12000,
            });
            await ctx.setOffline(true);
            const offline = el('[aria-label^="Offline."]');
            await offline.waitFor();
            await p.evaluate(() => window.releaseContext());
            await p.waitForTimeout(800);
            assert(await offline.isVisible());
          } finally {
            await ctx.setOffline(false);
          }
        });
        for (const matching of [false, true]) {
          await test(
            matching
              ? "Retain eligible nozzle after reconnect"
              : "Block changed grade after reconnect",
            async () => {
              await p.goto(site + "/app?view=credit");
              await btn("New parchi").click();
              await ctx.setOffline(true);
              try {
                await el('[aria-label="Vehicle pass code"]').fill(
                  "00000000-0000-4000-8000-000000000081",
                );
                await btn("Use for draft").click();
                const select = el('select[name="nozzle_id"]');
                await select.selectOption({ index: matching ? 1 : 2 });
                const picked = await select.inputValue();
                await el('input[name="liters"]').fill("8");
                await p.route("**/api/field", (r) =>
                  r.request().postDataJSON().op === "vehicle_lookup"
                    ? r.fulfill({
                        json: {
                          registration: "TEST 100",
                          grade: "MS",
                          max_liters: 60,
                          account: "Test Logistics",
                        },
                      })
                    : r.fallback(),
                );
                await ctx.setOffline(false);
                await btn("Check vehicle").click();
                await el(".matched-vehicle").waitFor();
                await shot(matching ? "vehicle-match" : "nozzle-mismatch");
                assert.equal(await select.inputValue(), picked);
                assert.equal(
                  await el('input[name="liters"]').inputValue(),
                  "8",
                );
                if (!matching) {
                  assert(
                    await el(".fill-entry button[type=submit]").isDisabled(),
                  );
                  assert(await el('input[name="liters"]').isDisabled());
                  p.once("dialog", (d) => d.dismiss());
                  await select.selectOption({ label: "Bay 1 · Petrol (MS)" });
                  assert.equal(await select.inputValue(), picked);
                  p.once("dialog", (d) => d.accept());
                  await select.selectOption({ label: "Bay 1 · Petrol (MS)" });
                  assert.equal(
                    await el('input[name="liters"]').inputValue(),
                    "",
                  );
                } else assert(await el('input[name="liters"]').isEnabled());
                await btn("Use a different pass").click();
                assert.equal(
                  await el('[aria-label="Vehicle pass code"]').inputValue(),
                  "",
                );
                await p.keyboard.press("Escape");
              } finally {
                await ctx.setOffline(false);
                await p.unroute("**/api/field");
              }
            },
          );
        }
      }
      await test("Work tabs and creation dialog", async () => {
        await nav("operations");
        const tabs = p.locator(".ops-tabs button");
        for (let i = 0; i < (await tabs.count()); i++) {
          await tabs.nth(i).click();
          assert.equal(await tabs.nth(i).getAttribute("aria-pressed"), "true");
        }
        await el(".ops-heading button").click();
        await el("[role=dialog]").waitFor();
        await shot("handover");
        await p.keyboard.press("Escape");
      });
      await test("Mobile drawer focus return", async () => {
        await p.setViewportSize({ width: 320, height: 640 });
        await btn("Open navigation").click();
        await el("[role=dialog]").waitFor();
        await shot("drawer");
        await p.keyboard.press("Escape");
        await p.waitForTimeout(500);
        assert(
          await btn("Open navigation").evaluate(
            (b) => b === document.activeElement,
          ),
        );
      });
      await test("Offline and reconnect", async () => {
        await ctx.setOffline(true);
        await el('[aria-label^="Offline."]').waitFor();
        await shot("offline");
        await ctx.setOffline(false);
        await el('[aria-label^="Offline."]').waitFor({ state: "hidden" });
      });
      await test("Dark mobile form", async () => {
        await p.emulateMedia({ colorScheme: "dark" });
        await p.goto(site + "/app?view=shifts");
        await el(".shift-register").waitFor();
        await btn("Close shift").click();
        await el("[role=dialog]").waitFor();
        await shot("shift-mobile-dark");
        assert(
          await el("[role=dialog]").evaluate(
            (e) => e.scrollWidth <= e.clientWidth + 1,
          ),
        );
        await p.keyboard.press("Escape");
      });
      await ctx.close();
    }
    if (log.some(([, , status]) => status !== "pass")) process.exitCode = 1;
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
