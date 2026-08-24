import { PutCommand } from "@aws-sdk/lib-dynamodb";
import { PublishCommand } from "@aws-sdk/client-sns";
import { dynamo, sns } from "../aws-clients.mjs";

const tableName = process.env.TABLE_NAME || "Orders";
const topicArn = process.env.ORDER_EVENTS_TOPIC_ARN;

export async function handler(event = {}) {
  if (!topicArn) {
    throw new Error("ORDER_EVENTS_TOPIC_ARN is required");
  }

  const body = parseBody(event.body);
  const now = new Date().toISOString();
  const order = {
    orderId: body.orderId || crypto.randomUUID(),
    customerId: body.customerId,
    amount: Number(body.amount),
    status: "CREATED",
    createdAt: now,
    updatedAt: now
  };

  validateOrder(order);

  await dynamo.send(new PutCommand({
    TableName: tableName,
    Item: order,
    ConditionExpression: "attribute_not_exists(orderId)"
  }));

  await sns.send(new PublishCommand({
    TopicArn: topicArn,
    Subject: "OrderCreated",
    Message: JSON.stringify({
      eventType: "OrderCreated",
      orderId: order.orderId,
      customerId: order.customerId,
      amount: order.amount,
      createdAt: order.createdAt
    })
  }));

  console.log("order created", { orderId: order.orderId });

  return {
    statusCode: 201,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(order)
  };
}

function parseBody(body) {
  if (!body) return {};
  if (typeof body === "object") return body;
  return JSON.parse(body);
}

function validateOrder(order) {
  if (!order.customerId) {
    throw new Error("customerId is required");
  }

  if (!Number.isFinite(order.amount) || order.amount <= 0) {
    throw new Error("amount must be greater than zero");
  }
}
