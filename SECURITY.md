# 🛡️ Enterprise Security Policy & Best Practices

At **CogniBazaar**, security is not an afterthought; it is woven into the fabric of our architecture. From Kubernetes orchestration to Rust memory safety, we operate under a strict **Zero-Trust** security model. We are committed to protecting the data privacy of our B2C consumers, the proprietary information of our B2B vendors, and the overall integrity of the platform.

This document outlines our supported versions, the vulnerability disclosure process, and the core security principles enforced across our infrastructure, APIs, and AI models.

---

## ✅ Supported Versions

We provide active security patches and updates for the following major release branches.

| Version Branch | Status             | End of Life (EOL) | Notes                                      |
| -------------- | ------------------ | ----------------- | ------------------------------------------ |
| **`v1.0.x`**   | 🟢 Supported       | TBD               | Current stable enterprise release.         |
| **`v0.1.x`**   | 🟡 Maintenance     | Q4 2026           | Receiving critical security patches only.  |
| **`< 0.1`**    | 🔴 Unsupported     | N/A               | Vulnerable. Upgrade immediately.           |

---

## 🚨 Coordinated Vulnerability Disclosure

If you are a security researcher or a user who has discovered a potential security flaw in CogniBazaar, we ask that you engage in Coordinated Vulnerability Disclosure. 

**Please DO NOT open a public GitHub issue or disclose the vulnerability publicly.**

### How to Report
1. **Email:** Send a detailed encrypted report to our dedicated security response team.
2. **Details Required:**
   - A clear description of the vulnerability (e.g., XSS, SQLi, CSRF, IDOR, LLM Prompt Injection).
   - Step-by-step instructions to reproduce the exploit.
   - Proof of Concept (PoC) code or video demonstrations.
   - Environment details (e.g., OS, browser, Kubernetes node version).
   - Any suggested mitigations.

### Our SLA Commitment
- **Initial Response:** Within **24 hours**.
- **Triage & Validation:** CVSS severity assessment within **3 business days**.
- **Remediation:** High-severity issues patched and deployed within **7-14 days**.
- **Attribution:** Public acknowledgment in our Security Advisories (with permission).

---

## 🔐 Advanced Architectural Security Principles

CogniBazaar implements defense-in-depth across every layer of the technology stack.

### 1. Kubernetes (K8s) Infrastructure Security
- **Network Policies:** Strict Calico network policies enforce that only the Ingress Controller can communicate with the NestJS API pods, and only the API pods can communicate with the PostgreSQL/Redis data layer. No lateral pod-to-pod communication is permitted without explicit whitelist rules.
- **Pod Disruption Budgets (PDB):** Ensures high availability during node draining or attacks.
- **Secrets Management:** Kubernetes Secrets are encrypted at rest via KMS (Key Management Service). `.env` files are strictly banned in production environments.

### 2. Omnichannel Client Security
- **Web (Next.js):** Strict Content Security Policy (CSP) headers, HttpOnly/Secure cookie-based JWT rotation, and automatic CSRF token validation.
- **Desktop (Rust/Tauri):** The macOS and Windows applications leverage Rust's inherent memory safety guarantees (preventing buffer overflows and use-after-free exploits). The IPC (Inter-Process Communication) bridge between the frontend webview and the Rust backend strictly validates all payloads to prevent arbitrary code execution.
- **Mobile (React Native):** Certificate pinning prevents Man-In-The-Middle (MITM) attacks. Biometric authentication (FaceID/TouchID) secures sensitive wallet and payment operations.

### 3. API & Fraud Detection Engine (NestJS)
- **Real-Time Threat Detection:** The `Fraud Detection` module analyzes request heuristics (IP velocity, geolocation hopping, behavioral anomalies) to flag or soft-ban malicious actors.
- **Rate Limiting & WAF:** BullMQ and Redis coordinate distributed rate limiting. An edge Web Application Firewall (WAF) blocks known malicious payloads before they reach the cluster.
- **Input Sanitization:** All incoming payloads are strictly validated against DTOs using `class-validator` to prevent SQL/NoSQL injections.

### 4. AI & Machine Learning Security
- **Prompt Injection Defense:** Input to our LLMs (Language Models) is sanitized to prevent prompt injection or jailbreak attempts that could leak system prompts or proprietary data.
- **Data Privacy:** Our QLoRA fine-tuning pipelines (`ai-training/`) scrub PII (Personally Identifiable Information) from the datasets before training, ensuring models do not memorize or regurgitate sensitive customer data.

### 5. Cryptography & Data Protection
- **Data at Rest:** PostgreSQL, Redis, and MinIO utilize AES-256 block-level encryption.
- **Data in Transit:** TLS 1.3 is enforced globally.
- **Password Hashing:** Argon2id is used for all credential hashing, utilizing dynamic salts and high memory hardness to thwart GPU-based brute-force attacks.

By adhering to these rigorous guidelines, CogniBazaar maintains an impenetrable and trustworthy marketplace for millions of users.
