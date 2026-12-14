describe("NL forecast", () => {
  it("matches the snapshot", () => {
    cy.mockApi();
    cy.login();
    cy.visit("/");

    // toogle to NL
    cy.get('[data-cy="country-toggle-NL"]').click().should("have.attr", "aria-checked", "true");
    cy.waitForMap();
    // Values from the fixtures at frozenNow; the snapshot covers layout, these cover the numbers.
    cy.get('[data-test="national-chart-header"]').should("contain.text", "Netherlands");
    cy.get('[data-test="pvlive-ocf-headline-figure"]')
      .eq(0)
      .should("contain.text", "11.9")
      .and("contain.text", "12.7");
    cy.get('[data-test="pvlive-ocf-headline-figure"]').eq(1).should("contain.text", "12.0");
    cy.matchImageSnapshot("nl_forecast");
  });
});
