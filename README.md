# Cloud-Native E-Commerce Platform

A production-style e-commerce backend system using **microservices architecture**, designed for deployment on **AWS with Docker, Kubernetes (EKS), and Jenkins CI/CD**.

## 🏗️ Architecture Overview

```
Client (Web / Postman)
        |
   ALB / API Gateway
        |
   EKS (Kubernetes Cluster)
        |
------------------------------------------------
| Auth | User | Product | Order | Payment | Notification |
------------------------------------------------
        |
 Databases (PostgreSQL per service)
        |
 SQS (Async notifications)
```

## 🧱 Microservices

| Service | Port | Description |
|---------|------|-------------|
| API Gateway | 3000 | Routes requests, rate limiting |
| Auth Service | 3001 | JWT authentication, signup/login |
| User Service | 3002 | Profile & address management |
| Product Service | 3003 | Product catalog, categories, inventory |
| Order Service | 3004 | Order placement & tracking |
| Payment Service | 3005 | Payment processing (mock Stripe) |
| Notification Service | 3006 | Email notifications via SQS |

## 🛠️ Tech Stack

- **Backend**: Node.js with Express
- **Authentication**: JWT with bcrypt
- **Database**: PostgreSQL (per service)
- **Message Queue**: AWS SQS
- **Containerization**: Docker
- **Orchestration**: Kubernetes (EKS)
- **CI/CD**: Jenkins
- **Cloud**: AWS (EKS, ECR, RDS, SQS, S3, CloudWatch)

## 📁 Project Structure

```
ecom/
├── services/
│   ├── api-gateway/
│   ├── auth-service/
│   ├── user-service/
│   ├── product-service/
│   ├── order-service/
│   ├── payment-service/
│   └── notification-service/
├── kubernetes/
│   ├── deployments/
│   ├── services/
│   ├── configmaps/
│   └── secrets/
├── jenkins/
│   └── Jenkinsfile
├── docker-compose.yml
└── README.md
```

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- Docker & Docker Compose
- PostgreSQL (or use Docker)

### Local Development

1. **Clone and install dependencies**
```bash
# Install dependencies for all services
npm run install:all
```

2. **Start with Docker Compose**
```bash
docker-compose up -d
```

3. **Or run services individually**
```bash
cd services/auth-service && npm run dev
```

### Environment Variables

Each service requires a `.env` file. See `.env.example` in each service directory.

## 📡 API Endpoints

### Auth Service (3001)
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `POST /api/auth/refresh` - Refresh token
- `GET /api/auth/me` - Get current user

### User Service (3002)
- `GET /api/users/profile` - Get profile
- `PUT /api/users/profile` - Update profile
- `POST /api/users/addresses` - Add address
- `GET /api/users/addresses` - List addresses

### Product Service (3003)
- `GET /api/products` - List products
- `GET /api/products/:id` - Get product
- `POST /api/products` - Create product (Admin)
- `PUT /api/products/:id` - Update product (Admin)
- `DELETE /api/products/:id` - Delete product (Admin)
- `GET /api/categories` - List categories

### Order Service (3004)
- `POST /api/orders` - Create order
- `GET /api/orders` - List user orders
- `GET /api/orders/:id` - Get order details
- `PUT /api/orders/:id/status` - Update status (Admin)

### Payment Service (3005)
- `POST /api/payments` - Process payment
- `GET /api/payments/:orderId` - Get payment status
- `POST /api/payments/webhook` - Payment webhook

## 🔐 Authentication

All protected routes require JWT token in Authorization header:
```
Authorization: Bearer <token>
```

## 🐳 Docker Commands

```bash
# Build all images
docker-compose build

# Start all services
docker-compose up -d

# View logs
docker-compose logs -f <service-name>

# Stop all services
docker-compose down
```

## ☸️ Kubernetes Deployment

```bash
# Apply all manifests
kubectl apply -f kubernetes/

# Check deployments
kubectl get deployments

# Check services
kubectl get services

# View logs
kubectl logs -f deployment/<service-name>
```

## 🔁 CI/CD Pipeline

Jenkins pipeline stages:
1. **Checkout** - Pull code from GitHub
2. **Test** - Run unit tests
3. **Build** - Build Docker images
4. **Push** - Push to AWS ECR
5. **Deploy** - Deploy to EKS
6. **Smoke Test** - Run Postman/Newman tests

## 📊 Monitoring

- **CloudWatch** - Logs and metrics
- **Health Checks** - `/health` endpoint on each service

## 🧪 Testing

```bash
# Run tests for all services
npm run test:all

# Run tests for specific service
cd services/auth-service && npm test
```

## 📝 License

MIT
