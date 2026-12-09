describe("DE forecast", () => {
  it("matches the snapshot", () => {
    cy.mockApi();
    cy.login();
    cy.visit("/");

    // toogle to DE
    cy.get('[data-cy="country-toggle-DE"]').click().should("have.attr", "aria-checked", "true");
    cy.waitForMap();
    // Values from the fixtures at frozenNow; the snapshot covers layout, these cover the numbers.
    cy.get('[data-test="national-chart-header"]').should("contain.text", "Germany");
    cy.get('[data-test="pvlive-ocf-headline-figure"]')
      .eq(0)
      .should("contain.text", "36.0")
      .and("contain.text", "35.5");
    cy.get('[data-test="pvlive-ocf-headline-figure"]').eq(1).should("contain.text", "34.7");
    cy.matchImageSnapshot("de_forecast");
  });
});
