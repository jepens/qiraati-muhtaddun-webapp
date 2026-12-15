/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
    readonly VITE_SUPABASE_URL: string
    /** Kunci publishable (sb_publishable_...). */
    readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string
    /** Kunci anon lama (JWT): cadangan selama peralihan ke kunci publishable. */
    readonly VITE_SUPABASE_ANON_KEY?: string

    // more env variables...
}

interface ImportMeta {
    readonly env: ImportMetaEnv
}
