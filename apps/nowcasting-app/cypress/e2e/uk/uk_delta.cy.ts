describe("UK delta", () => {
  it("matches the snapshot", () => {
    cy.mockApi();
    cy.login();
    cy.visit("/");

    // Switch the map (and the chart with it) to the delta view.
    cy.get('[data-cy="map-mode-delta"]').click().should("have.attr", "aria-pressed", "true");

    // Back 24h: 8 PageDowns of 180 min, any cadence. Focus first: `type` would click the track and move the cursor.
    cy.get('[role="slider"][aria-label^="Time cursor"]')
      .focus()
      .type("{pageDown}".repeat(8))
      .blur();

    // Loaded: the delta header is up, nothing is still loading.
    cy.get('[data-test="delta-header-figure"]').should("be.visible");
    cy.get('[aria-busy="true"], [title^="Loading"]').should("not.exist");
    cy.document().its("fonts.status").should("equal", "loaded");
    cy.waitForMap();

    cy.matchImageSnapshot("uk_delta");
  });
});
