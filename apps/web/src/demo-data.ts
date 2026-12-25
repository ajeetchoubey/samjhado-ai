import type { Language } from "../../shared/languages.ts";
import type { Lesson } from "../../api/src/flow.ts";

// All content is invented solely to illustrate the workflow. The demo never accepts document uploads.
const notices = [
  {
    id: "school",
    title: "Sample school meeting notice",
    parts: [
      {
        page: 1,
        source: "The parent-teacher meeting will be held on 15/01/2027.",
        en: "The school meeting for parents is on 15/01/2027.",
        hi: "अभिभावक और शिक्षक 15/01/2027 को स्कूल में मिलेंगे।",
        mr: "पालक आणि शिक्षक १५/०१/२०२७ रोजी शाळेत भेटतील.",
        bn: "অভিভাবক ও শিক্ষকরা ১৫/০১/২০২৭ তারিখে স্কুলে মিলিত হবেন।",
        keywords: [
          "date",
          "meeting",
          "तारीख",
          "दिन",
          "कब",
          "दिनांक",
          "बैठक",
          "তারিখ",
          "সভা",
        ],
      },
      {
        page: 1,
        source:
          "Parents are requested to report by 9:00 AM. The meeting will begin at 10:00 AM.",
        en: "Reach the school by 9:00 AM. The meeting starts at 10:00 AM.",
        hi: "सुबह 9:00 AM तक स्कूल पहुँचें। बैठक 10:00 AM पर शुरू होगी।",
        mr: "सकाळी ९:०० AM पर्यंत शाळेत पोहोचा. बैठक १०:०० AM वाजता सुरू होईल.",
        bn: "সকাল ৯:০০ AM এর মধ্যে স্কুলে পৌঁছান। সভা ১০:০০ AM-এ শুরু হবে।",
        keywords: [
          "arrive",
          "report",
          "reach",
          "time",
          "आना",
          "पहुँच",
          "पहुंच",
          "बजे",
          "समय",
          "aana",
          "पोहोच",
          "वाजता",
          "পৌঁছ",
          "কয়টায়",
        ],
      },
      {
        page: 2,
        source:
          "Kindly bring the signed progress report. Original certificates are not required.",
        en: "Bring the signed progress report. You don't need the original certificates.",
        hi: "हस्ताक्षर किया हुआ प्रगति पत्र लाएँ। मूल प्रमाणपत्र लाने की ज़रूरत नहीं है।",
        mr: "स्वाक्षरी केलेले प्रगतिपुस्तक आणा. मूळ प्रमाणपत्रे आणण्याची गरज नाही.",
        bn: "স্বাক্ষর করা অগ্রগতি প্রতিবেদনটি আনুন। আসল শংসাপত্র আনার প্রয়োজন নেই।",
        keywords: [
          "bring",
          "certificate",
          "progress",
          "report",
          "लाना",
          "पत्र",
          "प्रमाणपत्र",
          "आणा",
          "প্রতিবেদন",
          "আনুন",
          "শংসাপত্র",
        ],
      },
    ],
    question: {
      en: "When should I arrive?",
      hi: "कितने बजे आना है?",
      mr: "किती वाजता पोहोचायचे?",
      bn: "কয়টায় পৌঁছাতে হবে?",
    },
  },
  {
    id: "library",
    title: "Sample library workshop notice",
    parts: [
      {
        page: 1,
        source: "The library workshop is scheduled for 21/01/2027.",
        en: "The workshop is on 21/01/2027.",
        hi: "पुस्तकालय की कार्यशाला 21/01/2027 को है।",
        mr: "ग्रंथालयाची कार्यशाळा २१/०१/२०२७ रोजी आहे.",
        bn: "গ্রন্থাগারের কর্মশালা ২১/০১/২০২৭ তারিখে হবে।",
        keywords: [
          "date",
          "workshop",
          "तारीख",
          "दिन",
          "कब",
          "दिनांक",
          "कार्यशाळा",
          "তারিখ",
          "কর্মশালা",
        ],
      },
      {
        page: 1,
        source:
          "Participants must report at 2:00 PM. The session starts at 2:30 PM.",
        en: "Get there at 2:00 PM. The session begins at 2:30 PM.",
        hi: "2:00 PM बजे पहुँचें। कक्षा 2:30 PM पर शुरू होगी।",
        mr: "२:०० PM वाजता पोहोचा. सत्र २:३० PM वाजता सुरू होईल.",
        bn: "২:০০ PM-এ পৌঁছান। সেশন ২:৩০ PM-এ শুরু হবে।",
        keywords: [
          "arrive",
          "report",
          "reach",
          "time",
          "आना",
          "पहुँच",
          "पहुंच",
          "बजे",
          "समय",
          "aana",
          "पोहोच",
          "वाजता",
          "পৌঁছ",
          "কয়টায়",
        ],
      },
      {
        page: 2,
        source:
          "A workshop fee of ₹50 applies. Members receive a 10% discount.",
        en: "The fee is ₹50. Members get a 10% discount.",
        hi: "कार्यशाला का शुल्क ₹50 है। सदस्यों को 10% की छूट मिलेगी।",
        mr: "कार्यशाळेचे शुल्क ₹५० आहे. सदस्यांना १०% सवलत मिळेल.",
        bn: "কর্মশালার ফি ₹৫০। সদস্যরা ১০% ছাড় পাবেন।",
        keywords: [
          "fee",
          "cost",
          "discount",
          "members",
          "पैसे",
          "शुल्क",
          "छूट",
          "सवलत",
          "ফি",
          "ছাড়",
        ],
      },
    ],
    question: {
      en: "When should I arrive?",
      hi: "कितने बजे आना है?",
      mr: "किती वाजता पोहोचायचे?",
      bn: "কয়টায় পৌঁছাতে হবে?",
    },
  },
] as const;

export const demoNotices = notices.map(({ id, title }) => ({ id, title }));
const find = (id: string) => notices.find((n) => n.id === id);

export function loadDemo(
  id: string,
  language: Language,
  explained: boolean,
): Lesson | null {
  const fixture = find(id);
  if (!fixture) return null;
  return {
    title: fixture.title,
    language,
    parts: fixture.parts.map((part) => ({
      page: part.page,
      source: part.source,
      speech: explained ? part[language] : part.source,
    })),
  };
}
export function sampleQuestion(id: string, language: Language) {
  return find(id)?.question[language] ?? "";
}
export function demoSearch(id: string, query: string) {
  const text = query.toLowerCase().trim();
  const fixture = find(id);
  if (!text || !fixture) return -1;
  // Limited keyword retrieval, no claim of semantic Q&A.
  const words = text.split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);
  let best = 0,
    index = -1;
  fixture.parts.forEach((part, i) => {
    const score = part.keywords.filter((word) =>
      words.some(
        (term) => term === word || (word.length >= 4 && term.startsWith(word)),
      ),
    ).length;
    if (score > best) {
      best = score;
      index = i;
    }
  });
  return index;
}
