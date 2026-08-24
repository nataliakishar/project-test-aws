import {
  CreateTableCommand,
  DescribeTableCommand,
  ResourceNotFoundException,
  waitUntilTableExists
} from "@aws-sdk/client-dynamodb";
import {
  CreateTopicCommand,
  SubscribeCommand
} from "@aws-sdk/client-sns";
import {
  CreateQueueCommand,
  GetQueueAttributesCommand,
  SetQueueAttributesCommand
} from "@aws-sdk/client-sqs";
import { mkdir, writeFile } from "node:fs/promises";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { sns, sqs, config } from "../src/aws-clients.mjs";

const tableName = process.env.TABLE_NAME || "Orders";
const topicName = process.env.TOPIC_NAME || "order-created";
const queueName = process.env.QUEUE_NAME || "process-order";
const dynamoClient = new DynamoDBClient(config);

await createTableIfNeeded();

const { TopicArn } = await sns.send(new CreateTopicCommand({ Name: topicName }));
const { QueueUrl } = await sqs.send(new CreateQueueCommand({ QueueName: queueName }));

const queueAttributes = await sqs.send(new GetQueueAttributesCommand({
  QueueUrl,
  AttributeNames: ["QueueArn"]
}));
const QueueArn = queueAttributes.Attributes.QueueArn;

await allowSnsToSendMessages({ QueueUrl, QueueArn, TopicArn });

const subscription = await sns.send(new SubscribeCommand({
  TopicArn,
  Protocol: "sqs",
  Endpoint: QueueArn
}));

await mkdir(".localstack", { recursive: true });
await writeFile(".localstack/resources.json", JSON.stringify({
  tableName,
  topicName,
  topicArn: TopicArn,
  queueName,
  queueUrl: QueueUrl,
  queueArn: QueueArn,
  subscriptionArn: subscription.SubscriptionArn
}, null, 2));

console.log("LocalStack resources ready");
console.log(JSON.stringify({
  tableName,
  topicArn: TopicArn,
  queueUrl: QueueUrl
}, null, 2));

async function createTableIfNeeded() {
  try {
    await dynamoClient.send(new DescribeTableCommand({ TableName: tableName }));
    console.log(`DynamoDB table already exists: ${tableName}`);
    return;
  } catch (error) {
    if (!(error instanceof ResourceNotFoundException)) {
      throw error;
    }
  }

  await dynamoClient.send(new CreateTableCommand({
    TableName: tableName,
    AttributeDefinitions: [
      { AttributeName: "orderId", AttributeType: "S" }
    ],
    KeySchema: [
      { AttributeName: "orderId", KeyType: "HASH" }
    ],
    BillingMode: "PAY_PER_REQUEST"
  }));

  await waitUntilTableExists(
    { client: dynamoClient, maxWaitTime: 30 },
    { TableName: tableName }
  );

  console.log(`DynamoDB table created: ${tableName}`);
}

async function allowSnsToSendMessages({ QueueUrl, QueueArn, TopicArn }) {
  const policy = {
    Version: "2012-10-17",
    Statement: [
      {
        Effect: "Allow",
        Principal: "*",
        Action: "sqs:SendMessage",
        Resource: QueueArn,
        Condition: {
          ArnEquals: {
            "aws:SourceArn": TopicArn
          }
        }
      }
    ]
  };

  await sqs.send(new SetQueueAttributesCommand({
    QueueUrl,
    Attributes: {
      Policy: JSON.stringify(policy)
    }
  }));
}
