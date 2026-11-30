import type { Config } from "tailwindcss";
// الهوية: أزرق ماجوريل (حيطان جنينة ماجوريل في مراكش) + بني التحميص + زعفران كلمسة واحدة.
export default {
  content: ["./app/**/*.tsx", "./components/**/*.tsx"],
  theme: { extend: {
    boxShadow: { card: "none", lift: "0 8px 30px rgba(32,21,15,.12)" },
    // أنصاف أقطار أصغر وأكتر انضباطًا (بدل الحواف البالونية)
    borderRadius: { lg: "8px", xl: "10px", "2xl": "12px", "3xl": "14px" },
    colors: {
      espresso: "#2A1A12", roast: "#6A5648", cream: "#FFFFFF", sand: "#ECEEF5", line: "#D9DDEA", paper: "#F5F6FA",
      brass: "#B27A10", caramel: "#A8460F", saffron: "#F2B233",
      blue: { DEFAULT: "#2B3CB8", deep: "#1A2478", soft: "#E6E9FA" },
    },
    fontFamily: { sans: ["var(--font-body)", "system-ui", "sans-serif"], display: ["var(--font-display)", "var(--font-body)", "system-ui", "sans-serif"] },
  } },
} satisfies Config;
