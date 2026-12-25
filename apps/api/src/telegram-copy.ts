import type { Language } from "../../shared/languages.ts";
type Copy = {
  intro: string;
  help: string;
  privacy: string;
  files: string;
  long: string;
  review: string;
  source: string;
  ready: string;
  none: string;
  cancelled: string;
  language: string;
  audience: string;
  keyMissing: string;
  limit: string;
  ledger: string;
  running: string;
  withheld: string;
  failed: string;
  result: string;
};
export const botCopy: Record<Language, Copy> = {
  en: {
    intro: "SamjhaDo AI · private text-notice pilot.",
    help: "Send or forward a short notice as text.\n/language en | hi | mr | bn — explanation language\n/audience family | student | general — who it is for\n/source — review pending notice\n/explain — approve sending the reviewed text to Sarvam\n/cancel — discard the pending notice\n/help — show these commands",
    privacy:
      "Do not send private or identifying details. Messages are handled by Telegram; the bot keeps only the pending notice in memory for up to 10 minutes. Sarvam sees the text only when you explicitly choose /explain.",
    files:
      "Only text or forwarded text is supported. PDF, images, documents, audio and other files are not downloaded. Paste a reviewed text notice instead.",
    long: "Use a readable notice with at most 3,000 characters (and no unbroken word over 800 characters).",
    review: "Review the numbered original below.",
    source: "Original",
    ready:
      "Nothing was sent to Sarvam yet. If this non-sensitive text is correct, send /explain to use one attempt. Review expires in 10 minutes. /cancel discards it.",
    none: "No reviewed notice is available. Send or forward a text notice first.",
    cancelled:
      "Pending text cleared in this bot. This does not delete Telegram chat history.",
    language:
      "Choose a language with /language en, /language hi, /language mr or /language bn.",
    audience:
      "Choose /audience family, /audience student or /audience general.",
    keyMissing:
      "Sarvam is not configured on the host. No provider request was sent. Send the text again after setup.",
    limit:
      "The local bot or Sarvam attempt limit was reached. No new provider request was sent.",
    ledger:
      "The attempt ledger is unavailable. No provider request was sent. Ask the host to check configuration.",
    running: "Preparing a checked explanation. One attempt has been reserved.",
    withheld:
      "Explanation withheld because the reply did not pass source checks. Read the original above; send a shorter notice for a new attempt. No automatic retry.",
    failed:
      "Explanation failed. The original above remains readable. No automatic retry.",
    result:
      "Explanation. Passage numbers correspond to the original above. Automatic checks are not a guarantee; verify details against the original.",
  },
  hi: {
    intro: "SamjhaDo AI · निजी टेक्स्ट सूचना का नमूना।",
    help: "छोटी सूचना टेक्स्ट में भेजें या फ़ॉरवर्ड करें।\n/language en | hi | mr | bn — समझाने की भाषा\n/audience family | student | general — पाठक\n/source — मूल पाठ की जाँच\n/explain — जाँचा हुआ पाठ Sarvam को भेजने की अनुमति\n/cancel — लंबित पाठ हटाएँ\n/help — निर्देश",
    privacy:
      "निजी या पहचान बताने वाली जानकारी न भेजें। संदेश Telegram पर रहते हैं; बॉट केवल लंबित सूचना 10 मिनट तक मेमोरी में रखता है। /explain चुनने पर ही पाठ Sarvam को जाएगा।",
    files:
      "सिर्फ टेक्स्ट या फ़ॉरवर्ड किया हुआ टेक्स्ट समर्थित है। PDF, तस्वीर, ऑडियो या फ़ाइल डाउनलोड नहीं होती। सूचना का जाँचा हुआ टेक्स्ट भेजें।",
    long: "3,000 अक्षर तक की साफ़ सूचना भेजें (एक शब्द 800 अक्षर से बड़ा न हो)।",
    review: "नीचे क्रमांकित मूल पाठ जाँचें।",
    source: "मूल पाठ",
    ready:
      "अभी Sarvam को कुछ नहीं भेजा गया है। गैर-निजी पाठ सही हो तो एक प्रयास के लिए /explain भेजें। जाँच 10 मिनट तक मान्य है। /cancel से हटाएँ।",
    none: "कोई जाँची हुई सूचना नहीं है। पहले छोटी सूचना टेक्स्ट में भेजें।",
    cancelled: "बॉट से लंबित पाठ हट गया। Telegram की बातचीत नहीं मिटती।",
    language:
      "/language en, /language hi, /language mr या /language bn में से चुनें।",
    audience: "/audience family, /audience student या /audience general चुनें।",
    keyMissing:
      "होस्ट पर Sarvam तैयार नहीं है। कोई अनुरोध नहीं गया। सेटअप के बाद टेक्स्ट फिर भेजें।",
    limit: "स्थानीय बॉट या Sarvam प्रयास सीमा पूरी हो गई है। नया अनुरोध नहीं गया।",
    ledger:
      "प्रयासों का रिकॉर्ड उपलब्ध नहीं है। कोई अनुरोध नहीं गया। होस्ट से सेटिंग जाँचने को कहें।",
    running: "जाँचा हुआ स्पष्टीकरण तैयार हो रहा है। एक प्रयास आरक्षित हुआ।",
    withheld:
      "जाँच में समस्या के कारण स्पष्टीकरण नहीं दिखाया गया। ऊपर का मूल पाठ पढ़ें। छोटे पाठ के साथ फिर कोशिश करें। अपने आप दोबारा अनुरोध नहीं होगा।",
    failed: "स्पष्टीकरण नहीं बन पाया। मूल पाठ ऊपर है। अपने आप दोबारा अनुरोध नहीं होगा।",
    result:
      "स्पष्टीकरण। अंश के नंबर ऊपर के मूल पाठ से मिलते हैं। जाँच सटीकता की गारंटी नहीं है; मूल पाठ से मिलाएँ।",
  },
  mr: {
    intro: "SamjhaDo AI · खाजगी लेखी सूचनांचा नमुना.",
    help: "छोटी सूचना मजकुरात पाठवा किंवा फॉरवर्ड करा.\n/language en | hi | mr | bn — स्पष्टीकरणाची भाषा\n/audience family | student | general — वाचक\n/source — मूळ मजकूर तपासा\n/explain — तपासलेला मजकूर Sarvam ला पाठवण्याची परवानगी\n/cancel — मजकूर हटवा\n/help — सूचना",
    privacy:
      "खाजगी किंवा ओळख पटवणारी माहिती पाठवू नका. संदेश Telegram वर असतात; बॉट केवळ प्रलंबित मजकूर 10 मिनिटे मेमरीत ठेवतो. /explain दिल्यावरच Sarvam ला पाठवला जातो.",
    files:
      "फक्त लेखी किंवा फॉरवर्ड केलेला मजकूर चालतो. PDF, प्रतिमा, ऑडिओ व इतर फाइल डाउनलोड होत नाहीत. तपासलेला मजकूर पाठवा.",
    long: "3,000 अक्षरांपर्यंतची वाचनीय सूचना पाठवा (एक शब्द 800 अक्षरांपेक्षा मोठा नसावा).",
    review: "खाली क्रमांकासह मूळ मजकूर तपासा.",
    source: "मूळ मजकूर",
    ready:
      "Sarvam ला अजून काही पाठवले नाही. खाजगी नसलेला मजकूर योग्य असल्यास एका प्रयत्नासाठी /explain पाठवा. तपासणी 10 मिनिटे वैध आहे. /cancel ने हटवा.",
    none: "तपासलेली सूचना उपलब्ध नाही. आधी लेखी सूचना पाठवा.",
    cancelled: "बॉटमधील प्रलंबित मजकूर हटवला. Telegram इतिहास हटत नाही.",
    language:
      "/language en, /language hi, /language mr किंवा /language bn निवडा.",
    audience:
      "/audience family, /audience student किंवा /audience general निवडा.",
    keyMissing:
      "होस्टवर Sarvam तयार नाही. विनंती पाठवली नाही. सेटअप झाल्यावर मजकूर पुन्हा पाठवा.",
    limit:
      "स्थानिक बॉट किंवा Sarvam प्रयत्नांची मर्यादा संपली. नवीन विनंती पाठवली नाही.",
    ledger:
      "प्रयत्नांचे रेकॉर्ड उपलब्ध नाही. विनंती पाठवली नाही. होस्टला मांडणी तपासायला सांगा.",
    running: "तपासलेले स्पष्टीकरण तयार होत आहे. एक प्रयत्न आरक्षित झाला.",
    withheld:
      "तपासणीत अडचण आल्यामुळे स्पष्टीकरण दाखवले नाही. वरचा मूळ मजकूर वाचा. छोट्या सूचनेसह पुन्हा प्रयत्न करा. आपोआप पुन्हा विनंती केली जाणार नाही.",
    failed:
      "स्पष्टीकरण तयार झाले नाही. वरचा मूळ मजकूर वाचू शकता. आपोआप पुन्हा विनंती होणार नाही.",
    result:
      "स्पष्टीकरण. उताऱ्यांचे क्रमांक वरच्या मूळ मजकुराशी जुळतात. तपासणी अचूकतेची हमी नाही; मूळ मजकुराशी तुलना करा.",
  },
  bn: {
    intro: "SamjhaDo AI · ব্যক্তিগত লিখিত বিজ্ঞপ্তির নমুনা।",
    help: "ছোট বিজ্ঞপ্তি লিখে পাঠান বা ফরওয়ার্ড করুন।\n/language en | hi | mr | bn — ব্যাখ্যার ভাষা\n/audience family | student | general — পাঠক\n/source — মূল লেখা যাচাই\n/explain — যাচাই করা লেখা Sarvam-এ পাঠানোর অনুমতি\n/cancel — অপেক্ষারত লেখা মুছুন\n/help — নির্দেশ",
    privacy:
      "ব্যক্তিগত বা পরিচয় সংক্রান্ত তথ্য পাঠাবেন না। বার্তা Telegram-এ থাকে; বট শুধু অপেক্ষারত লেখা 10 মিনিট মেমরিতে রাখে। /explain দিলে তবেই লেখা Sarvam-এ যাবে।",
    files:
      "শুধু লেখা বা ফরওয়ার্ড করা লেখা সমর্থিত। PDF, ছবি, অডিও বা অন্য ফাইল ডাউনলোড করা হয় না। যাচাই করা লেখাটি পাঠান।",
    long: "3,000 অক্ষর পর্যন্ত পড়ার উপযোগী বিজ্ঞপ্তি পাঠান (একটি শব্দ 800 অক্ষরের বেশি নয়)।",
    review: "নীচে নম্বর দেওয়া মূল লেখাটি যাচাই করুন।",
    source: "মূল লেখা",
    ready:
      "Sarvam-এ এখনও কিছু পাঠানো হয়নি। ব্যক্তিগত নয় এমন লেখা ঠিক থাকলে একটি চেষ্টার জন্য /explain পাঠান। যাচাই 10 মিনিট বৈধ। /cancel দিলে মুছে যাবে।",
    none: "যাচাই করা বিজ্ঞপ্তি নেই। প্রথমে একটি লিখিত বিজ্ঞপ্তি পাঠান।",
    cancelled:
      "বটের অপেক্ষারত লেখা মুছে দেওয়া হয়েছে। Telegram-এর চ্যাটের ইতিহাস মোছে না।",
    language:
      "/language en, /language hi, /language mr বা /language bn বেছে নিন।",
    audience:
      "/audience family, /audience student বা /audience general বেছে নিন।",
    keyMissing:
      "হোস্টে Sarvam প্রস্তুত নয়। কোনো অনুরোধ পাঠানো হয়নি। সেটআপের পরে লেখাটি আবার পাঠান।",
    limit: "স্থানীয় বট বা Sarvam-এর চেষ্টার সীমা শেষ। নতুন অনুরোধ পাঠানো হয়নি।",
    ledger:
      "চেষ্টার হিসাব পাওয়া যাচ্ছে না। কোনো অনুরোধ পাঠানো হয়নি। হোস্টের সেটিংস যাচাই করতে বলুন।",
    running: "যাচাই করা ব্যাখ্যা তৈরি হচ্ছে। একটি চেষ্টা সংরক্ষিত হয়েছে।",
    withheld:
      "যাচাইয়ে সমস্যার জন্য ব্যাখ্যা দেখানো হয়নি। উপরের মূল লেখা পড়ুন। ছোট বিজ্ঞপ্তি দিয়ে আবার চেষ্টা করুন। নিজে থেকে অনুরোধ পুনরায় পাঠানো হবে না।",
    failed:
      "ব্যাখ্যা তৈরি হয়নি। উপরের মূল লেখা পড়তে পারেন। নিজে থেকে আবার চেষ্টা করা হবে না।",
    result:
      "ব্যাখ্যা। অনুচ্ছেদের নম্বর উপরের মূল লেখার সঙ্গে মেলে। যাচাই নির্ভুলতার নিশ্চয়তা নয়; মূল লেখার সঙ্গে মেলান।",
  },
};
