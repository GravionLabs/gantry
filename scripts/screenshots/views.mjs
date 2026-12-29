// The views of the screenshots (#247): what the app does before each picture. A step uses what a user
// sees (a button name, a text), so a renamed label fails the run instead of shooting the wrong screen.

/** The instant the clock is fixed to: `DEMO_NOW` of `src/demo/data.ts`, which the sample counts from. */
export const TIME = "2026-01-15T12:00:00Z";
/** The window of every picture. */
export const VIEWPORT = { width: 1280, height: 800 };

/** Waits for the app to show the containers of the demo engine. */
export async function ready(page) {
  await page.getByRole("gridcell", { name: "shop-web-1" }).first().waitFor();
}

/** Opens a view of the activity bar by its id ("stacks", "images", …). */
export async function openView(page, id) {
  await ready(page);
  await page.locator(`hx-activity-bar [data-id="${id}"]`).click();
}

/** Each view: `name` (the file is `<name>-<theme>.png`) and `run(page)`. */
export const VIEWS = [
  {
    name: "containers",
    run: ready,
  },
  {
    name: "compose-stack",
    run: async (page) => {
      await openView(page, "stacks");
      await page.getByRole("link", { name: "Details of shop", exact: true }).click();
      await page.getByRole("region", { name: "Compose actions" }).waitFor();
      await page.getByRole("link", { name: "Details of shop-web-1" }).waitFor();
    },
  },
  {
    name: "images",
    run: async (page) => {
      await openView(page, "images");
      await page.getByRole("gridcell", { name: "postgres:18-alpine" }).first().waitFor();
    },
  },
  {
    name: "remote-hosts",
    run: async (page) => {
      await openView(page, "endpoints");
      // The host is probed after the list shows: wait for its answer.
      await page
        .getByRole("row", { name: /ssh:\/\/deploy@build\.example\.com/ })
        .getByText("Reachable")
        .waitFor();
    },
  },
];
