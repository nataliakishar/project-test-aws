import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { GetCommand } from "@aws-sdk/lib-dynamodb";
import { DeleteMessageCommand, ReceiveMessageCommand } from "@aws-sdk/client-sqs";

const resources = JSON.parse(await readFile(".localstack/resources.json", "utf8"));
process.env.TABLE_NAME = resources.tableName;
process.env.ORDER_EVENTS_TOPIC_ARN = resources.topicArn;

const { dynamo, sqs } = await import("./aws-clients.mjs");
const { handler: createOrder } = await import("./handlers/create-order.mjs");
const { handler: processOrder } = await import("./handlers/process-order.mjs");

const publicDirectory = join(fileURLToPath(new URL("..", import.meta.url)), "public");
const port = Number(process.env.PORT || 3000);

createServer(async (request, response) => {
  try {
    if (request.method === "GET" && request.url === "/health") {
      return sendJson(response, 200, { status: "ok" });
    }

    if (request.method === "POST" && request.url === "/orders") {
      const body = await readJson(request);
      const result = await createOrder({ body: JSON.stringify(body) });
      return sendJson(response, result.statusCode, JSON.parse(result.body));
    }

    const orderMatch = request.url?.match(/^\/orders\/([^/?]+)$/);
    if (request.method === "GET" && orderMatch) {
      const result = await dynamo.send(new GetCommand({
        TableName: resources.tableName,
        Key: { orderId: decodeURIComponent(orderMatch[1]) }
      }));
      return result.Item
        ? sendJson(response, 200, result.Item)
        : sendJson(response, 404, { error: "Order not found" });
    }

    if (request.method === "GET") {
      return serveStatic(request.url, response);
    }

    return sendJson(response, 405, { error: "Method not allowed" });
  } catch (error) {
    const statusCode = error.message.includes("required") || error.message.includes("greater") ? 400 : 500;
    return sendJson(response, statusCode, { error: error.message });
  }
}).listen(port, () => {
  console.log(`Order interface running at http://localhost:${port}`);
});

setInterval(processQueue, 500);

async function processQueue() {
  const result = await sqs.send(new ReceiveMessageCommand({
    QueueUrl: resources.queueUrl,
    MaxNumberOfMessages: 10,
    WaitTimeSeconds: 1
  }));

  if (!result.Messages?.length) return;

  await processOrder({
    Records: result.Messages.map((message) => ({
      messageId: message.MessageId,
      receiptHandle: message.ReceiptHandle,
      body: message.Body
    }))
  });

  await Promise.all(result.Messages.map((message) => sqs.send(new DeleteMessageCommand({
    QueueUrl: resources.queueUrl,
    ReceiptHandle: message.ReceiptHandle
  }))));
}

async function readJson(request) {
  let data = "";
  for await (const chunk of request) data += chunk;
  return JSON.parse(data || "{}");
}

async function serveStatic(url, response) {
  const requestedPath = url === "/" ? "/index.html" : url;
  const filePath = normalize(join(publicDirectory, requestedPath));
  if (!filePath.startsWith(publicDirectory)) return sendJson(response, 403, { error: "Forbidden" });

  try {
    const content = await readFile(filePath);
    const contentType = extname(filePath) === ".html" ? "text/html; charset=utf-8" : "text/plain; charset=utf-8";
    response.writeHead(200, { "content-type": contentType });
    response.end(content);
  } catch {
    sendJson(response, 404, { error: "Not found" });
  }
}

function sendJson(response, statusCode, body) {
  response.writeHead(statusCode, { "content-type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(body));
}