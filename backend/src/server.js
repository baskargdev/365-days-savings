import "dotenv/config";
import mongoose from "mongoose";
import { app } from "./app.js";

const PORT = Number(process.env.PORT) || 5000;

const MONGO_URI = process.env.MONGO_URI;
const JWT_SECRET = process.env.JWT_SECRET;

async function startServer() {
  try {
    // Validate environment variables
    if (!MONGO_URI) {
      throw new Error("MONGO_URI is missing from environment variables");
    }

    if (!JWT_SECRET || JWT_SECRET.length < 32) {
      throw new Error("JWT_SECRET must contain at least 32 characters");
    }

    // Connect to MongoDB
    await mongoose.connect(MONGO_URI);

    console.log("MongoDB connected successfully");

    // Start Express server
    const server = app.listen(PORT, () => {
      console.log(`API running on port ${PORT}`);
      console.log(`Environment: ${process.env.NODE_ENV || "development"}`);
    });

    // Graceful shutdown
    const shutdown = async (signal) => {
      console.log(`${signal} received. Shutting down...`);

      server.close(async () => {
        await mongoose.connection.close();
        console.log("Server and database connection closed");
        process.exit(0);
      });

      setTimeout(() => {
        console.error("Forced shutdown");
        process.exit(1);
      }, 10000).unref();
    };

    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));
  } catch (error) {
    console.error("Server startup failed:", error.message);
    await mongoose.disconnect();
    process.exit(1);
  }
}

startServer();
