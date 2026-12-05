import { client } from "./redis.js";

const memoryOtpStore = new Map();

export const setOTP = async (email, OTP) => {
  const value = String(OTP);
  if (client && client.isReady) {
    try {
      return await client.set(email, value, { EX: 300 });
    } catch (error) {
      console.log("Error in Setting OTP in Redis, using memory fallback:", error.message || error);
    }
  }
  memoryOtpStore.set(email, { value, expiresAt: Date.now() + 300_000 });
  return "OK";
};

export const verifyOTP = async (email, inputOTP) => {
  const expected = String(inputOTP);
  if (client && client.isReady) {
    try {
      const storedOTP = await client.get(email);
      if (!storedOTP) return false;
      if (storedOTP === expected) {
        await client.del(email);
        return true;
      }
      return false;
    } catch (error) {
      console.log("Error reading OTP from Redis:", error.message || error);
    }
  }

  const entry = memoryOtpStore.get(email);
  if (!entry || Date.now() > entry.expiresAt) {
    memoryOtpStore.delete(email);
    return false;
  }
  if (entry.value === expected) {
    memoryOtpStore.delete(email);
    return true;
  }
  return false;
};
