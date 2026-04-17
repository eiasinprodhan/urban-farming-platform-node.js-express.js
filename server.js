require("dotenv").config();
const app = require("./src/app");
const prisma = require("./src/config/database");

const PORT = process.env.PORT || 3000;

const startServer = async () => {
  try {
    // Test database connection
    await prisma.$connect();
    console.log("✅ Database connected successfully");

    const server = app.listen(PORT, () => {
      console.log("═══════════════════════════════════════════════");
      console.log(`🌱 Urban Farming Platform API`);
      console.log(`🚀 Server running on port ${PORT}`);
      console.log(`📚 API Docs: http://localhost:${PORT}/api-docs`);
      console.log(`🏥 Health: http://localhost:${PORT}/health`);
      console.log(`🌍 Environment: ${process.env.NODE_ENV}`);
      console.log("═══════════════════════════════════════════════");
    });

    // Graceful shutdown handler
    const shutdown = async (signal) => {
      console.log(`\n⚠️  Received ${signal}. Starting graceful shutdown...`);

      server.close(async () => {
        console.log("🔒 HTTP server closed");
        await prisma.$disconnect();
        console.log("🔒 Database disconnected");
        console.log("👋 Goodbye!");
        process.exit(0);
      });

      // Force shutdown after 10 seconds
      setTimeout(() => {
        console.error("⚠️  Could not close connections in time. Forcing shutdown.");
        process.exit(1);
      }, 10000);
    };

    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));

    // Log unhandled rejections but do NOT crash the server
    process.on("unhandledRejection", (reason, promise) => {
      console.error("❌ Unhandled Rejection at:", promise, "reason:", reason);
    });

    // Log uncaught exceptions but only crash on truly fatal errors
    process.on("uncaughtException", (error) => {
      // Ignore known non-fatal header errors
      if (error.code === "ERR_HTTP_HEADERS_SENT") {
        console.warn("⚠️  [Non-fatal] Headers already sent:", error.message);
        return;
      }
      console.error("❌ Uncaught Exception:", error);
      shutdown("uncaughtException");
    });

    return server;
  } catch (error) {
    console.error("❌ Failed to start server:", error);
    await prisma.$disconnect();
    process.exit(1);
  }
};

startServer();