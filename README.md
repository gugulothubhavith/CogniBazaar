<div align="center">
  <img src="assets/showcase/01-storefront-hero.jpg" alt="CogniBazaar Logo" width="100%" />

  <br />
  <br />

  # 🛍️ CogniBazaar Enterprise

  **The Next-Generation, AI-Powered B2B2C Marketplace Architecture**

  [![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=for-the-badge)](https://opensource.org/licenses/MIT)
  [![Node.js Version](https://img.shields.io/badge/Node.js-%3E%3D20-339933?style=for-the-badge&logo=node.js)](https://nodejs.org)
  [![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)
  [![Rust](https://img.shields.io/badge/Rust-1.8x-000000?style=for-the-badge&logo=rust)](https://www.rust-lang.org/)
  [![Kubernetes](https://img.shields.io/badge/Kubernetes-K8s-326CE5?style=for-the-badge&logo=kubernetes)](https://kubernetes.io/)

  <p align="center">
    <a href="#-system-architecture">System Architecture</a> •
    <a href="#-core-modules--features">Core Features</a> •
    <a href="SHOWCASE.md">Visual Showcase</a> •
    <a href="SECURITY.md">Security Protocol</a>
  </p>

  > **Note**: This repository serves as a public architectural showcase and documentation hub. The core proprietary source code—including the AI training pipelines, Rust desktop clients, and Kubernetes orchestration—is securely hosted in a private enterprise repository.
</div>

---

## 📖 Executive Summary

**CogniBazaar** is not just an e-commerce platform; it is a highly autonomous, AI-native B2B2C marketplace ecosystem. Designed to facilitate complex multi-vendor workflows, it bridges the gap between wholesale suppliers, retail vendors, and end consumers across **Web, Mobile (iOS/Android), and Desktop (macOS/Windows)**.

Engineered as a robust monorepo utilizing **Turborepo**, the platform seamlessly orchestrates multiple isolated applications while sharing core business logic. It handles high-concurrency traffic, real-time analytics, and semantic AI search, all orchestrated via Kubernetes.

---

## 🏗️ System Architecture

The platform operates on a decoupled, event-driven micro-architecture. Below is the high-level topology of the CogniBazaar ecosystem.

```mermaid
graph TD
    %% Clients
    subgraph Client Layer ["📱 Client Presentation Layer"]
        W(Next.js Storefront)
        A(Next.js Admin/Seller Portal)
        M(Expo React Native iOS/Android)
        D(Tauri Rust macOS/Windows)
    end

    %% Edge / Ingress
    subgraph Infrastructure ["🌐 Kubernetes Ingress & Edge"]
        IG[NGINX Ingress Controller]
        HPA[Horizontal Pod Autoscaler]
        WAF[Web Application Firewall]
    end

    %% Backend
    subgraph Core Engine ["🧠 NestJS Core API (38+ Modules)"]
        AUTH[Auth & Security]
        PAY[Payments & Fraud Detection]
        WS[Realtime WebSockets]
        EXEC[Executive Dashboard & AIOps]
        GAME[Gamification Engine]
        ORDER[Order & Inventory Routing]
    end

    %% AI Layer
    subgraph AI Pipeline ["🤖 AI & ML Layer"]
        INF[Inference Service]
        EMB[Semantic Embeddings Vector DB]
        TRAIN[QLoRA Fine-Tuning Pipeline]
    end

    %% Persistence
    subgraph Data Layer ["💾 Persistence Layer"]
        PG[(PostgreSQL - Primary DB)]
        RED[(Redis - Cache & BullMQ)]
        MIN[(MinIO - Object Storage)]
    end

    %% Connections
    W & A & M & D --> WAF
    WAF --> IG
    IG --> HPA
    HPA --> AUTH & PAY & WS & EXEC & GAME & ORDER
    
    AUTH & PAY & WS & EXEC & GAME & ORDER <--> PG
    AUTH & PAY & WS & EXEC & GAME & ORDER <--> RED
    ORDER <--> MIN
    
    EXEC & PAY --> INF
    INF <--> EMB
    TRAIN -.->|Model Weights| INF

    classDef client fill:#f9f9f9,stroke:#333,stroke-width:2px;
    classDef infra fill:#e1f5fe,stroke:#0288d1,stroke-width:2px;
    classDef core fill:#e8f5e9,stroke:#388e3c,stroke-width:2px;
    classDef ai fill:#fff3e0,stroke:#f57c00,stroke-width:2px;
    classDef data fill:#f3e5f5,stroke:#7b1fa2,stroke-width:2px;

    class W,A,M,D client;
    class IG,HPA,WAF infra;
    class AUTH,PAY,WS,EXEC,GAME,ORDER core;
    class INF,EMB,TRAIN ai;
    class PG,RED,MIN data;
```

### The Omnichannel Client Layer

1. **`apps/web` (The Customer Storefront):** Built with Next.js 15 (App Router). Leverages edge caching, ISR (Incremental Static Regeneration), and React Server Components for sub-second LCP (Largest Contentful Paint).
2. **`apps/admin` (The B2B Seller Control Plane):** A Vite + React SPA designed for heavy data manipulation, real-time charts, and inventory management.
3. **`mobile/` (iOS & Android):** An Expo/React Native application sharing the same core UI tokens, delivering a native shopping experience.
4. **`desktop/` (macOS & Windows):** High-performance desktop clients engineered with **Rust** and **Tauri**, providing deep OS integration for power-sellers and warehouse managers.

### The Brain: NestJS Core API

The backend is a monolithic-structured, domain-driven **NestJS** application housing over 38 distinct operational modules. Key subsystems include:
- **Realtime WS:** WebSockets for live order tracking, chat, and dynamic price updates.
- **AIOps & Executive Dashboard:** Real-time system health, automated anomaly detection, and predictive scaling.
- **Fraud Detection Engine:** Heuristics and ML-based models evaluating transaction risk in real-time.

---

## 🤖 Core Modules & Features Deep Dive

CogniBazaar utilizes proprietary Machine Learning pipelines to augment traditional e-commerce mechanics.

### 1. Semantic Product Discovery (Embeddings)
Traditional keyword search is obsolete. We utilize LLM-generated vector embeddings to understand the *intent* behind a user's search. If a user searches for "warm clothes for a snowy hike", the vector database calculates cosine similarity to match them with insulated jackets and thermal wear, even if the exact keywords are missing.

### 2. Proprietary AI Fine-Tuning (QLoRA)
Our `ai-training/` pipeline utilizes Quantized Low-Rank Adaptation (QLoRA) to continuously fine-tune open-source models on our proprietary datasets (JSONL logs of user interactions, FAQs, and buyer personas). This powers our highly accurate support chatbots and automated product description generators.

### 3. Gamification Engine
To drive B2C retention and B2B seller performance, the `Gamification` module tracks thousands of events via Redis/BullMQ. Buyers earn loyalty tokens for reviews and purchases, while sellers unlock algorithmic platform visibility by maintaining high shipping speeds and low dispute rates.

### 4. Advanced Order & Inventory Routing
When an order contains items from multiple B2B vendors, the system utilizes geospatial routing to calculate the most cost-effective fulfillment centers, splitting the cart dynamically into sub-orders while presenting a unified front to the consumer.

---

## 📸 Visual Walkthrough

We have compiled a comprehensive visual guide to demonstrate how these complex backend systems materialize into beautiful, intuitive user interfaces.

👉 **[Click here to view the full SHOWCASE.md](SHOWCASE.md)** for detailed screenshots of the storefront, real-time analytics, and checkout flows.

---

## 🔐 Enterprise Security

Operating a high-throughput financial and data ecosystem requires military-grade security. 

Our infrastructure leverages **Kubernetes Network Policies**, strict **Tauri Rust memory safety**, and real-time **Fraud Detection**.

For detailed information on our threat modeling, vulnerability reporting, and cryptographic standards, please consult our **[Security Policy (SECURITY.md)](SECURITY.md)**.

---

## 📄 Licensing & Legal

CogniBazaar's public documentation and showcase assets are available under the **MIT License**. This provides maximum flexibility for both commercial and private use, provided the original copyright notice is maintained.

See the **[LICENSE](LICENSE)** file for the full legal text.

---
<div align="center">
  <b>CogniBazaar</b> — Engineered with precision by <a href="https://github.com/gugulothubhavith">Gugulothu Bhavith</a>.
</div>
