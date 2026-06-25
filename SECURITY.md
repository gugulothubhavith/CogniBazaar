<div align="center">

# 🔐 Security Policy — CogniBazaar

**We take the security of CogniBazaar and its users seriously.**

</div>

---

## Scope

CogniBazaar is a hosted, proprietary commerce platform. This repository is a
**public showcase** and contains no production source code, secrets, or
infrastructure. This policy governs the responsible disclosure of security
issues affecting:

- The CogniBazaar storefront, seller portal, and admin control plane.
- The CogniBazaar API and AI services.
- The CogniBazaar desktop and mobile applications.
- CogniBazaar-operated infrastructure and tenant data.

If you are unsure whether an issue is in scope, report it anyway — we would
rather hear about it.

---

## Reporting a vulnerability

**Please do not open public GitHub issues for security vulnerabilities.**

Instead, report privately to:

- 📧 **cognibazaar@gmail.com**
- 🔒 Use [GitHub Private Vulnerability Reporting](https://docs.github.com/en/code-security/security-advisories/guidance-on-reporting-and-writing-information-about-vulnerabilities/privately-reporting-a-security-vulnerability)
  on this repository, if enabled.

To help us triage quickly, please include:

1. A clear description of the issue and its potential impact.
2. Step-by-step reproduction instructions (and a proof-of-concept, if possible).
3. Affected component, URL, app version, and environment.
4. Any relevant logs, requests, or screenshots.
5. Your name/handle for acknowledgement (optional).

---

## Our commitment

| Stage | Target |
|---|---|
| **Acknowledgement** | within **2 business days** |
| **Initial assessment & triage** | within **5 business days** |
| **Status updates** | at least every **7 days** until resolution |
| **Resolution / mitigation** | prioritized by severity (CVSS-based) |

We follow a **coordinated disclosure** model: we ask that you give us a
reasonable opportunity to remediate before any public disclosure, and we will
keep you informed throughout.

---

## Safe harbor

We will **not pursue or support legal action** against researchers who:

- Make a good-faith effort to comply with this policy.
- Avoid privacy violations, data destruction, and service degradation.
- Do **not** access, modify, or exfiltrate data that does not belong to them.
- Give us reasonable time to remediate before public disclosure.

Activities conducted consistent with this policy are considered authorized, and
we will work with you to understand and resolve the issue quickly.

---

## Out of scope

The following are generally **not** eligible:

- Findings from automated scanners without a demonstrated, exploitable impact.
- Denial-of-service (DoS/DDoS) and volumetric or brute-force attacks.
- Social engineering, phishing, or physical attacks against staff or users.
- Missing security headers or best-practice suggestions without real impact.
- Reports affecting **only** unsupported, end-of-life, or third-party software.
- Self-XSS, clickjacking on non-sensitive pages, and missing rate limits with no
  demonstrated impact.

---

## Recognition

With your consent, we are happy to acknowledge your contribution after a fix has
shipped. We appreciate the security community's efforts in keeping CogniBazaar
and its users safe. 🙏

---

<div align="center">

_This policy may be updated periodically. © 2026 CogniBazaar. All rights reserved._

</div>
