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

> O Docker precisa estar em execucao e com suporte a containers Linux. No Windows, isso normalmente requer virtualizacao habilitada e o backend WSL 2.

### Alternativa sem Docker local

Se o computador nao puder executar virtualizacao, abra este repositorio em um GitHub Codespace ou em outra maquina com Docker. Os comandos abaixo devem ser executados nesse ambiente remoto.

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

## Interface local

Com o LocalStack ativo e os recursos preparados, inicie a API e a interface:

```powershell
cmd /c npm run bootstrap
cmd /c npm run dev
```

Abra `http://localhost:3000`. Preencha cliente e valor e clique em **Criar pedido**. A interface chama a API Node.js, o pedido e o evento passam por DynamoDB, SNS e SQS, e o worker atualiza o status para `PROCESSED`.

Para verificar a API diretamente:

```powershell
curl http://localhost:3000/health
```

O servidor local representa a futura camada de API Gateway + Lambda. Nesta etapa, ele roda como um processo Node.js no Codespace; o deploy desses componentes na AWS sera feito separadamente, passo a passo.

## Partes importantes

- O README com a arquitetura
- O codigo das Lambdas
- O script de bootstrap criando recursos AWS-like
- O output do `npm run test:flow`
- Um print do LocalStack mostrando DynamoDB, SNS e SQS
- Uma explicacao curta: "Nao usei uma conta AWS real; simulei a arquitetura com LocalStack, mantendo os mesmos conceitos e SDKs da AWS."
