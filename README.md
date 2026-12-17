# TradePamoja

**Empowering Small-Scale Traders Through Collective Purchasing**

TradePamoja is a web-based collective purchasing platform designed to help small-scale traders combine their purchasing power, access wholesale prices, and reduce the cost of acquiring goods.

The platform connects traders with verified suppliers and enables them to participate in shared purchasing groups. Instead of purchasing goods individually at higher prices, traders can join forces, select the products and quantities they need, and benefit from bulk purchasing.

TradePamoja is initially focused on the Kenyan market, with the potential to expand across Africa.

---

## Table of Contents

- [Project Overview](#project-overview)
- [Key Features](#key-features)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Project Structure](#project-structure)
- [User Roles](#user-roles)
- [How TradePamoja Works](#how-tradepamoja-works)
- [Getting Started](#getting-started)
- [Environment Configuration](#environment-configuration)
- [Running the Application](#running-the-application)
- [M-Pesa Integration](#m-pesa-integration)
- [API Overview](#api-overview)
- [Testing](#testing)
- [Security Considerations](#security-considerations)
- [Future Improvements](#future-improvements)
- [License](#license)

---

## Application Screenshots

The following screenshots showcase the main interfaces and functionality of TradePamoja.

### 1. Public Homepage

![TradePamoja Homepage](docs/screenshots/01-homepage.jpeg)

### 2. How TradePamoja Works

![How TradePamoja Works](docs/screenshots/02-how-it-works.jpeg)

### 3. User Registration

![Registration Page](docs/screenshots/03-registration.jpeg)

### 4. User Login

![Login Page](docs/screenshots/04-login.jpeg)

### 5. Products Marketplace

![Products Marketplace](docs/screenshots/05-products-marketplace.jpeg)

### 6. Suppliers

![Suppliers Page](docs/screenshots/06-suppliers.jpeg)

### 7. Trader Dashboard

![Trader Dashboard](docs/screenshots/07-trader-dashboard.jpeg)

### 8. Trader Dashboard - Additional View

![Trader Dashboard Details](docs/screenshots/08-trader-dashboard-details.jpeg)

### 9. Supplier Dashboard

![Supplier Dashboard](docs/screenshots/09-supplier-dashboard.jpeg)

### 10. Purchasing Groups

![Purchasing Groups](docs/screenshots/10-purchasing-groups.jpeg)

### 11. Joining a Purchasing Group

![Join Purchasing Group](docs/screenshots/11-join-group.jpeg)

### 12. My Groups

![My Groups](docs/screenshots/12-my-groups.jpeg)

### 13. My Groups - Additional View

![My Groups Details](docs/screenshots/13-my-groups-details.jpeg)

### 14. My Orders

![My Orders](docs/screenshots/14-my-orders.jpeg)

### 15. My Allocations

![My Allocations](docs/screenshots/15-my-allocations.jpeg)

### 16. Payment History

![Payment History](docs/screenshots/16-payment-history.png)
## Project Overview

Small-scale traders often purchase goods in relatively small quantities, making it difficult to access competitive wholesale prices. TradePamoja addresses this challenge by providing a shared purchasing environment where multiple traders can participate in a single purchasing group.

The platform allows verified suppliers to list products while traders browse available products, create or join purchasing groups, select quantities, and make payments.

Each purchasing group is associated with one supplier but can contain multiple products. This enables traders to combine different product requirements within the same collective purchase.

TradePamoja also provides order management, purchasing allocations, and payment tracking to support the purchasing process.

## Key Features

### 1. User Authentication and Account Management
- User registration and login.
- JWT-based authentication.
- Role-based access for traders, suppliers, and administrators.
- Protected frontend routes.
- Access and refresh token handling.

### 2. Supplier Management
- Supplier profile creation and management.
- Supplier verification status.
- Supplier information and product listings.
- Supplier dashboard for managing business activities.

### 3. Product Marketplace
- Browse available products from suppliers.
- Product categorization.
- Product images and descriptions.
- Product availability management.
- Product price and minimum order quantity information.
- Product creation, editing, and deletion by authorized suppliers.
- Product filtering and marketplace browsing.

### 4. Collective Purchasing Groups
- Create purchasing groups as a trader or supplier.
- Join existing open groups as a trader.
- Associate multiple products with one purchasing group.
- Select individual product quantities.
- Track group purchasing progress.
- Support delivery and collection preferences.
- Manually close purchasing groups or close them when their deadlines expire.

### 5. Order Management
- Generate orders from closed purchasing groups.
- Track order status.
- Supplier order management.
- Supplier order approval workflow.
- View individual trader allocations.
- Track purchasing and order information.

### 6. M-Pesa Payment Integration
- Safaricom Daraja API integration.
- M-Pesa STK Push payment initiation.
- Payment status tracking.
- Payment callback processing.
- Callback retry and reconciliation support.

### 7. User Dashboards
- Trader dashboard.
- Supplier dashboard.
- Purchasing group management.
- Order management.
- Payment history and tracking.
- Role-specific functionality.

---

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React 19 |
| Frontend tooling | Vite 8 |
| Styling | Bootstrap 5 and custom CSS |
| Icons | Bootstrap Icons |
| HTTP requests | Axios |
| Routing | React Router DOM |
| Backend | Python and Django 5.2 |
| API framework | Django REST Framework |
| Authentication | SimpleJWT |
| Database | MySQL |
| Database connectivity | PyMySQL |
| Image processing | Pillow |
| Environment configuration | python-dotenv |
| Payment integration | Safaricom Daraja API |
| Development environment | PyCharm and Visual Studio Code |
| Version control | Git and GitHub |

---

## System Architecture

TradePamoja follows a client-server architecture.

1. The React frontend provides the user interface and communicates with the backend through HTTP API requests.
2. The Django REST Framework backend handles application logic, authentication, permissions, purchasing workflows, orders, and payments.
3. MySQL stores application data.
4. Safaricom Daraja provides the M-Pesa payment integration.

**Architecture overview:**

```text
          USERS
     Traders / Suppliers
             |
             v
    REACT FRONTEND
       React + Vite
             |
        HTTP / REST
             |
             v
    DJANGO REST API
       Django 5.2
             |
      +------+------+
      |      |      |
      v      v      v
    MySQL  JWT   Business
   Database Auth   Logic
             |
             v
      M-PESA DARAJA
       STK Push
       Callbacks
```

---

## Project Structure

The project is organized into separate frontend and backend directories.

```text
TRADEPAMOJA/
|
|-- backend/
|   |
|   |-- accounts/
|   |-- suppliers/
|   |-- products/
|   |-- purchasing/
|   |-- orders/
|   |-- payments/
|   |-- config/
|   |
|   |-- media/
|   |-- manage.py
|   |-- requirements.txt
|   |-- .env
|
|-- frontend/
|   |
|   |-- public/
|   |-- src/
|   |   |
|   |   |-- assets/
|   |   |-- Components/
|   |   |-- context/
|   |   |-- pages/
|   |   |-- services/
|   |
|   |-- package.json
|   |-- vite.config.js
|
|-- .gitignore
|-- README.md
```

### Backend Applications

| Application | Responsibility |
|---|---|
| accounts | User accounts, authentication, and dashboards |
| suppliers | Supplier profiles and verification |
| products | Product listings and management |
| purchasing | Purchasing groups, memberships, and group products |
| orders | Order generation, allocations, and supplier approvals |
| payments | M-Pesa integration and payment processing |
| config | Main Django project configuration and URL routing |

### Frontend

The frontend contains React pages, reusable components, authentication context, API services, and styling.

---

## User Roles

TradePamoja supports three main user roles.

### Trader
- Register and log in.
- Browse products and suppliers.
- Create purchasing groups.
- Join existing purchasing groups.
- Select product quantities.
- View purchasing allocations.
- Make payments through M-Pesa.
- Track orders and payment status.

### Supplier
- Manage supplier profile information.
- Participate in the supplier verification process.
- Create and manage product listings.
- Create purchasing groups.
- Monitor purchasing group progress.
- View and manage generated orders.
- Approve orders.

### Administrator
- Access the Django administration interface.
- Manage application records and administrative activities.

---

## How TradePamoja Works

The main purchasing workflow follows these steps:

1. A supplier registers and establishes a supplier profile.
2. The supplier completes the verification process.
3. A verified supplier lists products with their prices and minimum order quantities.
4. Traders browse available products.
5. A trader or supplier creates a purchasing group associated with one supplier.
6. Traders join the group and select the products and quantities they want to purchase.
7. The group accumulates participating traders' product requirements.
8. The group is closed by an authorized party or when its deadline expires.
9. An order is generated from the closed group.
10. The supplier reviews and approves the order.
11. Traders complete their payments through the M-Pesa payment workflow.
12. Traders can view their purchasing allocations and payment information.

---

## Getting Started

Follow these instructions to set up TradePamoja on a local development machine.

### Prerequisites

Install the following software before proceeding:

- Python 3.12 or a compatible Python version.
- Node.js and npm.
- MySQL Server.
- Git.

You should also have a code editor such as PyCharm or Visual Studio Code.

### 1. Clone the Repository

```bash
git clone <repository-url>
```

Navigate into the project directory:

```bash
cd TRADEPAMOJA
```

Replace `<repository-url>` with the actual GitHub repository URL.

### 2. Set Up the Backend

Navigate into the backend directory:

```bash
cd backend
```

Create a Python virtual environment:

```bash
python -m venv .venv
```

Activate it using PowerShell:

```powershell
.\.venv\Scripts\Activate.ps1
```

Install the required Python packages:

```bash
python -m pip install -r requirements.txt
```

### 3. Set Up the MySQL Database

Open your MySQL command-line client and create the database:

```sql
CREATE DATABASE tradepamoja
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;
```

Make sure your MySQL username and password are available for the backend configuration.

### 4. Configure Environment Variables

Create a `.env` file inside the `backend/` directory.

Use the following template:

```env
DJANGO_SECRET_KEY=replace-with-your-secret-key

DB_NAME=tradepamoja
DB_USER=your_mysql_username
DB_PASSWORD=your_mysql_password
DB_HOST=localhost
DB_PORT=3306

MPESA_ENVIRONMENT=sandbox
MPESA_CONSUMER_KEY=
MPESA_CONSUMER_SECRET=
MPESA_SHORTCODE=
MPESA_PASSKEY=
MPESA_CALLBACK_URL=
```

Replace the placeholder values with your own configuration.

**Important:** Never upload your actual `.env` file, database passwords, Django secret key, or Daraja API credentials to GitHub.

### 5. Apply Database Migrations

While inside the `backend/` directory, run:

```bash
python manage.py migrate
```

Create an administrator account:

```bash
python manage.py createsuperuser
```

### 6. Start the Backend Server

```bash
python manage.py runserver
```

The Django backend will be available at:

```text
http://127.0.0.1:8000/
```

The API base URL is:

```text
http://127.0.0.1:8000/api/
```

---

## Running the Frontend

Open a separate terminal window.

Navigate to the frontend directory:

```bash
cd TRADEPAMOJA/frontend
```

Install the frontend dependencies:

```bash
npm install
```

Start the Vite development server:

```bash
npm run dev
```

The frontend will normally be available at:

```text
http://localhost:5173/
```

Keep both the Django backend and Vite frontend running during local development.

---

## M-Pesa Integration

TradePamoja integrates with the Safaricom Daraja API to support M-Pesa payments.

The integration supports:

- Daraja API authentication.
- STK Push payment initiation.
- M-Pesa payment callbacks.
- Payment status updates.
- Callback retry and reconciliation mechanisms.

The project uses the Daraja sandbox environment for development and testing.

For local callback testing, an HTTPS callback URL can be provided through a tunnelling service such as ngrok.

**Note:** Sandbox integration and successful test transactions do not automatically mean the application is configured for live production payments. Production use requires the appropriate Safaricom credentials, configuration, callback setup, and testing.

---

## API Overview

The backend exposes REST API endpoints for the different application modules.

Examples of API resources include:

| Endpoint | Purpose |
|---|---|
| `/api/products/` | Product marketplace and product management |
| `/api/groups/` | Purchasing group management |
| `/api/memberships/` | Purchasing group memberships |
| `/api/my-allocations/` | Trader purchasing allocations |
| `/api/suppliers/my-profile/` | Supplier profile management |
| `/api/supplier-orders/` | Supplier order management |
| `/api/orders/<id>/approve/` | Supplier order approval |
| `/api/payments/my-payments/` | Payment history |
| `/api/me/` | Authenticated user information |

The API uses JWT authentication for protected resources.

The complete endpoint definitions and permissions are maintained in the respective Django application URL and view files.

---

## Testing

### Backend Tests

From the `backend/` directory, run:

```bash
python manage.py test
```

### Frontend Production Build

From the `frontend/` directory, run:

```bash
npm run build
```

### Frontend Linting

```bash
npm run lint
```

These commands can be used to check backend tests, compile the frontend for production, and run frontend linting.

---

## Security Considerations

TradePamoja incorporates several security-related measures:

- JWT-based user authentication.
- Role-based access control.
- Protected frontend routes.
- Backend permission checks.
- Supplier verification requirements for product management.
- Environment-based configuration for sensitive credentials.
- Protected purchasing and order workflows.
- Payment callback processing and reconciliation.

Sensitive credentials should always remain outside the source code repository.

---

## Future Improvements

Potential areas for future development include:

- Production deployment and hosting.
- Live Safaricom M-Pesa payment configuration.
- Enhanced supplier and trader analytics.
- Email and SMS notifications.
- Improved delivery and logistics coordination.
- Additional payment methods.
- Expanded marketplace capabilities.
- Expansion into other African markets.

---

## License

No open-source license has been specified for this project. All rights are reserved unless a license is added.

---

## Project Information

**Project Name:** TradePamoja  
**Project Type:** Web-Based Collective Purchasing Platform  
**Primary Market:** Kenya  
**Development Context:** eMobilis Web Development Final Assessment  
**Frontend:** React and Vite  
**Backend:** Django REST Framework  
**Database:** MySQL  
**Payment Integration:** Safaricom Daraja API (M-Pesa)

**TradePamoja — Together We Buy Better.**