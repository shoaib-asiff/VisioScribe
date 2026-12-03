import { createClient } from "redis";
import dotenv from "dotenv";

dotenv.config({
  path: "./.env",
});

const redisOptions = {
  socket: {
    host: process.env.REDIS_HOST || "127.0.0.1",
    port: Number(process.env.REDIS_PORT) || 6379,
  },
};

if (process.env.REDIS_NAME) {
  redisOptions.name = process.env.REDIS_NAME;
}

if (process.env.REDIS_PASS) {
  redisOptions.password = process.env.REDIS_PASS;
}

export const client = createClient(redisOptions);

client.on("ready", () => console.log(`Redis connected (${redisOptions.socket.host}:${redisOptions.socket.port})`));
client.on("error", (err) => console.log(`REDIS ERROR: ${err}`));

client.connect();
