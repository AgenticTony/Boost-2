import { describe, it, expect } from "vitest";
import * as Shared from "@boost/ui";
import { Button } from "./button";
import { Card } from "./card";
import { Input } from "./input";
import { Label } from "./label";

/**
 * Guards the thing the extraction was for.
 *
 * Both apps used to keep their own copy of these primitives. The copies drifted
 * - different variant names, different focus handling - which is why the two
 * apps could not look like one product. These assertions fail the moment
 * someone reintroduces a local implementation instead of importing the shared
 * one, which is the only way the drift comes back.
 */
describe("design system", () => {
  it("renders the shared primitives, not local copies", () => {
    expect(Button).toBe(Shared.Button);
    expect(Card).toBe(Shared.Card);
    expect(Input).toBe(Shared.Input);
    expect(Label).toBe(Shared.Label);
  });

  it("exposes one variant vocabulary to both apps", () => {
    // The union agreed during extraction. `destructive` was dropped: it had no
    // call sites, and `danger` is the same idea named to match `success`.
    const classes = Shared.buttonVariants({ variant: "danger" });
    expect(classes).toContain("border-brand-red");
    expect(Shared.buttonVariants({ variant: "onDark" })).toContain(
      "brand-red-bright",
    );
  });

  it("leaves focus styling to the app-wide ring", () => {
    // Suppressing the outline per-component and substituting a ring gave an app
    // two competing focus indicators depending on what you tabbed onto.
    expect(Shared.buttonVariants()).not.toContain("focus-visible:outline-none");
    expect(Shared.buttonVariants()).not.toContain("focus-visible:ring");
  });
});
