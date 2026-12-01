import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relatieve paden: de app werkt dan ook vanuit een submap (bijv. GitHub Pages /trainingsapp/).
export default defineConfig({ base: './', plugins: [react()] });
