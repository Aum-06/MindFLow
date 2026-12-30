import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { HomePage } from "../../../src/features/home/pages/HomePage";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("lets visitors try collections, search, sorting and recovery without account requests", () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  render(
    <MemoryRouter>
      <HomePage />
    </MemoryRouter>,
  );
  const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
  const titles = () =>
    screen.getAllByRole("listitem").map((item) => item.querySelector("strong")?.textContent);
  click("Research");
  expect(titles()).toEqual(["User interview notes", "Market research"]);
  click("Newest first");
  expect(titles()).toEqual(["Market research", "User interview notes"]);
  const search = screen.getByRole("searchbox");
  fireEvent.change(search, { target: { value: "USER" } });
  expect(titles()).toEqual(["User interview notes"]);
  fireEvent.change(search, { target: { value: "no match" } });
  click("Reset demo");
  expect(titles()).toHaveLength(5);
  expect((search as HTMLInputElement).value).toBe("");
  expect(fetch).not.toHaveBeenCalled();
});

it("links to the existing authentication routes and in-page demo", () => {
  render(
    <MemoryRouter>
      <HomePage />
    </MemoryRouter>,
  );
  for (const [name, target] of [
    ["Sign in", "/sign-in"],
    ["Create account", "/sign-up"],
    ["Try the demo", "#demo"],
  ]) {
    expect(screen.getByRole("link", { name }).getAttribute("href")).toBe(target);
  }
});
