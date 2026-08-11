/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_USE_HYGRAPH: string;
  readonly VITE_HYGRAPH_ENDPOINT: string;
  readonly VITE_HYGRAPH_TOKEN: string;
  /**
   * Override for the contact endpoint. Unset in production, where the form
   * posts to same-origin /api/contact. Set it only to work locally against a
   * deployed function.
   */
  readonly VITE_CONTACT_ENDPOINT: string;
  /**
   * Absolute URL of the locked area, which is a separate deployment. Unset
   * falls back to the production URL baked into the header.
   */
  readonly VITE_LOCKED_AREA_URL: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
