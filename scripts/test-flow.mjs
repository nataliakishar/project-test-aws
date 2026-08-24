import { readFile } from "node:fs/promises";
import { GetCommand } from "@aws-sdk/lib-dynamodb";
import {
  DeleteMessageCommand,
  ReceiveMessageCommand
} from "@aws-sdk/client-sqs";
import { dynamo, sqs } from "../src/aws-clients.mjs";

const resources = JSON.parse(await readFile(".localstack/resources.json", "utf8"));
process.env.TABLE_NAME = resources.tableName;
process.env.ORDER_EVENTS_TOPIC_ARN = resources.topicArn;

const { handler: createOrder } = await import("../src/handlers/create-order.mjs");
const { handler: processOrder } = await import("../src/handlers/process-order.mjs");

const response = await createOrder({
  body: JSON.stringify({
    customerId: "customer-001",
    amount: 149.9
  })
});

const order = JSON.parse(response.body);
console.log("Create order response:");
console.log(JSON.stringify(order, null, 2));

const messages = await sqs.send(new ReceiveMessageCommand({
  QueueUrl: resources.queueUrl,
  MaxNumberOfMessages: 10,
  WaitTimeSeconds: 2
}));

if (!messages.Messages?.length) {
  throw new Error("No SQS messages received");
}

await processOrder({
  Records: messages.Messages.map((message) => ({
    messageId: message.MessageId,
    receiptHandle: message.ReceiptHandle,
    body: message.Body
  }))
});

for (const message of messages.Messages) {
  await sqs.send(new DeleteMessageCommand({
    QueueUrl: resources.queueUrl,
    ReceiptHandle: message.ReceiptHandle
  }));
}

const storedOrder = await dynamo.send(new GetCommand({
  TableName: resources.tableName,
  Key: { orderId: order.orderId }
}));

console.log("Stored order after processing:");
console.log(JSON.stringify(storedOrder.Item, null, 2));
