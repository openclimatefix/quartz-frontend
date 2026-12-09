describe("UK forecast", () => {
  it("matches the snapshot", () => {
    cy.mockApi();
    cy.login();
    cy.visit("/");
    cy.waitForMap();
    // Values from the fixtures at frozenNow; the snapshot covers layout, these cover the numbers.
    cy.get('[data-test="national-chart-header"]').should("contain.text", "Great Britain");
    cy.get('[data-test="pvlive-ocf-headline-figure"]')
      .eq(0)
      .should("contain.text", "4.7")
      .and("contain.text", "6.1");
    cy.get('[data-test="pvlive-ocf-headline-figure"]').eq(1).should("contain.text", "6.1");
    cy.matchImageSnapshot("uk_forecast");
  });
});
