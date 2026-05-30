# CrisisIQ - AI-Powered Real-World Decision Intelligence System

CrisisIQ is an enterprise-grade, production-ready platform for real-time crisis intelligence and decision support. Built to serve 1 million+ concurrent users globally across governments, hospitals, logistics companies, insurance firms, and citizens.

## 🏗️ Architecture Overview

CrisisIQ is a distributed microservices architecture built with:

- **Backend**: Node.js/TypeScript with Fastify
- **Frontend**: Next.js 14 with React 18
- **Databases**: PostgreSQL 16 (pgvector), MongoDB, Neo4j
- **Message Queue**: Apache Kafka 3.6+
- **Cache**: Redis 7.2+
- **AI**: Multi-agent orchestration with OpenAI GPT-4o, Claude 3.5, Gemini 1.5
- **Search**: Elasticsearch/OpenSearch
- **Infrastructure**: Kubernetes (EKS), Terraform

## 📁 Project Structure

```
crisisiq/
├── packages/              # Shared libraries
│   ├── shared-types/      # TypeScript interfaces, DTOs, Zod schemas
│   ├── shared-utils/       # Crypto, date, pagination, errors, retry
│   ├── shared-kafka/       # Kafka producer/consumer factories
│   ├── shared-redis/      # Redis client, caching
│   ├── shared-auth/       # JWT, RBAC, OAuth2
│   ├── shared-observability/  # Logging, tracing, metrics
│   ├── shared-ai/         # LLM provider abstractions
│   └── shared-database/    # Prisma schema
├── services/              # Microservices
│   ├── api-gateway/        # Main API gateway
│   ├── auth-service/       # Authentication
│   ├── ai-orchestration/   # Multi-agent AI orchestration
│   ├── knowledge-graph/     # Neo4j graph service
│   ├── rag-service/        # Document retrieval
│   ├── prediction-service/  # ML predictions
│   └── ... (16 total)
├── apps/
│   ├── web/               # Next.js frontend
│   └── admin/             # Admin dashboard
└── infrastructure/
    ├── kubernetes/        # K8s manifests
    ├── helm/               # Helm charts
    └── terraform/          # AWS infrastructure
```

## 🚀 Quick Start

### Prerequisites

- Node.js 18+
- Docker & Docker Compose
- PostgreSQL 16
- Redis 7.2
- Kafka 3.6+

### Installation

```bash
# Clone the repository
git clone https://github.com/your-org/crisisiq.git
cd crisisiq

# Install dependencies
npm install

# Build all packages and services
npm run build

# Start infrastructure
docker-compose up -d postgres redis kafka

# Run database migrations
npx prisma migrate deploy

# Start services
npm run dev
```

## 🔐 API Endpoints

### Authentication
- `POST /api/v1/auth/register` - User registration
- `POST /api/v1/auth/login` - Login
- `POST /api/v1/auth/refresh` - Refresh token
- `POST /api/v1/auth/mfa/setup` - MFA setup

### Crisis Events
- `GET /api/v1/crises` - List crises
- `GET /api/v1/crises/:id` - Crisis details
- `POST /api/v1/crises` - Create crisis (admin)

### AI Analysis
- `POST /api/v1/analysis/query` - Submit query
- `GET /api/v1/analysis/:id` - Get analysis
- `POST /api/v1/analysis/:id/feedback` - Submit feedback

### Alerts
- `GET /api/v1/alerts/feed` - Alert feed
- `POST /api/v1/alerts/subscriptions` - Create subscription

### Knowledge Graph
- `GET /api/v1/knowledge/entities/:type` - Get entities
- `POST /api/v1/knowledge/query` - Run Cypher query

### Predictions
- `POST /api/v1/predictions/flood` - Flood prediction
- `POST /api/v1/predictions/disease` - Disease forecast

## 🤖 AI Agent System

CrisisIQ uses a hierarchical multi-agent architecture:

1. **Planner Agent** - Decomposes user queries into agent tasks
2. **News Intelligence Agent** - Gathers news from Reuters, AP, BBC, CNN
3. **Weather Agent** - Analyzes NOAA, IMD, OpenWeather data
4. **Social Media Agent** - Monitors X, Reddit, Telegram
5. **Health Agent** - Tracks WHO, CDC disease surveillance
6. **Economic Agent** - Analyzes IMF, World Bank data
7. **Knowledge Graph Agent** - Queries Neo4j relationships
8. **RAG Agent** - Retrieves relevant documents
9. **Prediction Agent** - Runs ML models
10. **Critic Agent** - Verifies and cross-checks outputs

## 📊 Features

- **Real-time Crisis Detection** - Kafka-powered stream processing
- **Multi-Agent AI Orchestration** - DAG-based execution
- **Vector Search RAG** - Pinecone/Weaviate/Pgvector
- **Knowledge Graph** - Neo4j with 100M+ nodes
- **Probabilistic Forecasting** - XGBoost, TFT, LSTM, GNN
- **WebSocket Streaming** - Real-time updates
- **Multi-channel Alerts** - Email, SMS, Push, WhatsApp
- **Role-based Access** - RBAC/ABAC enforcement
- **Circuit Breakers** - Graceful degradation
- **Observability** - Prometheus, Grafana, Loki, Jaeger

## 🔒 Security

- JWT with RS256 signing
- Argon2id password hashing
- MFA with TOTP
- OAuth2 (Google, Microsoft)
- Rate limiting per tier
- Input validation with Zod
- SQL/Cypher injection prevention
- CSRF/XSS protection
- Field-level encryption

## 📈 Performance

- Sub-200ms API latency
- Sub-5s AI query response
- Sub-50ms WebSocket latency
- 99.99% uptime SLA
- Horizontal auto-scaling
- Redis caching
- Kafka consumer lag monitoring

## 🧪 Testing

```bash
# Run unit tests
npm run test

# Run integration tests
npm run test:integration

# Run with coverage
npm run test -- --coverage
```

## 🚢 Deployment

### Kubernetes

```bash
# Apply manifests
kubectl apply -f infrastructure/kubernetes/

# With Helm
helm install crisisiq infrastructure/helm/crisisiq
```

### Terraform (AWS EKS)

```bash
cd infrastructure/terraform
terraform init
terraform plan
terraform apply
```

## 📝 License

Proprietary - All rights reserved
