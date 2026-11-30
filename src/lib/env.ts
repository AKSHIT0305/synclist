import { z } from 'zod';

const envSchema = z.object({
  VITE_SUPABASE_URL: z.url({ message: 'must be your Supabase project URL' }),
  VITE_SUPABASE_ANON_KEY: z.string().min(20, 'must be your Supabase anon/publishable key'),
  VITE_ENABLE_PHONE_OTP: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
});

export type Env = {
  supabaseUrl: string;
  supabaseAnonKey: string;
  enablePhoneOtp: boolean;
};

export class EnvError extends Error {
  constructor(public readonly issues: string[]) {
    super(`Invalid app configuration:\n${issues.map((i) => `  - ${i}`).join('\n')}`);
    this.name = 'EnvError';
  }
}

export type RawEnv = Partial<Record<keyof z.input<typeof envSchema>, string | undefined>>;

/** Pure: validates raw env values. Throws EnvError listing every problem at once. */
export function parseEnv(raw: RawEnv): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    throw new EnvError(
      result.error.issues.map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`),
    );
  }
  const e = result.data;
  return {
    supabaseUrl: e.VITE_SUPABASE_URL,
    supabaseAnonKey: e.VITE_SUPABASE_ANON_KEY,
    enablePhoneOtp: e.VITE_ENABLE_PHONE_OTP,
  };
}

let cached: Env | undefined;

/** The app's validated env. Vite inlines `import.meta.env.VITE_*` at build time. */
export function getEnv(): Env {
  cached ??= parseEnv({
    VITE_SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL,
    VITE_SUPABASE_ANON_KEY: import.meta.env.VITE_SUPABASE_ANON_KEY,
    VITE_ENABLE_PHONE_OTP: import.meta.env.VITE_ENABLE_PHONE_OTP,
  });
  return cached;
}
