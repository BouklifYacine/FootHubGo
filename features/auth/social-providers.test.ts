import { describe, expect, test } from "bun:test";
import { configuredSocialProviders, signInMethodsLabel } from "./social-providers";

describe("social providers", () => {
  test("only the providers with both a client id and a secret", () => {
    expect(configuredSocialProviders({})).toEqual([]);
    expect(configuredSocialProviders({ GOOGLE_CLIENT_ID: "id", GOOGLE_CLIENT_SECRET: "secret" })).toEqual(["google"]);
    expect(configuredSocialProviders({ GITHUB_CLIENT_ID: "id", GITHUB_CLIENT_SECRET: " " })).toEqual([]);
    expect(
      configuredSocialProviders({ GITHUB_CLIENT_ID: "a", GITHUB_CLIENT_SECRET: "b", GOOGLE_CLIENT_ID: "c", GOOGLE_CLIENT_SECRET: "d" }),
    ).toEqual(["github", "google"]);
  });

  test("the subtitle names what is offered", () => {
    expect(signInMethodsLabel([])).toBe("Avec ton email");
    expect(signInMethodsLabel(["google"])).toBe("Avec Google ou ton email");
    expect(signInMethodsLabel(["google", "github"])).toBe("Avec GitHub, Google ou ton email");
  });
});
