import { test, expect } from "@playwright/test";

test("3615 MINUIT · deux fins et retour au musée", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?mode=minuit&lang=fr");
  const click = (name: string) => page.getByRole("button", { name, exact: true }).click();
  await click("Fenêtre");
  await expect(page.locator("section")).toContainText("31 décembre 1984");
  for (const side of ["Gauche", "Droite", "Centre"]) {
    await click(side);
    await expect(page.getByRole("button", { name: side, exact: true })).toHaveAttribute("aria-pressed", "true");
  }
  await click("Son ○");
  await click("Son ●");
  for (const ending of ["Garder la ligne", "Ramène-le en 1984"]) {
    await click("Lampe");
    await click("Allumer");
    await click("Téléphone");
    await page.locator("input").fill("0000");
    await click("Appeler");
    await expect(page.getByRole("alert")).toContainText("inconnu");
    await page.locator("input").fill("4723");
    await click("Appeler");
    await click("Tiroir");
    await click("Ouvrir");
    await click("Insérer dans le magnéto");
    await click("Magnéto");
    await click("Retourner la bande");
    await click("Lecture");
    await page.reload();
    await click("Minitel");
    await page.locator("input").fill("2491");
    await click("Envoi");
    for (const n of [1, 5, 8])
      await page
        .locator(".mn-keys button")
        .nth(n - 1)
        .click();
    await expect(page.locator(".mn-crt")).toContainText("SYNCHRO");
    await click("Pendule");
    for (const n of [5, 5, 5, -1, -1]) await click((n > 0 ? "+" : "") + n + " min");
    await click("Minitel");
    await click(ending);
    await page.reload();
    await expect(page.getByRole("heading")).toHaveText("Après minuit");
    await expect(page.locator("aside small")).toContainText(ending.startsWith("Garder") ? "01.01.04" : "01.01.85");
    await click("Recommencer");
    await click("Confirmer l’effacement");
  }
  await page.getByRole("link", { name: "‹ Musée 3D+" }).click();
  await expect(page.getByRole("link", { name: "3615 MINUIT" })).toBeVisible();
  expect(errors).toEqual([]);
});
