import { defineConfig } from 'vite';

export default defineConfig({ base: './', build:{target:['chrome80','edge80','firefox78','safari13']} });
