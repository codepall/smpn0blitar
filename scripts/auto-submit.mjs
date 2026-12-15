/**
 * Kumpulkan otomatis jawaban ujian yang sudah lewat batas waktu.
 * Dijalankan oleh GitHub Actions setiap 5 menit, tanpa perlu browser terbuka.
 *
 * Env: FIREBASE_API_KEY/VITE_FIREBASE_API_KEY, FIREBASE_PROJECT_ID/VITE_FIREBASE_PROJECT_ID,
 *      FIREBASE_TEST_EMAIL, FIREBASE_TEST_PASSWORD
 */
const apiKey = process.env.FIREBASE_API_KEY || process.env.VITE_FIREBASE_API_KEY;
const projectId = process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID;
const email = process.env.FIREBASE_TEST_EMAIL;
const password = process.env.FIREBASE_TEST_PASSWORD;

if (!apiKey || !projectId || !email || !password) {
  console.log("Konfigurasi belum lengkap.");
  process.exit(2);
}

/* ---------------------------- Waktu & jadwal ---------------------------- */

const addMinutes = (time, minutes) => {
  const [h, m] = time.split(":").map(Number);
  const total = (h || 0) * 60 + (m || 0) + minutes;
  const hh = Math.floor(total / 60) % 24;
  const mm = ((total % 60) + 60) % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
};

const examEndTime = (exam) => {
  const end = exam.end?.trim();
  if (end) return end;
  if (!exam.start) return "";
  return addMinutes(exam.start, exam.duration || 0);
};

const startKey = (exam) => (exam.date && exam.start ? `${exam.date} ${exam.start}` : "");
const endKey = (exam) => {
  const end = examEndTime(exam);
  if (!exam.date || !end) return "";
  if (exam.start && end < exam.start) {
    const next = new Date(`${exam.date}T00:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    return `${next.toISOString().slice(0, 10)} ${end}`;
  }
  return `${exam.date} ${end}`;
};

const jakartaNow = (now = new Date()) => ({
  date: now.toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" }),
  time: now.toLocaleTimeString("en-GB", {
    timeZone: "Asia/Jakarta",
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
  }),
});

const examStartPassed = (exam, now) => Boolean(startKey(exam)) && `${now.date} ${now.time}` >= startKey(exam);
const examEndPassed = (exam, now) => Boolean(endKey(exam)) && `${now.date} ${now.time}` >= endKey(exam);

const examStatusNow = (exam, now) => {
  if (exam.status === "Draft" || exam.status === "Selesai") return exam.status;
  if (examEndPassed(exam, now)) return "Selesai";
  if (examStartPassed(exam, now)) return "Berlangsung";
  return exam.status;
};

const examEndMs = (exam) => {
  const key = endKey(exam);
  if (!key) return null;
  const [date, time] = key.split(" ");
  const ms = Date.parse(`${date}T${time}:00+07:00`);
  return Number.isNaN(ms) ? null : ms;
};

const formatJakartaDateTime = (ms = Date.now()) => {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(ms));
  const get = (type) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}`;
};

/* ------------------------------- Penilaian ------------------------------ */

const sameChoice = (a, b) =>
  a.split("|").filter(Boolean).sort().join("|") === b.split("|").filter(Boolean).sort().join("|");

const gradeAnswers = (questions, answers) => {
  const total = questions.reduce((a, q) => a + q.points, 0);
  let earned = 0;
  questions.forEach((q) => {
    const given = (answers[q.id] ?? "").trim();
    if (!given) return;
    if (q.type === "PG Kompleks") { if (sameChoice(given, q.answer)) earned += q.points; return; }
    if (q.type === "Pilihan Ganda" || q.type === "Benar/Salah") { if (given === q.answer) earned += q.points; return; }
    if (q.type === "Isian Singkat") { if (given.toLowerCase() === q.answer.trim().toLowerCase()) earned += q.points; }
  });
  return { score: total ? Math.round((earned / total) * 100) : 0 };
};

const resultDeadlineMs = (exam, result, nowMs) => {
  let deadline = examEndMs(exam);
  if (result.startedAt && exam.duration) {
    const startMs = new Date(result.startedAt).getTime();
    if (!Number.isNaN(startMs)) {
      const durationEnd = startMs + exam.duration * 60_000;
      deadline = deadline == null ? durationEnd : Math.min(deadline, durationEnd);
    }
  }
  const now = jakartaNow(new Date(nowMs));
  if (exam.status === "Selesai" || examStatusNow(exam, now) === "Selesai") {
    deadline = deadline == null ? nowMs : Math.min(deadline, nowMs);
  }
  return deadline;
};

const finalize = (data, nowMs) => {
  const now = jakartaNow(new Date(nowMs));
  let changedExams = false;
  const exams = (data.exams ?? []).map((e) => {
    if (e.archived) return e;
    const status = examStatusNow(e, now);
    if (status === e.status) return e;
    changedExams = true;
    return { ...e, status };
  });

  const examById = new Map(exams.map((e) => [e.id, e]));
  const questionsByExam = new Map();
  for (const q of data.examQuestions ?? []) {
    const list = questionsByExam.get(q.examId) ?? [];
    list.push(q);
    questionsByExam.set(q.examId, list);
  }

  let changedResults = false;
  const examResults = (data.examResults ?? []).map((r) => {
    if (r.status !== "Mengerjakan") return r;
    const exam = examById.get(r.examId);
    if (!exam) return r;
    const deadline = resultDeadlineMs(exam, r, nowMs);
    if (deadline == null || nowMs < deadline) return r;
    const answers = r.answers ?? {};
    const { score } = gradeAnswers(questionsByExam.get(exam.id) ?? [], answers);
    changedResults = true;
    return {
      ...r,
      score,
      status: "Selesai",
      submittedAt: formatJakartaDateTime(deadline),
      answers,
    };
  });

  return {
    changedExams,
    changedResults,
    exams: changedExams ? exams : data.exams,
    examResults: changedResults ? examResults : data.examResults,
  };
};

/* ----------------------------- Firestore REST --------------------------- */

const decodeValue = (v) => {
  if (!v || typeof v !== "object") return undefined;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("booleanValue" in v) return v.booleanValue;
  if ("nullValue" in v) return null;
  if ("timestampValue" in v) return v.timestampValue;
  if ("arrayValue" in v) return (v.arrayValue.values ?? []).map(decodeValue);
  if ("mapValue" in v) {
    const out = {};
    for (const [key, val] of Object.entries(v.mapValue.fields ?? {})) out[key] = decodeValue(val);
    return out;
  }
  return undefined;
};

const encodeValue = (val) => {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === "string") return { stringValue: val };
  if (typeof val === "boolean") return { booleanValue: val };
  if (typeof val === "number") {
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (Array.isArray(val)) return { arrayValue: { values: val.map(encodeValue) } };
  if (typeof val === "object") {
    const fields = {};
    for (const [key, v] of Object.entries(val)) {
      if (v !== undefined) fields[key] = encodeValue(v);
    }
    return { mapValue: { fields } };
  }
  return { nullValue: null };
};

const main = async () => {
  const authRes = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  const authBody = await authRes.json().catch(() => ({}));
  if (!authRes.ok || !authBody.idToken) {
    throw new Error(`Login gagal: ${authBody?.error?.message || authRes.status}`);
  }

  const docUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/schools/main`;
  const headers = { Authorization: `Bearer ${authBody.idToken}`, "Content-Type": "application/json" };
  const docRes = await fetch(docUrl, { headers });
  const doc = await docRes.json();
  if (!docRes.ok || !doc.fields) throw new Error(`Baca data gagal: ${doc?.error?.message || docRes.status}`);

  const data = {};
  for (const [key, val] of Object.entries(doc.fields)) data[key] = decodeValue(val);

  const nowMs = Date.now();
  const result = finalize(data, nowMs);
  if (!result.changedExams && !result.changedResults) {
    console.log("Tidak ada ujian atau jawaban yang perlu dikumpulkan.");
    return;
  }

  const mask = [];
  const fields = {};
  if (result.changedExams) {
    mask.push("updateMask.fieldPaths=exams");
    fields.exams = encodeValue(result.exams);
  }
  if (result.changedResults) {
    mask.push("updateMask.fieldPaths=examResults");
    fields.examResults = encodeValue(result.examResults);
  }
  const patchRes = await fetch(`${docUrl}?${mask.join("&")}`, {
    method: "PATCH",
    headers,
    body: JSON.stringify({ fields }),
  });
  const patchBody = await patchRes.json().catch(() => ({}));
  if (!patchRes.ok) throw new Error(`Simpan gagal: ${patchBody?.error?.message || patchRes.status}`);

  console.log(JSON.stringify({
    at: formatJakartaDateTime(nowMs),
    examsUpdated: result.changedExams,
    resultsUpdated: result.changedResults,
  }));
};

main().catch((err) => {
  console.error(err?.message || err);
  process.exit(1);
});
