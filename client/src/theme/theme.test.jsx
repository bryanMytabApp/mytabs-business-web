import React from "react";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import ThemeToggle, { FloatingThemeToggle } from "./ThemeToggle";
import CookieBanner from "./CookieBanner";
import { getCookie } from "./cookies";
import { readInitialTheme, resetSessionTheme } from "./useTheme";
import AppThemeProvider from "./AppThemeProvider";

function clearCookies() {
  document.cookie.split("; ").forEach((c) => {
    const name = c.split("=")[0];
    if (name) document.cookie = `${name}=; Max-Age=0; Path=/`;
  });
}

beforeEach(() => {
  clearCookies();
  resetSessionTheme();
  document.documentElement.removeAttribute("data-theme");
  delete window.__tabsThemeParam;
  window.history.replaceState(null, "", "/");
});

describe("theme", () => {
  it("starts dark when nothing is saved, like mytabs.app", () => {
    render(<ThemeToggle />);
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    expect(screen.getByRole("button", { name: "Switch to light theme" })).toBeInTheDocument();
  });

  it("starts from the tabs_theme cookie", () => {
    document.cookie = "tabs_theme=light; Path=/";
    expect(readInitialTheme()).toBe("light");
    render(<ThemeToggle />);
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
    expect(screen.getByRole("button", { name: "Switch to dark theme" })).toBeInTheDocument();
  });

  it("ignores an unknown cookie value", () => {
    document.cookie = "tabs_theme=purple; Path=/";
    expect(readInitialTheme()).toBe("dark");
  });

  it("toggles the theme on <html> and keeps every toggle in sync", async () => {
    render(
      <>
        <ThemeToggle />
        <ThemeToggle />
      </>
    );
    await userEvent.click(screen.getAllByTestId("theme-toggle")[0]);
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
    screen.getAllByTestId("theme-toggle").forEach((b) => expect(b).toHaveAccessibleName("Switch to dark theme"));

    await userEvent.click(screen.getAllByTestId("theme-toggle")[1]);
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  });

  it("does not write the cookie without consent, but keeps the pick for the visit", async () => {
    const { unmount } = render(<ThemeToggle />);
    await userEvent.click(screen.getByTestId("theme-toggle"));
    expect(getCookie("tabs_theme")).toBeNull();
    unmount();

    // Same visit, next page.
    expect(readInitialTheme()).toBe("light");
  });

  it("does not write the cookie with 'necessary' consent", async () => {
    document.cookie = "tabs_consent=necessary; Path=/";
    render(<ThemeToggle />);
    await userEvent.click(screen.getByTestId("theme-toggle"));
    expect(getCookie("tabs_theme")).toBeNull();
  });

  it("writes tabs_theme when consent is 'all'", async () => {
    document.cookie = "tabs_consent=all; Path=/";
    render(<ThemeToggle />);
    await userEvent.click(screen.getByTestId("theme-toggle"));
    expect(getCookie("tabs_theme")).toBe("light");
    await userEvent.click(screen.getByTestId("theme-toggle"));
    expect(getCookie("tabs_theme")).toBe("dark");
  });
});

describe("?theme= from mytabs.app links", () => {
  it("uses ?theme=light over the dark default and removes only that param", () => {
    window.history.replaceState(null, "", "/tickets/abc?embed=1&theme=light#top");
    render(<ThemeToggle />);
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
    expect(window.location.pathname).toBe("/tickets/abc");
    expect(window.location.search).toBe("?embed=1");
    expect(window.location.hash).toBe("#top");
  });

  it("wins over a saved cookie", () => {
    document.cookie = "tabs_consent=all; Path=/";
    document.cookie = "tabs_theme=light; Path=/";
    window.history.replaceState(null, "", "/pricing?theme=dark");
    expect(readInitialTheme()).toBe("dark");
    expect(getCookie("tabs_theme")).toBe("dark");
    expect(window.location.search).toBe("");
  });

  it("is kept for the visit, not in a cookie, without consent", () => {
    window.history.replaceState(null, "", "/?theme=light");
    expect(readInitialTheme()).toBe("light");
    expect(getCookie("tabs_theme")).toBeNull();
    // Next page in the same visit, no param.
    expect(readInitialTheme()).toBe("light");
  });

  it("does not write the cookie with 'necessary' consent", () => {
    document.cookie = "tabs_consent=necessary; Path=/";
    window.history.replaceState(null, "", "/?theme=light");
    expect(readInitialTheme()).toBe("light");
    expect(getCookie("tabs_theme")).toBeNull();
  });

  it("uses the value index.html took off the URL before first paint", () => {
    window.__tabsThemeParam = "light";
    expect(readInitialTheme()).toBe("light");
    expect(window.__tabsThemeParam).toBeUndefined();
  });

  it("drops an invalid value and falls back to dark", () => {
    window.history.replaceState(null, "", "/login?theme=sepia&next=%2Fadmin");
    expect(readInitialTheme()).toBe("dark");
    expect(window.location.search).toBe("?next=%2Fadmin");
  });

  it("switches the MUI theme too", () => {
    window.history.replaceState(null, "", "/?theme=light");
    render(
      <AppThemeProvider>
        <ThemeToggle />
      </AppThemeProvider>
    );
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
  });
});

describe("cookie banner", () => {
  it("shows until the visitor answers", () => {
    render(<CookieBanner />);
    expect(screen.getByRole("region", { name: "Cookie consent" })).toBeInTheDocument();
  });

  it("is hidden once consent is stored", () => {
    document.cookie = "tabs_consent=necessary; Path=/";
    render(<CookieBanner />);
    expect(screen.queryByRole("region", { name: "Cookie consent" })).not.toBeInTheDocument();
  });

  it("'Accept all' saves consent and the theme in use", async () => {
    render(
      <>
        <ThemeToggle />
        <CookieBanner />
      </>
    );
    await userEvent.click(screen.getByTestId("theme-toggle"));
    expect(getCookie("tabs_theme")).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Accept all" }));
    expect(getCookie("tabs_consent")).toBe("all");
    expect(getCookie("tabs_theme")).toBe("light");
    expect(screen.queryByRole("region", { name: "Cookie consent" })).not.toBeInTheDocument();
  });

  it("'Necessary only' saves consent and removes a saved theme", async () => {
    document.cookie = "tabs_theme=dark; Path=/";
    render(<CookieBanner />);
    await userEvent.click(screen.getByRole("button", { name: "Necessary only" }));
    expect(getCookie("tabs_consent")).toBe("necessary");
    expect(getCookie("tabs_theme")).toBeNull();
  });
});

describe("floating toggle", () => {
  it("renders on pages without an inline toggle", () => {
    render(<FloatingThemeToggle />);
    expect(screen.getByTestId("theme-toggle")).toHaveClass("theme-toggle--floating");
  });

  it("hides while an inline toggle is visible", () => {
    // jsdom has no layout, so report the inline toggle as on screen.
    const spy = jest.spyOn(Element.prototype, "getClientRects").mockReturnValue([{}]);
    render(
      <>
        <FloatingThemeToggle />
        <ThemeToggle />
      </>
    );
    act(() => {
      window.dispatchEvent(new Event("resize"));
    });
    const toggles = screen.getAllByTestId("theme-toggle");
    expect(toggles).toHaveLength(1);
    expect(toggles[0]).toHaveClass("theme-toggle--inline");
    spy.mockRestore();
  });
});
