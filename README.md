# ProjectTestAWS

Projeto de portfolio para demonstrar uma arquitetura serverless compativel com AWS usando LocalStack.

## Objetivo

Simular localmente um fluxo comum de microsservicos/event-driven:

```text
Cliente
  -> Lambda createOrder
  -> DynamoDB Orders
  -> SNS order-created
  -> SQS process-order
  -> Lambda processOrder
  -> logs no terminal / LocalStack
```

## Servicos estudados

- AWS Lambda: handlers `create-order` e `process-order`
- DynamoDB: tabela `Orders`
- SNS: topico `order-created`
- SQS: fila `process-order`
- CloudWatch: conceito de observabilidade e logs das Lambdas
- LocalStack: emulacao local de servicos AWS sem provisionar recursos reais

## Requisitos

- Node.js
- npm
- Docker Desktop
- LocalStack CLI (`lstk`) ou Docker Compose

> No Windows, se o PowerShell bloquear `npm.ps1`, use os comandos com `cmd /c`.

## Setup

Instale as dependencias:

```powershell
cmd /c npm install
```

Crie o arquivo `.env` a partir do exemplo:

```powershell
Copy-Item .env.example .env
```

Se voce usa `lstk`, inicie o LocalStack:

```powershell
lstk start
```

Alternativa com Docker Compose:

```powershell
docker compose up -d
```

Prepare DynamoDB, SNS e SQS:

```powershell
cmd /c npm run bootstrap
```

Rode o fluxo completo:

```powershell
cmd /c npm run test:flow
```

## O que mostrar para o recrutador

- O README com a arquitetura
- O codigo das Lambdas
- O script de bootstrap criando recursos AWS-like
- O output do `npm run test:flow`
- Um print do LocalStack mostrando DynamoDB, SNS e SQS
- Uma explicacao curta: "Nao usei uma conta AWS real por restricao de cartao, entao simulei a arquitetura com LocalStack, mantendo os mesmos conceitos e SDKs da AWS."
