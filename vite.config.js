import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'ironpulse-icon.svg'],
      manifest: {
        name: 'RepKraft Gym Tracker',
        short_name: 'RepKraft',
        description: 'Elite gym workout tracker and fitness dashboard with 6-day PPL schedule and interval timers',
        theme_color: '#0F1115',
        background_color: '#0F1115',
        display: 'standalone',
        orientation: 'portrait',
        icons: [
          {
            src: 'pwa-192x192.svg',
            sizes: '192x192',
            type: 'image/svg+xml'
          },
          {
            src: 'pwa-512x512.svg',
            sizes: '512x512',
            type: 'image/svg+xml',
            purpose: 'any maskable'
          }
        ],
        shortcuts: [
          {
            name: "Start Today's Workout",
            short_name: 'Workout',
            description: "Jump straight into today's PPL workout",
            url: '/?tab=workout',
            icons: [{ src: 'apple-touch-icon.png', sizes: '192x192', type: 'image/png' }]
          },
          {
            name: 'Log Kerala Meal & Water',
            short_name: 'Food & Water',
            description: 'Log your Kerala meals and daily water intake',
            url: '/?tab=food',
            icons: [{ src: 'apple-touch-icon.png', sizes: '192x192', type: 'image/png' }]
          },
          {
            name: 'Start Cardio Timer',
            short_name: 'Cardio',
            description: 'Launch guided cardio interval timers',
            url: '/?tab=cardio',
            icons: [{ src: 'apple-touch-icon.png', sizes: '192x192', type: 'image/png' }]
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg}'],
        cleanupOutdatedCaches: true,
        skipWaiting: true,
        clientsClaim: true,
        navigateFallback: '/index.html'
      }
    })
  ],
})
