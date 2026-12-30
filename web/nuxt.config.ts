export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  devtools: { enabled: false },
  modules: ['nuxt-security'],
  css: ['~/assets/css/main.css'],
  app: {
    head: {
      htmlAttrs: { lang: 'de' },
      // Corporate Design: wird zur Laufzeit ausgeliefert, siehe server/routes/theme.css.get.ts
      link: [{ rel: 'stylesheet', href: '/theme.css' }],
    },
  },
  runtimeConfig: {
    public: { appName: 'Protokolle' }, // NUXT_PUBLIC_APP_NAME
  },
  security: {
    csrf: true,
    corsHandler: false, // keine Freigabe für fremde Ursprünge
    headers: {
      // TLS endet später am Ingress; ohne HTTPS-Zwang bleibt der Testbetrieb per HTTP möglich
      contentSecurityPolicy: { 'upgrade-insecure-requests': false },
    },
  },
  routeRules: {
    '/api/health/**': { security: { rateLimiter: false } },
  },
})
