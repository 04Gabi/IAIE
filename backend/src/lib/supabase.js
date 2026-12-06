import { createClient } from "@supabase/supabase-js";
import { config } from "../config.js";

const opts = { auth: { persistSession: false, autoRefreshToken: false } };

// Cliente com service_role: ignora RLS. SÓ existe no backend.
export const db = createClient(config.supabase.url, config.supabase.serviceRoleKey, opts);

// Cliente com chave pública: usado apenas para login (signInWithPassword).
export const authClient = createClient(config.supabase.url, config.supabase.anonKey, opts);
