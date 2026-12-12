import type { ClassRoom, Day, ScheduleItem, Teacher } from "../types";
import { DAYS, slotsForDay } from "./bell";

export interface SubjectPlan {
  subject: string;
  label: string;
  jp: number;
}

/** Struktur jam pelajaran per kelas: 42 JP per minggu. */
export const SUBJECT_PLAN: SubjectPlan[] = [
  { subject: "Matematika", label: "MAT", jp: 6 },
  { subject: "Bahasa Indonesia", label: "BIN", jp: 6 },
  { subject: "IPA", label: "IPA", jp: 5 },
  { subject: "IPS", label: "IPS", jp: 4 },
  { subject: "Bahasa Inggris", label: "BIG", jp: 4 },
  { subject: "Pendidikan Agama", label: "PAI", jp: 3 },
  { subject: "PKn", label: "PPKn", jp: 3 },
  { subject: "Seni Budaya", label: "SB", jp: 3 },
  { subject: "PJOK", label: "PJOK", jp: 3 },
  { subject: "Informatika", label: "Inf", jp: 3 },
  { subject: "Bahasa Jawa", label: "BJ", jp: 1 },
  { subject: "BK", label: "BK", jp: 1 },
];

export const SUBJECT_STYLE: Record<string, { bg: string; text: string }> = {
  Matematika: { bg: "#7DB8E8", text: "#0B2942" },
  "Bahasa Indonesia": { bg: "#1414D8", text: "#FFFFFF" },
  IPA: { bg: "#B9B90A", text: "#232300" },
  IPS: { bg: "#F08A8A", text: "#3C0E0E" },
  "Bahasa Inggris": { bg: "#F7A66B", text: "#3A1B08" },
  "Pendidikan Agama": { bg: "#E01B1B", text: "#FFFFFF" },
  PKn: { bg: "#9B3030", text: "#FFFFFF" },
  "Seni Budaya": { bg: "#8A5A2B", text: "#FFFFFF" },
  PJOK: { bg: "#F2B705", text: "#352700" },
  Informatika: { bg: "#F6C6C6", text: "#4A1A1A" },
  "Bahasa Jawa": { bg: "#7BE495", text: "#0D2C18" },
  BK: { bg: "#2BB5A0", text: "#FFFFFF" },
};

const autoLabel = (subject: string) => {
  const words = subject.trim().split(/\s+/).filter(Boolean);
  if (words.length === 1) return subject.trim().slice(0, 4);
  return words.map((w) => w[0]).join("").slice(0, 4).toUpperCase();
};

export const subjectLabel = (subject: string) =>
  SUBJECT_PLAN.find((p) => p.subject === subject)?.label ?? autoLabel(subject);

const EXTRA_STYLES = [
  { bg: "#B7E4C7", text: "#12301F" },
  { bg: "#BBDEFB", text: "#0B2942" },
  { bg: "#FFE0B2", text: "#3A2100" },
  { bg: "#E1BEE7", text: "#33103A" },
  { bg: "#FFCDD2", text: "#3C0E0E" },
  { bg: "#D7CCC8", text: "#2E1B12" },
];

/** Warna stabil untuk mapel baru yang belum punya warna tetap. */
export const subjectStyle = (subject: string) => {
  const fixed = SUBJECT_STYLE[subject];
  if (fixed) return fixed;
  let hash = 0;
  for (const ch of subject) hash = (hash * 31 + ch.charCodeAt(0)) % 997;
  return EXTRA_STYLES[hash % EXTRA_STYLES.length];
};

/** Susun rencana jam per mapel dari pengaturan administrator, termasuk mapel tambahan. */
export const subjectPlanFrom = (jp: Record<string, number>): SubjectPlan[] => {
  const entries = Object.entries(jp);
  if (entries.length === 0) return SUBJECT_PLAN.map((p) => ({ ...p }));
  return entries.map(([subject, value]) => ({
    subject,
    label: subjectLabel(subject),
    jp: Math.max(0, Number(value) || 0),
  }));
};

const mulberry32 = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const shuffle = <T,>(list: T[], rand: () => number) => {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

interface Block {
  subject: string;
  jp: number;
}

/** Pecah JP mapel menjadi blok 2 jam, sisa 1 jam di akhir. */
const classBlocks = (plan: SubjectPlan[]): Block[] => {
  const blocks: Block[] = [];
  plan.forEach(({ subject, jp }) => {
    let left = jp;
    while (left > 0) {
      const size = left >= 2 ? 2 : 1;
      blocks.push({ subject, jp: size });
      left -= size;
    }
  });
  return blocks;
};

export interface GeneratedSchedule {
  items: ScheduleItem[];
  conflicts: number;
}

/**
 * Membuat jadwal acak tetapi rapi:
 * - setiap kelas mendapat 42 JP,
 * - blok mapel maksimal 2 jam berurutan,
 * - guru tidak mengajar dua kelas pada jam yang sama bila masih ada guru lain.
 */
export function generateSchedule(
  classes: ClassRoom[],
  teachers: Teacher[],
  seed = 20261211,
  plan: SubjectPlan[] = SUBJECT_PLAN,
): GeneratedSchedule {
  const rand = mulberry32(seed);
  const items: ScheduleItem[] = [];
  const busy = new Set<string>(); // day|jp|teacherId
  const load = new Map<string, number>(teachers.map((t) => [t.id, 0]));
  let conflicts = 0;

  const bySubject = new Map<string, Teacher[]>();
  teachers.forEach((t) => {
    const list = bySubject.get(t.subject) ?? [];
    list.push(t);
    bySubject.set(t.subject, list);
  });

  const isFree = (teacherId: string, day: Day, numbers: number[]) =>
    numbers.every((no) => !busy.has(`${day}|${no}|${teacherId}`));

  const pickTeacher = (
    subject: string,
    day: Day,
    numbers: number[],
    preferred?: string,
    force = false,
  ) => {
    // Mapel baru mungkin belum punya guru pengampu. Pakai guru yang bebas.
    const pool = bySubject.get(subject) ?? teachers;
    if (preferred) {
      const found = pool.find((t) => t.id === preferred);
      if (found && isFree(found.id, day, numbers)) return { teacher: found, conflict: false };
    }
    const free = pool
      .filter((t) => isFree(t.id, day, numbers))
      .sort((a, b) => (load.get(a.id) ?? 0) - (load.get(b.id) ?? 0));
    if (free.length) return { teacher: free[0], conflict: false };
    if (!force) return null;
    const fallback = [...pool].sort((a, b) => (load.get(a.id) ?? 0) - (load.get(b.id) ?? 0))[0];
    return fallback ? { teacher: fallback, conflict: true } : null;
  };

  classes.forEach((cls) => {
    const pool = shuffle(classBlocks(plan), rand);
    const assigned = new Map<string, string>();
    const filled = new Set<string>(); // day|jp

    const commit = (day: Day, block: Block, slotNumbers: number[], force = false) => {
      const chosenSubject = block.subject;
      const result = pickTeacher(chosenSubject, day, slotNumbers, assigned.get(chosenSubject), force);
      if (!result) return false;
      if (result.conflict) conflicts += 1;
      assigned.set(chosenSubject, result.teacher.id);
      load.set(result.teacher.id, (load.get(result.teacher.id) ?? 0) + block.jp);
      slotNumbers.forEach((no, i) => {
        const slot = slotsForDay(day).find((s) => s.no === no)!;
        busy.add(`${day}|${no}|${result.teacher.id}`);
        filled.add(`${day}|${no}`);
        items.push({
          id: `sch-${cls.id}-${day}-${no}-${i}`,
          classId: cls.id,
          day,
          start: slot.start,
          end: slot.end,
          subject: chosenSubject,
          teacherId: result.teacher.id,
          room: cls.room,
        });
      });
      return true;
    };

    DAYS.forEach((day) => {
      const slots = slotsForDay(day);
      let index = 0;
      const usedToday = new Map<string, number>();

      while (index < slots.length) {
        const remaining = slots.length - index;
        let candidates = pool.filter(
          (b) => b.jp <= remaining && (usedToday.get(b.subject) ?? 0) < 2,
        );
        if (!candidates.length) candidates = pool.filter((b) => b.jp <= remaining);
        if (!candidates.length) {
          index += 1;
          continue;
        }

        let placed = false;
        for (const block of shuffle(candidates, rand)) {
          const numbers = slots.slice(index, index + block.jp).map((s) => s.no!);
          if (commit(day, block, numbers)) {
            pool.splice(pool.indexOf(block), 1);
            usedToday.set(block.subject, (usedToday.get(block.subject) ?? 0) + 1);
            index += block.jp;
            placed = true;
            break;
          }
        }
        if (!placed) index += 1;
      }
    });

    // Sisa blok: pecah menjadi 1 JP, lalu isi semua slot yang masih kosong.
    const leftover: Block[] = [];
    pool.forEach((block) => {
      for (let k = 0; k < block.jp; k++) leftover.push({ subject: block.subject, jp: 1 });
    });
    for (const day of DAYS) {
      for (const slot of slotsForDay(day)) {
        if (filled.has(`${day}|${slot.no}`)) continue;
        const block = leftover.shift();
        if (!block) break;
        if (!commit(day, block, [slot.no!])) commit(day, block, [slot.no!], true);
      }
    }
  });

  // Perbaikan akhir: tukar posisi dua jam dalam kelas yang sama bila guru bentrok.
  for (let pass = 0; pass < 6; pass++) {
    const groups = new Map<string, ScheduleItem[]>();
    items.forEach((item) => {
      const key = `${item.teacherId}|${item.day}|${item.start}`;
      groups.set(key, [...(groups.get(key) ?? []), item]);
    });
    const clashes = [...groups.values()].filter(
      (group) => new Set(group.map((i) => i.classId)).size > 1,
    );
    if (clashes.length === 0) break;

    let fixed = 0;
    clashes.forEach((group) => {
      group.slice(1).forEach((item) => {
        const candidates = items.filter(
          (other) =>
            other.classId === item.classId &&
            other !== item &&
            !(other.day === item.day && other.start === item.start),
        );
        for (const other of candidates) {
          const teacherFreeAtOther = !items.some(
            (x) =>
              x !== item &&
              x.teacherId === item.teacherId &&
              x.day === other.day &&
              x.start === other.start,
          );
          const otherFreeAtItem = !items.some(
            (x) =>
              x !== other &&
              x.teacherId === other.teacherId &&
              x.day === item.day &&
              x.start === item.start,
          );
          if (!teacherFreeAtOther || !otherFreeAtItem) continue;
          const swap = { day: item.day, start: item.start, end: item.end };
          item.day = other.day;
          item.start = other.start;
          item.end = other.end;
          other.day = swap.day;
          other.start = swap.start;
          other.end = swap.end;
          fixed += 1;
          break;
        }
      });
    });
    if (fixed === 0) break;
  }

  const finalGroups = new Map<string, string[]>();
  items.forEach((item) => {
    const key = `${item.teacherId}|${item.day}|${item.start}`;
    finalGroups.set(key, [...(finalGroups.get(key) ?? []), item.classId]);
  });
  conflicts = [...finalGroups.values()].filter((list) => new Set(list).size > 1).length;

  items.sort((a, b) => DAYS.indexOf(a.day) - DAYS.indexOf(b.day) || a.start.localeCompare(b.start));
  return { items, conflicts };
}

export interface ScheduleCell {
  no: number;
  start: string;
  end: string;
  item?: ScheduleItem;
}

/** Kelompokkan jadwal per kelas dan hari, siap untuk tampilan grid. */
export function scheduleCells(items: ScheduleItem[], classId: string, day: Day): ScheduleCell[] {
  const mine = items.filter((i) => i.classId === classId && i.day === day);
  return slotsForDay(day).map((slot) => ({
    no: slot.no!,
    start: slot.start,
    end: slot.end,
    item: mine.find((i) => i.start === slot.start),
  }));
}
