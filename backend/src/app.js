import express from "express";
import cors from "cors";
import { config } from "./config.js";
import { HttpError } from "./lib/errors.js";
import { modoPagamento } from "./lib/payments.js";
import authRoutes from "./routes/auth.js";
import catalogRoutes from "./routes/catalog.js";
import bookingRoutes from "./routes/bookings.js";
import checkoutRoutes from "./routes/checkout.js";
import { clientRouter, invoicesRouter } from "./routes/client.js";
import staffRoutes from "./routes/staff.js";
import managerRoutes from "./routes/manager.js";
import adminRoutes from "./routes/admin.js";
import animalsRoutes from "./routes/animals.js";
import reviewsRoutes from "./routes/reviews.js";
import postalCodesRoutes from "./routes/postalCodes.js";

export const app = express();

app.use(cors({ origin: config.corsOrigins }));
app.use(express.json({ limit: "1mb" }));

// Página de entrada: a API não tem interface, só rotas em /api/...
app.get(["/", "/api"], (_req, res) => {
  res.json({
    servico: "Tutti Pet API",
    mensagem: "Backend a funcionar. Esta API não tem páginas; o site é o frontend (http://localhost:5173).",
    exemplos: {
      estado: "/api/health",
      catalogo: "/api/catalog",
      categorias: "/api/catalog/categorias",
      servicos: "/api/catalog?tipo=servico",
    },
    documentacao: "backend/README.md",
  });
});

app.get("/api/health",(_req, res) => {
  res.json({ status: "ok", servico: "tuttipet-backend", pagamentos: modoPagamento, n8n: config.n8n.webhookUrl });
});

app.use("/api/auth", authRoutes);
app.use("/api/catalog", catalogRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/checkout", checkoutRoutes);
app.use("/api/client/animals", animalsRoutes);
app.use("/api/client", clientRouter);
app.use("/api/invoices", invoicesRouter);
app.use("/api/staff", staffRoutes);
app.use("/api/manager", managerRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/reviews", reviewsRoutes);
app.use("/api/postal-codes", postalCodesRoutes);

app.use((req, _res, next) => next(new HttpError(404, `Rota não encontrada: ${req.method} ${req.path}`)));

// Express 5 encaminha para aqui os erros lançados em handlers async.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  const status = err.status || (err.type === "entity.parse.failed" ? 400 : 500);
  if (status >= 500) console.error(`[${req.method} ${req.path}]`, err);
  res.status(status).json({
    erro: status >= 500 && !(err instanceof HttpError) ? "Erro interno do servidor." : err.message,
    ...(err.details ? { detalhes: err.details } : {}),
  });
});
