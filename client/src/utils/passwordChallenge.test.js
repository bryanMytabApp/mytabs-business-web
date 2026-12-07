import { hasPasswordChallenge, validateNewPassword, PASSWORD_MIN_LENGTH } from "./passwordChallenge";

describe("first sign-in with a temporary password", () => {
  beforeEach(() => sessionStorage.clear());

  it("knows when a new-password challenge is waiting (so the change-password page opens without a session)", () => {
    expect(hasPasswordChallenge()).toBe(false);
    sessionStorage.setItem("passwordChallenge", JSON.stringify({ username: "u", session: "s" }));
    expect(hasPasswordChallenge()).toBe(true);
    sessionStorage.setItem("passwordChallenge", "not json");
    expect(hasPasswordChallenge()).toBe(false);
    sessionStorage.setItem("passwordChallenge", JSON.stringify({ username: "u" })); // no session: nothing to answer
    expect(hasPasswordChallenge()).toBe(false);
  });

  it("uses the same rules as the user pool: 11 or more characters, upper and lower case, a number and a symbol", () => {
    expect(PASSWORD_MIN_LENGTH).toBe(11);
    expect(validateNewPassword("Short1!a")).toMatch(/at least 11 characters/);
    expect(validateNewPassword("alllowercase1!")).toMatch(/uppercase/);
    expect(validateNewPassword("ALLUPPERCASE1!")).toMatch(/lowercase/);
    expect(validateNewPassword("NoNumbersHere!!")).toMatch(/number/);
    expect(validateNewPassword("NoSymbolsHere123")).toMatch(/special/);
    expect(validateNewPassword("Better-Pass-9!x")).toBeNull();
  });
});
