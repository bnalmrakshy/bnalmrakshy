import type { Config } from "tailwindcss";
export default {
  content: ["./app/**/*.tsx", "./components/**/*.tsx"],
  theme: { extend: {
    boxShadow: { card: "0 1px 2px rgba(20,20,20,.05), 0 6px 20px rgba(20,20,20,.06)" },
    colors: { espresso:"#141414", roast:"#4A2F20", cream:"#FFFFFF", sand:"#F4F1EE", line:"#E8E2DC", brass:"#B07B52", caramel:"#9C6B45" },
    fontFamily: { sans: ["var(--font-cairo)", "system-ui", "sans-serif"] },
  } },
} satisfies Config;
