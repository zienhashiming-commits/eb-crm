// Re-runs only the final screenshot + mobile part against existing data.
const { chromium, devices } = require("playwright");
const BASE = "http://localhost:3000";
const SHOTS = process.env.SHOTS_DIR || __dirname + "/shots";
const ready = async (pg) => { await pg.waitForLoadState("networkidle"); await pg.locator("main h1").first().waitFor(); await pg.waitForTimeout(400); };
(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const login = async (page) => {
    await page.goto(BASE + "/login");
    await page.fill("#email", "admin@demo.my"); await page.fill("#password", "Demo12345678");
    await page.click("main button[type=submit]"); await page.waitForURL("**/dashboard");
  };
  const d = await (await browser.newContext({ viewport: { width: 1360, height: 860 }, deviceScaleFactor: 2 })).newPage();
  d.on("pageerror", (e) => errors.push(e.message));
  await login(d); await ready(d);
  await d.screenshot({ path: `${SHOTS}/04-dashboard.png` });
  await d.goto(BASE + "/companies"); await ready(d); await d.screenshot({ path: `${SHOTS}/02-companies.png` });
  const href = await d.locator("tbody a", { hasText: "Maju" }).getAttribute("href");
  await d.goto(BASE + href); await ready(d); await d.screenshot({ path: `${SHOTS}/03-company-detail.png`, fullPage: true });
  await d.goto(BASE + "/companies/new"); await ready(d); await d.screenshot({ path: `${SHOTS}/11-add-company.png`, fullPage: true });
  await d.goto(BASE + "/settings"); await ready(d); await d.screenshot({ path: `${SHOTS}/06-settings.png` });
  const lo = await (await browser.newContext({ viewport: { width: 1360, height: 860 }, deviceScaleFactor: 2 })).newPage();
  await lo.goto(BASE + "/login"); await ready(lo); await lo.screenshot({ path: `${SHOTS}/01-login.png` });

  const m = await (await browser.newContext({ ...devices["iPhone 13"] })).newPage();
  m.on("pageerror", (e) => errors.push(e.message));
  await login(m); await ready(m);
  await m.screenshot({ path: `${SHOTS}/07-mobile-dashboard.png` });
  await m.getByLabel("Open menu").click();
  await m.screenshot({ path: `${SHOTS}/08-mobile-menu.png` });
  await m.getByRole("dialog").getByRole("link", { name: "Companies", exact: true }).click();
  await m.waitForURL("**/companies"); await ready(m);
  if (await m.getByRole("dialog").count()) throw new Error("FAIL: menu did not close");
  console.log("PASS: mobile menu closes after navigating");
  await m.screenshot({ path: `${SHOTS}/09-mobile-companies.png` });
  await m.goto(BASE + href); await ready(m); await m.screenshot({ path: `${SHOTS}/10-mobile-company.png`, fullPage: true });
  if (errors.length) throw new Error("FAIL: browser errors: " + errors.join(" | "));
  console.log("PASS: no browser errors");
  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
