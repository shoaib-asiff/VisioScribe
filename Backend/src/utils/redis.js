import { createClient } from "redis";
import dotenv from "dotenv";

dotenv.config({
  path: "./.env",
});

const redisHost = (process.env.REDIS_HOST || "").trim();
const redisEnabled = Boolean(redisHost && redisHost.toLowerCase() !== "disabled");

let client = null;

if (redisEnabled) {
  const redisOptions = {
    socket: {
      host: redisHost,
      port: Number(process.env.REDIS_PORT) || 6379,
      reconnectStrategy: (retries) => (retries > 5 ? false : Math.min(retries * 500, 3000)),
    },
  };

  if (process.env.REDIS_NAME) {
    redisOptions.name = process.env.REDIS_NAME;
  }

  if (process.env.REDIS_PASS) {
    redisOptions.password = process.env.REDIS_PASS;
  }

  client = createClient(redisOptions);
  client.on("ready", () =>
    console.log(`Redis connected (${redisOptions.socket.host}:${redisOptions.socket.port})`)
  );
  client.on("error", (err) => console.log(`REDIS ERROR: ${err.message || err}`));
  client.connect().catch((err) => {
    console.log(`Redis unavailable, falling back to in-memory OTP store: ${err.message || err}`);
  });
} else {
  console.log("REDIS_HOST not set — using in-memory OTP fallback store.");
}

export { client };
