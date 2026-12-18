import tailwind from "@tailwindcss/vite";
export default {
  plugins: [tailwind()],
  server: {
    proxy: {
      "/api": process.env.API_URL ?? "http://127.0.0.1:3187",
      "/socket.io": { target: process.env.API_URL ?? "http://127.0.0.1:3187", ws: true },
    },
  },
};

