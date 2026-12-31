// The screens of the contrast check: the views of the screenshots, the other views, and the states a
// view does not show on its own (a form, an open dialog, an open menu).
import { openView, VIEWS } from "../scripts/screenshots/views.mjs";

const view = (id, wait) => ({
  name: id,
  run: async (page) => {
    await openView(page, id);
    await wait(page).waitFor();
  },
});

export const SCREENS = [
  ...VIEWS,
  view("volumes", (page) => page.getByRole("gridcell").first()),
  view("networks", (page) => page.getByRole("gridcell").first()),
  view("system", (page) => page.getByRole("button", { name: /Clean up/ })),
  view("settings", (page) => page.locator("hx-settings-view").first()),
  {
    name: "endpoint-form",
    run: async (page) => {
      await openView(page, "endpoints");
      await page.getByRole("button", { name: "Add endpoint" }).click();
      await page.getByRole("form", { name: "Endpoint" }).waitFor();
    },
  },
  {
    name: "create-volume",
    run: async (page) => {
      await openView(page, "volumes");
      await page.getByRole("button", { name: "Create…" }).click();
      await page.getByRole("heading", { name: "Create a volume" }).waitFor();
    },
  },
  {
    name: "cleanup-dialog",
    run: async (page) => {
      await openView(page, "system");
      await page.getByRole("button", { name: /Clean up/ }).click();
      await page.getByRole("dialog").waitFor();
    },
  },
  {
    name: "endpoint-switcher",
    run: async (page) => {
      await openView(page, "containers");
      await page.getByRole("button", { name: /Active endpoint/ }).click();
      await page.locator(".switcher").waitFor();
    },
  },
  {
    name: "network-select",
    run: async (page) => {
      await openView(page, "networks");
      await page.getByRole("gridcell").first().click();
      await page.getByRole("combobox").first().click();
      await page.getByRole("listbox").waitFor();
    },
  },
];
