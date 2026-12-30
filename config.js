// Site settings for the partner form and the donation box.
// Everything in this file is public. Never put secret API keys here.
window.FCA_CONFIG = {
  // Where partner form submissions are sent on the live site.
  // Use an https endpoint that accepts a JSON POST, such as a Formspree,
  // Basin, or Getform URL, or your own API. When the site runs locally with
  // `node local-server.mjs`, submissions are saved to data/partners.jsonl instead.
  formEndpoint: "",

  donations: {
    // Hosted checkout pages from your payment provider. Card details are
    // entered only on the provider's page and never touch this site.
    // Accepted hosts: Stripe, PayPal, Givebutter, Donorbox, Zeffy, Square.

    // A general checkout page where the donor can enter any amount.
    checkoutUrl: { once: "", monthly: "" },

    // Optional fixed-amount links, for example Stripe Payment Links:
    // links: { once: { 25: "https://buy.stripe.com/...", 50: "..." }, monthly: {} }
    links: { once: {}, monthly: {} },

    // Optional query parameters your provider understands.
    // amountParam: name of the parameter that carries the amount, e.g. "amount".
    // referenceParam: name of the parameter that carries the chosen program,
    // e.g. "client_reference_id" for Stripe Payment Links. Set this so the
    // program a donor picks reaches your payment records.
    amountParam: "",
    referenceParam: "",
  },
};
