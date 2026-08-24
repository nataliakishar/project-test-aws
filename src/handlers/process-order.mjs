import { UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { dynamo } from "../aws-clients.mjs";

const tableName = process.env.TABLE_NAME || "Orders";

export async function handler(event = {}) {
  const records = event.Records || [];

  for (const record of records) {
    const message = parseSqsMessage(record.body);

    if (message.eventType !== "OrderCreated") {
      console.log("ignored event", message);
      continue;
    }

    await dynamo.send(new UpdateCommand({
      TableName: tableName,
      Key: { orderId: message.orderId },
      UpdateExpression: "SET #status = :status, processedAt = :processedAt, updatedAt = :updatedAt",
      ExpressionAttributeNames: {
        "#status": "status"
      },
      ExpressionAttributeValues: {
        ":status": "PROCESSED",
        ":processedAt": new Date().toISOString(),
        ":updatedAt": new Date().toISOString()
      }
    }));

    console.log("order processed", { orderId: message.orderId });
  }

  return { processed: records.length };
}

function parseSqsMessage(body) {
  const parsed = JSON.parse(body);

  if (parsed.Message) {
    return JSON.parse(parsed.Message);
  }

  return parsed;
}
