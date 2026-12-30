export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  devtools: { enabled: false },
  modules: ['nuxt-security'],
  css: ['~/assets/css/main.css'],
  app: {
    head: {
      htmlAttrs: { lang: 'de' },
      // Corporate Design: wird zur Laufzeit ausgeliefert, siehe server/routes/theme.css.get.ts
      link: [{ rel: 'stylesheet', href: '/theme.css' }, { rel: 'icon', href: '/theme/favicon' }],
    },
  },
  runtimeConfig: {
    // NUXT_PUBLIC_APP_NAME, NUXT_PUBLIC_BROWSER_TITLE (leer: wie appName)
    public: { appName: 'Protokolle', browserTitle: '' },
  },
  security: {
    csrf: true,
    corsHandler: false, // keine Freigabe für fremde Ursprünge
    // Protokolltexte dürfen Zeichen wie < enthalten; Vue maskiert jede Ausgabe, Eingaben prüft Zod
    xssValidator: false,
    rateLimiter: { tokensPerInterval: 1000, interval: 60_000 },
    headers: {
      // TLS endet später am Ingress; ohne HTTPS-Zwang bleibt der Testbetrieb per HTTP möglich
      contentSecurityPolicy: { 'upgrade-insecure-requests': false },
    },
  },
  routeRules: {
    // Better Auth prüft den Ursprung selbst; die Anmeldung begrenzt es zusätzlich
    '/api/auth/**': { csurf: false },
    '/api/health/**': { security: { rateLimiter: false } },
  },
})
