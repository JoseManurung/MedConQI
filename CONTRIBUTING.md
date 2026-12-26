# Contributing to MedConQI

Thank you for your interest in contributing to **MedConQI**! This repository is a hybrid MERN + Python FastAPI portfolio and research project, so external changes are reviewed carefully—especially around clinical triage logic, authentication, and privacy guardrails.

## Getting Started

1. **Fork the repository**
   Click the **Fork** button at the top-right of this GitHub repository to create a copy under your own GitHub account.

2. **Clone your fork**
   ```bash
   git clone https://github.com/YOUR_USERNAME/MedConQI.git
   cd MedConQI
   ```

3. **Create a new branch**
   ```bash
   git checkout -b feature/my-feature
   ```

4. **Set up environment & run locally**
   - Copy `.env.example` to `.env` in `Backend/` and `Frontend/` (never commit `.env`).
   - Run the 3 services locally (`ML-Service/`, `Backend/`, `Frontend/`) or use Docker Compose as documented in `README.md`.

5. **Make your changes & commit**
   ```bash
   git add .
   git commit -m "feat: describe your change clearly"
   ```

6. **Push to your fork & open a Pull Request**
   ```bash
   git push origin feature/my-feature
   ```
   Then go to your fork on GitHub and click **Compare & pull request**.

## Guidelines
- Keep changes scoped to the relevant service (`Frontend/`, `Backend/`, or `ML-Service/`).
- Keep English documentation and concise code comments consistent with the repository.
- **Never** commit `.env` files, API keys, JWT secrets, database dumps, or real patient data.
- Do not weaken RBAC checks, `UU PDP No. 27/2022` audit logging, or deterministic Red-Flag triage rules without prior discussion.
- Keep consultation rating flows free of in-app payments or tipping logic.

## Reporting Bugs or Issues
When opening an issue, please include your OS, Node.js/Python versions, whether you ran on local host or Docker (noting CPU AVX constraints for MongoDB), and clear steps to reproduce.