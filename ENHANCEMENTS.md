# Licencia: Enhancement Recommendations & Roadmap

Licencia establishes a solid multi-tenant foundation for licensing and billing. Comparing its current feature set to established players in the market like **Stripe Billing**, **Paddle**, **Chargebee**, and **Keygen.sh**, here are key enhancements to elevate the platform:

## 1. Hardware & Node-Locked Licenses (Keygen.sh Parity)
Currently, Licencia relies on `ONLINE`, `OFFLINE`, and `PERPETUAL` tokens. 
- **The Gap**: Many B2B desktop and server software require licenses locked to specific hardware (MAC addresses, CPU ID).
- **Recommendation**: Add a `Machine` or `Device` entity. When an `ONLINE` license is activated, limit the maximum number of distinct devices, requiring a `/deactivate` call to move the license between environments.

## 2. Advanced Usage-Based Billing (Stripe / Chargebee Parity)
Licencia supports ingesting usage events asynchronously.
- **The Gap**: Advanced metered billing requires configurable rollups.
- **Recommendation**:
  - Implement **Proration**: Automate cost calculations if a subscription plan upgrades or downgrades mid-cycle.
  - Implement **Rollup Strategies**: Offer features beyond raw `sum` (e.g., `max` concurrent usage, `last` seen value).

## 3. Customer Self-Serve Portal (Stripe Customer Portal)
- **The Gap**: Customers lack a direct method to cancel subscriptions or update payment methods, relying solely on tenant APIs.
- **Recommendation**: Build a heavily cached, lightweight React/Vanilla JS web component, exportable as an `<iframe>`. Allow customers to view active licenses, upcoming invoices, and upgrade their tier directly via standard checkout flows securely hosted on Licencia’s domains.

## 4. Dunning & Payment Recovery
- **The Gap**: What happens if an invoice fails to be paid via Stripe/Razorpay?
- **Recommendation**: Develop a Dunning Management system. Create webhooks that trigger transactional emails at T+1, T+3, and T+7 days after failure, before officially invoking `license.revoked`.

## 5. Webhooks Idempotency and Event Replay
- **The Gap**: Delivery failures are retried automatically, but developer experience can be improved.
- **Recommendation**: Add an interface for tenants to manually replay webhook deliveries directly from the portal, greatly simplifying debugging for their developers.
