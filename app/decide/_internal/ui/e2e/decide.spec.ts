// The production build, in a stand-in chat (see src/harness).

import { expect, test, type FrameLocator, type Page } from "@playwright/test";

async function open(page: Page, query = ""): Promise<FrameLocator> {
  await page.goto(`/harness.html?${query}`);
  const app = page.frameLocator("[data-testid=app]");
  await expect(app.getByRole("heading", { level: 1 })).toBeVisible();
  return app;
}
const heading = (app: FrameLocator) => app.getByRole("heading", { level: 1 });
const button = (app: FrameLocator, name: string | RegExp) =>
  app.getByRole("button", { name, exact: typeof name === "string" });
const color = (el: HTMLElement) => getComputedStyle(el).backgroundColor;
const messages = (page: Page) => page.getByTestId("message");

test("a whole session arrives as one message", async ({ page }) => {
  const app = await open(page);
  await expect(heading(app)).toHaveText("Which flight home?");

  await app.getByRole("textbox").fill("window seat");
  await button(app, /Saturday morning/).click();
  await expect(page.getByTestId("context")).toContainText("Context: window seat");

  await expect(heading(app)).toHaveText("What should I pack for you?");
  await button(app, /Suit/).click();
  await button(app, /Running shoes/).click();
  await button(app, "Answer").click();

  await app.getByRole("textbox").fill("Landing at 11:40!");
  await app.getByRole("textbox").press("Enter");
  await expect(heading(app)).toHaveText("Sending…");
  await expect(messages(page)).toHaveCount(0);

  await expect(heading(app)).toHaveText("Sent");
  await expect(messages(page)).toHaveCount(1);
  await expect(messages(page)).toHaveText(
    /Saturday morning\s+Context: window seat[\s\S]+Running shoes, Suit[\s\S]+Landing at 11:40!/,
  );
});

test("undo holds the message, and a later change sends only the change", async ({ page }) => {
  const app = await open(page, "fixture=single");
  await button(app, /Yes/).click();
  await button(app, "Undo").click();
  await expect(heading(app)).toHaveText("Ship it now?");
  await page.waitForTimeout(2500);
  await expect(messages(page)).toHaveCount(0);

  await button(app, /Wait for Monday/).click();
  await expect(messages(page)).toHaveCount(1);
  await button(app, "Change an answer").click();
  await button(app, /Ship it now/).click();
  await button(app, /Yes/).click();
  await expect(messages(page)).toHaveCount(2);
  await expect(messages(page).last()).toHaveText(/^Changed: Deploy\s+Ship it now\?\s+Yes$/);
});

test("later goes to the end, and the last one can be skipped", async ({ page }) => {
  const app = await open(page);
  await button(app, "Later").click();
  await expect(heading(app)).toHaveText("What should I pack for you?");
  await button(app, /Laptop/).click();
  await button(app, "Answer").click();
  await app.getByRole("textbox").fill("Hi");
  await button(app, "Answer").click();
  await expect(heading(app)).toHaveText("Which flight home?");
  await button(app, "Skip this and send").click();
  await expect(messages(page)).toContainText("Skipped (1)");
});

test("the keyboard answers, and typing a digit does not", async ({ page }) => {
  const app = await open(page, "fixture=newsletters");
  await heading(app).click();
  await page.keyboard.press("2");
  await expect(heading(app)).toHaveText("The Hustle");
  await page.keyboard.press("1");
  await page.keyboard.press("ArrowLeft");
  await expect(heading(app)).toHaveText("The Hustle");
  await expect(button(app, /Keep/)).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("ArrowRight");
  await expect(heading(app)).toHaveText("Stratechery");
  await app.getByRole("textbox").pressSequentially("2 a week is too many");
  await expect(heading(app)).toHaveText("Stratechery");
});

test("an unfinished answer survives moving around", async ({ page }) => {
  const app = await open(page);
  await button(app, /Sunday night/).click();
  await button(app, /Laptop/).click();
  await app.getByRole("textbox").fill("and a book");
  await button(app, "Back").click();
  await button(app, "Next").click();
  await expect(app.getByRole("textbox")).toHaveValue("and a book");
  await expect(button(app, /Laptop/)).toHaveAttribute("aria-pressed", "true");
  await expect(button(app, /Suit/)).toHaveAttribute("aria-pressed", "false");
});

test("reopening the chat comes back to the same place", async ({ page }) => {
  const app = await open(page, "fixture=newsletters");
  await button(app, /Unsubscribe/).click();
  await expect(heading(app)).toHaveText("The Hustle");
  await page.getByTestId("reload").click();
  await expect(heading(app)).toHaveText("The Hustle");
});

test("a message the chat refuses is not claimed as sent", async ({ page }) => {
  const app = await open(page, "fixture=single&send=fail");
  await button(app, /Yes/).click();
  await expect(heading(app)).toHaveText("Your answers didn’t send");
  await page.getByTestId("accept").click();
  await button(app, "Send again").click();
  await expect(heading(app)).toHaveText("Sent");
  await expect(messages(page)).toHaveCount(1);
});

test("a change made while a message is on its way still goes out", async ({ page }) => {
  const app = await open(page, "fixture=single&send=slow");
  await button(app, /Yes/).click();
  // The pause is over and the slow chat has the message, but has not said so.
  await expect(button(app, "Undo")).toHaveCount(0);
  await heading(app).focus();
  await page.keyboard.press("ArrowLeft");
  await button(app, /Wait for Monday/).click();
  await expect(messages(page)).toHaveCount(2, { timeout: 10_000 });
  await expect(messages(page).last()).toContainText("Wait for Monday");
});

test("extra context folds away, and links open through the chat", async ({ page }) => {
  const app = await open(page);
  await expect(app.getByText("I can grab you Saturday")).toHaveCount(0);
  await button(app, "More context").click();
  await expect(app.getByText("I can grab you Saturday")).toBeVisible();
  await button(app, "Fare page").click();
  await expect(page.getByTestId("link")).toHaveText("https://example.com/fares");
});

test("opens larger and comes back", async ({ page }) => {
  const app = await open(page);
  await button(app, "Open larger").click();
  await expect(page.getByTestId("app")).toHaveClass("wide");
  await button(app, "Back to the chat").click();
  await expect(page.getByTestId("app")).not.toHaveClass("wide");
});

test("does not take the cursor from the chat, and fits a phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const app = await open(page);
  expect(await page.evaluate(() => document.activeElement?.tagName)).toBe("BODY");
  const overflow = await app
    .locator("html")
    .evaluate((html) => html.scrollWidth - html.clientWidth);
  expect(overflow).toBe(0);
});

test("options can be pictures to pick from", async ({ page }) => {
  const app = await open(page, "fixture=design");
  const moon = app.getByRole("img", { name: "A yellow moon on dark blue" });
  await expect(moon).toBeVisible();
  expect(await moon.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await moon.click();
  await expect(page.getByTestId("context")).toContainText("Which poster? Moon");
});

test("images from the web come through the server", async ({ page }) => {
  const app = await open(page, "fixture=design");
  await button(app, /Hills/).click();
  await expect(app.getByRole("img")).toHaveCount(2);
  await expect(app.getByRole("img", { name: "The start line" })).toHaveAttribute(
    "src",
    /^data:image\/png;base64,/,
  );
});

test("an image that does not load says what it would have shown", async ({ page }) => {
  const app = await open(page, "fixture=design&image=fail");
  await button(app, /Hills/).click();
  await expect(app.getByText("Image didn’t load: The start line")).toBeVisible();
  await button(app, "Yes").click();
  await expect(messages(page)).toHaveCount(1);
});

test("shows nothing but the decision", async ({ page }) => {
  const app = await open(page);
  await expect(app.getByText("Trip home")).toHaveCount(0);
  await expect(app.getByText(/ left$/)).toHaveCount(0);
});

test("a suggestion is a color on screen and a word to a screen reader", async ({ page }) => {
  const app = await open(page);
  const suggested = button(app, /Saturday morning.*, suggested/);
  const other = button(app, /Sunday night/);
  await expect(other).not.toHaveAccessibleName(/suggested/);
  expect(await suggested.evaluate(color)).not.toBe(await other.evaluate(color));
});

test("adding context to an answered question keeps the pick", async ({ page }) => {
  const app = await open(page);
  await button(app, /Sunday night/).click();
  await button(app, "Back").click();
  await app.getByRole("textbox").fill("aisle seat");
  await button(app, "Answer").click();
  await expect(page.getByTestId("context")).toContainText("Sunday night Context: aisle seat");

  // Taking the pick back turns the same words into the answer.
  await button(app, "Back").click();
  await button(app, /Sunday night/).click();
  await expect(button(app, /Sunday night/)).toHaveAttribute("aria-pressed", "false");
  await button(app, "Answer").click();
  await expect(page.getByTestId("context")).toContainText("Which flight home? aisle seat");
});
