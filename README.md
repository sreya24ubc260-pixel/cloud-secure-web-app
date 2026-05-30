# Cloud Secure Web Application with DevSecOps Integration-Luxe Home decor Ecommerce website

## 🎓 Capstone Project Metadata
* **Student Name:** Sreya
* **Email Identifier:** sreya.24ubc260@mariancollege.org
* **Institution:** Marian College Kuttikkanam (Autonomous)
* **Department:** Department of Computer Applications (BCA)
* **Training & Evaluation Partner:** ipsr solutions ltd
* **Production Live Endpoint:** https://13.212.233.17

---

## 🏛️ Architecture Overview
The application is deployed using a decoupled **3-Tier Cloud Infrastructure** within an isolated AWS Virtual Private Cloud (VPC) to ensure high availability and security compliance:

1. **Web Ingress Tier:** Uses an internet-facing **AWS Application Load Balancer (ALB)** to manage and distribute traffic arriving from public edge routes.
2. **Compute Tier:** Features an **Amazon EC2** instance running an internal **Nginx** web server configured as a reverse proxy. This layout proxies incoming requests to a decoupled background **Node.js** application process supervised continuously by the **PM2** process engine.
3. **Persistence Tier:** Uses an **Amazon RDS MySQL** database instance, which is completely isolated in a private data subnet with direct public internet access disabled.

---

## 🔒 Applied Security Defenses (DevSecOps)
* **Stateful Firewall Filtering:** Security groups reject public incoming connections for the data layer; the managed MySQL database cluster (Port 3306) accepts traffic **exclusively** from the application compute tier's security group ID.
* **Transport Layer Security (TLS):** Nginx is configured to intercept plaintext HTTP requests on Port 80 and execute a permanent 301 redirect to establish encrypted HTTPS communication streams.
* **Cryptographic Data Hardening:** Raw user passwords are fully protected inside the database tier using the **bcrypt** cryptographic library with a work factor hash rating of 10 (`$2b$10$`).
* **Session Management:** Secure, stateless identity validation is implemented across system endpoints using signed **JSON Web Tokens (JWT)** passed via authorization header blocks.

---

## 🚀 DevOps Automation (CI/CD Pipeline)
Continuous Integration and Deployment are managed natively through **GitHub Actions** workflows (`.github/workflows/deploy.yml`):
* **Trigger:** Automates a build execution runner instantly on every branch `push` event.
* **Execution:** Installs node modules, validates package compilation rules, and runs structural code syntax checks.
* **Deployment:** Securely opens a terminal connection to synch codebase modifications smoothly down onto the production environment.

---

## 🛠️ Technology Stack & Dependencies
* **Cloud Platform:** Amazon Web Services (AWS VPC, EC2, RDS, CloudWatch)
* **Web Server Proxy:** Nginx (Reverse Proxy Mapping)
* **Runtime Environment:** Node.js, Express.js
* **Process Supervisor:** PM2 (Uptime & Lifecycle Monitoring)
* **Database System:** MySQL Community Edition
* **Identity Management:** JSON Web Tokens (jsonwebtoken)
* **Encryption Utilities:** bcrypt

---

## 💻 Local Quickstart Installation
To clone and run this application repository locally for maintenance:

1. **Clone the project repository:**
   ```bash
   git clone [https://github.com/sreya24ubc260-pixel/cloud-secure-web-app.git](https://github.com/sreya24ubc260-pixel/cloud-secure-web-app.git)
   cd cloud-secure-web-app
