import { transitionPublicationState } from "../src/publication/publish-entry";

describe("transitionPublicationState", () => {
  it("transitions an approved revision into published state", () => {
    expect(
      transitionPublicationState({
        currentState: "approved",
        action: "publish"
      })
    ).toBe("published");
  });
});
