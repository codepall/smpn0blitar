/** Hitung IMT dan status gizi untuk siswa usia sekolah. */
export const bmiValue = (heightCm: number, weightKg: number) => {
  if (!heightCm || !weightKg) return 0;
  const m = heightCm / 100;
  return Math.round((weightKg / (m * m)) * 10) / 10;
};

export type BmiStatus = "Kurus" | "Normal" | "Gemuk" | "Obesitas";

/** Ambang batas umum IMT remaja. Bukan pengganti pengukuran petugas UKS. */
export const bmiStatus = (bmi: number): BmiStatus => {
  if (bmi < 18.5) return "Kurus";
  if (bmi < 25) return "Normal";
  if (bmi < 30) return "Gemuk";
  return "Obesitas";
};

export const bmiTone: Record<BmiStatus, "blue" | "green" | "amber" | "red"> = {
  Kurus: "blue",
  Normal: "green",
  Gemuk: "amber",
  Obesitas: "red",
};

export const lunchScore = (l: {
  carbohydrate: boolean;
  protein: boolean;
  vegetable: boolean;
  fruit: boolean;
  drink: string;
}) => {
  const parts = [l.carbohydrate, l.protein, l.vegetable, l.fruit];
  const base = parts.filter(Boolean).length * 20;
  return Math.min(100, base + (l.drink === "Air" ? 20 : l.drink === "Susu" ? 15 : 5));
};
