import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { env } from 'node:process'

// With VITE_PROTO set, serve a design prototype from src/prototypes instead of the home page.
const prototypeEntry = env.VITE_PROTO && {
  name: 'prototype-entry',
  transformIndexHtml: html => html.replace('/src/main.jsx', '/src/prototypes/main.jsx'),
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), prototypeEntry],
})
