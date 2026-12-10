import type { Config } from "tailwindcss";
// الهوية: بن محمّص. بني التحميص كلون أساسي، وكراميل (كريما القهوة) كلمسة، وخلفيات دافية بلون الورق الكرافت.
export default {
  content: ["./app/**/*.tsx", "./components/**/*.tsx"],
  theme: { extend: {
    boxShadow: { card: "none", lift: "0 8px 30px rgba(32,21,15,.12)" },
    // أنصاف أقطار أصغر وأكتر انضباطًا (بدل الحواف البالونية)
    borderRadius: { lg: "8px", xl: "10px", "2xl": "12px", "3xl": "14px" },
    colors: {
      espresso: "#24150D", roast: "#6F5A4B", cream: "#FFFFFF", sand: "#EFE8DF", line: "#E0D6C9", paper: "#F8F4EE",
      brass: "#9A6414", caramel: "#A8460F", saffron: "#E3A857",
      brand: { DEFAULT: "#5C3317", deep: "#3E200D", soft: "#F3E7DA" },
    },
    fontFamily: { sans: ["var(--font-body)", "system-ui", "sans-serif"], display: ["var(--font-display)", "var(--font-body)", "system-ui", "sans-serif"] },
  } },
} satisfies Config;
