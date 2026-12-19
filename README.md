# SecureWard — Decentralized P2P Emergency & ICU Bed Management System

Prototype implementation and academic documentation for **SecureWard**, a serverless, offline-first peer-to-peer hospital coordination system using **Yjs CRDTs**, **WebRTC (`y-webrtc`)**, and a **SHA-256 hash-chained audit log** to eliminate centralized database single points of failure.

- **Authors:** Fatima Al-Hayajneh, Waad Abu Zaitoun, Razan Al-Laham
- **Supervisor:** Dr. Safaa Bataineh (Department of Computer Engineering, Yarmouk University)
- **Context:** Graduation Project (2025/2026) & IEEE ICSIE 2026 publication

## Repository Contents

- `bed-sync.js` — Core Yjs-backed patient/bed state management, `y-webrtc` room sync (`secure-ward-room`), SHA-256 hash-chain audit logging, and JSON persistence.
- `run-test.js` — Local test runner script.
- `patients-data.json` — Sample/synthetic test dataset (includes example records and audit blocks).
- `package.json` / `package-lock.json` — Node.js dependencies (`yjs`, `y-webrtc`).
- `docs/` — IEEE presentation, Scientific Day poster, and graduation report materials.

## Quick Start (Local Core)

npm install
node bed-sync.js

## Evaluation Highlights (LAN Testbed)

| Peers | Sync Latency | Memory | Hash Verification |
| :--- | :--- | :--- | :--- |
| 2 | 42 ± 5 ms | 58.2 MB | 1.8 ms |
| 4 | 68 ± 9 ms | 61.4 MB | 2.1 ms |
| 8 | 114 ± 14 ms | 64.8 MB | 2.6 ms |

- Pharmacist-to-physician update propagation: **62 ms** (no reload)
- Tamper detection & localization: **0.10 ms**

## Prototype Notes & Limitations

- Proof-of-concept scoped to local/trusted environments; `patients-data.json` contains synthetic test entries and should not be used with real clinical data.
- Full HL7 FHIR compliance, per-user cryptographic authentication, and private TURN infrastructure are documented as future work.
