import "dotenv/config";

function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Variável de ambiente em falta: ${name} (ver backend/.env.example)`);
  }
  return value;
}

const num = (name, fallback) => Number(process.env[name] ?? fallback);

export const config = {
  port: num("PORT", 4000),
  corsOrigins: (process.env.CORS_ORIGINS || "http://localhost:5173")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean),

  supabase: {
    url: required("SUPABASE_URL"),
    anonKey: required("SUPABASE_ANON_KEY"),
    serviceRoleKey: required("SUPABASE_SERVICE_ROLE_KEY"),
  },

  n8n: {
    webhookUrl: (process.env.N8N_WEBHOOK_URL || "http://localhost:5678/webhook").replace(/\/$/, ""),
    timeoutMs: num("N8N_TIMEOUT_MS", 30000),
    // só ligar depois de o WF4 estar publicado no n8n
    comprasAtivas: process.env.N8N_COMPRAS_ATIVAS === "true",
  },

  moloni: {
    companyId: process.env.MOLONI_COMPANY_ID || "402203",
    documentSetId: process.env.MOLONI_DOCUMENT_SET_ID || "",
    paymentMethodId: process.env.MOLONI_PAYMENT_METHOD_ID || "",
    // 0 = rascunho (testes); 1 = fechada, já não pode ser alterada nem eliminada
    documentStatus: num("MOLONI_DOCUMENT_STATUS", 0),
    // "interno" = Documento Interno (não fiscal); "fatura-recibo" exige a série comunicada à AT
    documentType: process.env.MOLONI_DOCUMENT_TYPE || "interno",
    servicesCategoryId: process.env.MOLONI_SERVICES_CATEGORY_ID || "",
    unitId: process.env.MOLONI_UNIT_ID || "",
    taxId: process.env.MOLONI_TAX_ID || "",
    taxValue: num("MOLONI_TAX_VALUE", 23),
  },

  payments: {
    mode: process.env.PAYMENT_MODE === "stripe" ? "stripe" : "simulado",
    stripeSecretKey: process.env.STRIPE_SECRET_KEY || "",
  },

  bookings: {
    holdMinutes: num("BOOKING_HOLD_MINUTES", 15),
    cancelMinHours: num("BOOKING_CANCEL_MIN_HOURS", 24),
    openHour: num("BOOKING_OPEN_HOUR", 8),
    closeHour: num("BOOKING_CLOSE_HOUR", 20),
  },
};
