const { chromium } = require("playwright");
const fs = require("fs");
const BASE = "http://localhost:3000";
const SHOTS = process.env.SHOTS_DIR || __dirname + "/shots";
const keys = Object.fromEntries(fs.readFileSync(process.argv[2], "utf8").trim().split("\n").map((l) => l.split(/=(.*)/s).slice(0, 2)));
let n = 0;
const pass = (m) => console.log(`PASS ${++n}: ${m}`);
const expect = (cond, m) => { if (!cond) throw new Error("FAIL: " + m); pass(m); };

async function login(page, email, password = "Demo12345678") {
  await page.goto(BASE + "/login");
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.click("main button[type=submit]");
  await page.waitForLoadState("networkidle");
}

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 860 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  // 1. Not logged in -> redirected to login, keeping the destination
  await page.goto(BASE + "/companies");
  expect(page.url().includes("/login?next=%2Fcompanies"), "unauthenticated user is sent to login");
  await page.screenshot({ path: `${SHOTS}/01-login.png` });

  // 2. Wrong password
  await page.fill("#email", "admin@demo.my");
  await page.fill("#password", "wrongpassword1");
  await page.click("main button[type=submit]");
  await page.getByText("Incorrect email or password").waitFor();
  pass("wrong password shows a friendly error");

  // 3. Correct login returns to the page they wanted
  await page.fill("#password", "Demo12345678");
  await page.click("main button[type=submit]");
  await page.waitForURL("**/companies");
  pass("login redirects back to /companies");

  // 4. Dashboard
  await page.goto(BASE + "/dashboard");
  await page.getByRole("heading", { name: /Good (morning|afternoon|evening), Admin/ }).waitFor();
  pass("dashboard greets the admin");

  // 5. Create company with validation errors, then fix
  await page.goto(BASE + "/companies/new");
  await page.fill("#name", "Syarikat Maju Teknologi Sdn Bhd");
  await page.fill("#registration_no", "202001012345");
  await page.selectOption("#industry", "Manufacturing");
  await page.fill("#employee_count", "180");
  await page.selectOption("#status", "active_client");
  await page.selectOption("#lead_source", "Referral");
  await page.fill("#phone", "03-7890 1234");
  await page.fill("#email", "not-an-email");
  await page.fill("#website", "www.majutek.com.my");
  await page.fill("#address_line1", "Lot 12, Jalan Teknologi 3/5");
  await page.fill("#postcode", "4730");
  await page.fill("#city", "Petaling Jaya");
  await page.selectOption("#state", "Selangor");
  await page.click("main button[type=submit]");
  await page.getByText("Postcode must be 5 digits").waitFor();
  await page.getByText("Enter a valid email address").waitFor();
  pass("form validation catches bad postcode and email");
  await page.fill("#email", "hr@majutek.com.my");
  await page.fill("#postcode", "47301");
  await page.fill("#notes", "Renewal of GHS due soon. Incumbent insurer quoted 12% increase.");
  await page.click("main button[type=submit]");
  await page.waitForURL(/\/companies\/[0-9a-f-]{36}$/);
  const companyUrl = page.url();
  await page.getByRole("heading", { name: "Syarikat Maju Teknologi Sdn Bhd" }).waitFor();
  pass("company created and detail page shown");

  // 6. Duplicate SSM number is rejected
  await page.goto(BASE + "/companies/new");
  await page.fill("#name", "Duplicate Co");
  await page.fill("#registration_no", "202001012345");
  await page.click("main button[type=submit]");
  await page.getByText("A company with this SSM number already exists").waitFor();
  pass("duplicate SSM number is rejected");

  // 7. Add contacts
  for (const c of [
    { name: "Puan Nurul Aina", title: "HR Manager", dept: "Human Resources", mobile: "012-345 6789", email: "nurul@majutek.com.my", primary: true },
    { name: "Mr. Tan Wei Ming", title: "Finance Director", dept: "Finance", mobile: "016-222 3344", email: "weiming@majutek.com.my", dm: true },
  ]) {
    await page.goto(companyUrl + "/contacts/new");
    await page.fill("#full_name", c.name);
    await page.fill("#job_title", c.title);
    await page.fill("#department", c.dept);
    await page.fill("#mobile", c.mobile);
    await page.fill("#email", c.email);
    await page.selectOption("#preferred_channel", "whatsapp");
    if (c.primary) await page.check("input[name=is_primary]");
    if (c.dm) await page.check("input[name=is_decision_maker]");
    await page.click("main button[type=submit]");
    await page.waitForURL(companyUrl + "#contacts");
  }
  await page.getByText("Puan Nurul Aina").waitFor();
  const wa = await page.getByLabel("WhatsApp Puan Nurul Aina").getAttribute("href");
  expect(wa === "https://wa.me/60123456789", "WhatsApp link uses Malaysian number format");
  await page.screenshot({ path: `${SHOTS}/03-company-detail.png`, fullPage: true });

  // 8. Edit company
  await page.goto(companyUrl + "/edit");
  await page.fill("#employee_count", "195");
  await page.click("main button[type=submit]");
  await page.waitForURL(companyUrl);
  await page.getByText("195").first().waitFor();
  pass("company edited");

  // 9. More companies for the list
  for (const [name, st, ind, status] of [
    ["Kedai Runcit Mesra Enterprise", "Johor", "Retail & Wholesale", "prospect"],
    ["Pelangi Logistik Sdn Bhd", "Pulau Pinang", "Logistics & Transportation", "prospect"],
  ]) {
    await page.goto(BASE + "/companies/new");
    await page.fill("#name", name);
    await page.selectOption("#state", st);
    await page.selectOption("#industry", ind);
    await page.selectOption("#status", status);
    await page.click("main button[type=submit]");
    await page.waitForURL(/\/companies\/[0-9a-f-]{36}$/);
  }
  await page.goto(BASE + "/companies");
  await page.screenshot({ path: `${SHOTS}/02-companies.png` });
  await page.goto(BASE + "/companies?q=pelangi");
  expect((await page.locator("tbody tr").count()) === 1, "search finds one company");
  await page.goto(BASE + "/companies?status=prospect");
  expect((await page.locator("tbody tr").count()) === 2, "status filter works");
  await page.goto(BASE + "/contacts?q=finance");
  await page.getByText("Mr. Tan Wei Ming").waitFor();
  pass("contacts directory search works");

  // 10. Agent: pending first, then approved
  const actx = await browser.newContext({ viewport: { width: 1360, height: 860 } });
  const apage = await actx.newPage();
  await login(apage, "agent@demo.my");
  expect(apage.url().endsWith("/pending"), "unapproved agent sees 'awaiting approval'");
  await apage.screenshot({ path: `${SHOTS}/05-pending.png` });
  await apage.goto(BASE + "/companies");
  expect(apage.url().endsWith("/pending"), "unapproved agent cannot open companies");

  await page.goto(BASE + "/settings");
  await page.getByText("Needs approval").waitFor();
  const row = page.locator("li", { hasText: "agent@demo.my" });
  await row.locator("select[name=role]").selectOption("agent");
  await row.getByRole("button", { name: "Save" }).click();
  await row.getByText("Saved").waitFor();
  pass("admin approves agent from Team & settings");
  await page.screenshot({ path: `${SHOTS}/06-settings.png`, fullPage: true });

  // Admin cannot demote themselves (last admin)
  const me = page.locator("li", { hasText: "admin@demo.my" });
  await me.locator("select[name=role]").selectOption("viewer");
  await me.getByRole("button", { name: "Save" }).click();
  await me.getByText("You can't remove the last admin.").waitFor();
  pass("last admin cannot be demoted from the UI");

  await apage.goto(BASE + "/companies");
  expect(apage.url().endsWith("/companies"), "approved agent can open companies");
  await apage.getByText("No companies yet").waitFor();
  pass("agent cannot see the admin's companies");
  const r = await apage.goto(companyUrl);
  await apage.getByText("This record doesn't exist, or you don't have access to it.").waitFor();
  pass("agent gets 'not found' when opening another agent's company by URL");
  expect((await apage.locator("a[href='/settings']").count()) === 0, "agent has no admin menu");
  await apage.goto(BASE + "/settings");
  await apage.waitForURL("**/dashboard", { timeout: 10000 });
  pass("agent is redirected away from settings");
  await apage.goto(BASE + "/companies/new");
  await apage.fill("#name", "Agent Own Company Sdn Bhd");
  await apage.click("main button[type=submit]");
  await apage.waitForURL(/\/companies\/[0-9a-f-]{36}$/);
  await apage.getByRole("link", { name: "Edit" }).waitFor();
  pass("agent creates and can edit their own company");
  expect((await apage.getByRole("button", { name: "Delete" }).count()) === 0, "agent has no delete button for companies");

  // 11. Password reset via email link (token_hash flow)
  const gen = await fetch("http://127.0.0.1:54321/auth/v1/admin/generate_link", {
    method: "POST",
    headers: { apikey: keys.SERVICE_KEY, Authorization: `Bearer ${keys.SERVICE_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ type: "recovery", email: "agent@demo.my" }),
  }).then((x) => x.json());
  const rctx = await browser.newContext();
  const rpage = await rctx.newPage();
  await rpage.goto(`${BASE}/auth/confirm?token_hash=${gen.hashed_token}&type=recovery&next=/set-password`);
  expect(rpage.url().endsWith("/set-password"), "reset link signs the user in and opens Set password");
  await rpage.fill("#password", "short");
  await rpage.fill("#confirm", "short");
  await rpage.click("main button[type=submit]");
  await rpage.getByText("Use at least 10 characters").waitFor();
  pass("weak password rejected");
  await rpage.fill("#password", "NewPassword2026");
  await rpage.fill("#confirm", "NewPassword2026");
  await rpage.click("main button[type=submit]");
  await rpage.getByText("Password updated.").waitFor();
  pass("password updated");
  const r2 = await (await browser.newContext()).newPage();
  await r2.goto(`${BASE}/auth/confirm?token_hash=${gen.hashed_token}&type=recovery&next=/set-password`);
  expect(r2.url().includes("/login?error=link"), "used reset link cannot be reused");
  await r2.getByText("That link is invalid or has expired").waitFor();
  pass("expired link shows a friendly message");
  const lctx = await browser.newContext();
  const lpage = await lctx.newPage();
  await login(lpage, "agent@demo.my", "NewPassword2026");
  expect(lpage.url().endsWith("/dashboard"), "agent logs in with the new password");

  // 12. Open-redirect protection
  await lctx.clearCookies();
  await lpage.goto(BASE + "/login?next=//evil.example.com");
  await lpage.fill("#email", "agent@demo.my");
  await lpage.fill("#password", "NewPassword2026");
  await lpage.click("main button[type=submit]");
  await lpage.waitForLoadState("networkidle");
  expect(lpage.url().startsWith(BASE + "/dashboard"), "login ignores redirects to other websites");

  // 13. The agent's old browser session was ended by the password change:
  //     saving a form there must lead cleanly to the login page (no crash).
  await apage.goto(BASE + "/account");
  await apage.waitForURL("**/login**");
  pass("session ended by password change: page visit goes to login");
  await lpage.goto(BASE + "/account");
  await lctx.clearCookies(); // simulate the session expiring while the page is open
  await lpage.fill("#full_name", "Aisyah R.");
  await lpage.click("main button[type=submit] >> nth=0");
  await lpage.waitForURL("**/login**");
  pass("saving a form after the session expired goes cleanly to login");

  // 14. Sign out
  await login(lpage, "agent@demo.my", "NewPassword2026");
  await lpage.getByRole("button", { name: "Sign out" }).click();
  await lpage.waitForURL("**/login");
  await lpage.goto(BASE + "/dashboard");
  expect(lpage.url().includes("/login"), "signed-out user cannot reach the dashboard");

  // 14. Admin deletes a company (with confirmation)
  await page.goto(BASE + "/companies?q=kedai");
  await page.locator("tbody a").first().click();
  await page.waitForURL(/\/companies\/[0-9a-f-]{36}$/);
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Delete" }).click();
  await page.waitForURL("**/companies");
  await page.goto(BASE + "/companies?q=kedai");
  await page.getByText("No companies match your search").waitFor();
  pass("admin deletes a company after confirming");

  // Screenshots: dashboard desktop + mobile
  await page.goto(BASE + "/dashboard");
  await page.screenshot({ path: `${SHOTS}/04-dashboard.png` });
  const mctx = await browser.newContext({ ...require("playwright").devices["iPhone 13"] });
  const mpage = await mctx.newPage();
  await login(mpage, "admin@demo.my");
  await mpage.screenshot({ path: `${SHOTS}/07-mobile-dashboard.png` });
  await mpage.getByLabel("Open menu").click();
  await mpage.screenshot({ path: `${SHOTS}/08-mobile-menu.png` });
  await mpage.getByRole("dialog").getByRole("link", { name: "Companies", exact: true }).click();
  await mpage.waitForURL("**/companies");
  expect(!(await mpage.getByRole("dialog").isVisible().catch(() => false)), "mobile menu closes after navigating");
  await mpage.screenshot({ path: `${SHOTS}/09-mobile-companies.png` });
  await mpage.goto(companyUrl);
  await mpage.screenshot({ path: `${SHOTS}/10-mobile-company.png`, fullPage: true });

  const realErrors = errors.filter((e) => !/Download the React DevTools|favicon/.test(e));
  expect(realErrors.length === 0, "no browser errors (" + realErrors.join(" | ") + ")");
  console.log(`\nALL ${n} END-TO-END CHECKS PASSED`);
  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
