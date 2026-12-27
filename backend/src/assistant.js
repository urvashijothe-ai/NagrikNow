const { enrichFacility } = require('./utils');

function detectLanguage(text, preferredLang) {
  if (/[\u0900-\u097F]/.test(text)) return 'hi';
  return preferredLang === 'hi' ? 'hi' : 'en';
}

function detectCity(text) {
  const lower = text.toLowerCase();
  if (lower.includes('ujjain') || text.includes('उज्जैन') || lower.includes('mahakal') || text.includes('महाकाल')) {
    return 'Ujjain';
  }
  if (lower.includes('indore') || text.includes('इंदौर') || lower.includes('rajwada') || lower.includes('vijay nagar')) {
    return 'Indore';
  }
  return null;
}

function formatFacilities(list, lang) {
  return list.slice(0, 4).map((f) => ({
    id: f.id,
    name: lang === 'hi' && f.nameHi ? f.nameHi : f.name,
    category: f.category,
    city: f.city,
    status: f.status,
    healthScore: f.healthScore,
    freshness: lang === 'hi' ? f.freshness.labelHi : f.freshness.label,
  }));
}

function answerQuery(message, { facilities, complaints, preferredLang = 'en', cityHint = null }) {
  const raw = String(message || '').trim();
  const lower = raw.toLowerCase();
  const lang = detectLanguage(raw, preferredLang);
  const city = detectCity(raw) || cityHint || null;

  let pool = facilities.map((f) => enrichFacility(f));
  if (city && city !== 'All') {
    pool = pool.filter((f) => f.city.toLowerCase() === city.toLowerCase());
  }
  const sortBest = (arr) =>
    [...arr].sort((a, b) => (a.status === 'open' ? -1 : 1) - (b.status === 'open' ? -1 : 1) || b.healthScore - a.healthScore);

  const cityLabelEn = city && city !== 'All' ? ` in ${city}` : ' across Indore & Ujjain';
  const cityLabelHi = city && city !== 'All' ? ` (${city})` : ' (इंदौर और उज्जैन)';

  // Water
  if (/water|pani|paani|drink|thirst|hydration|ro|पानी|पेयजल|प्यास/.test(lower)) {
    const matches = sortBest(pool.filter((f) => f.category === 'Drinking Water Points' || f.category === 'Cooling Centres'));
    const reply = lang === 'hi'
      ? `ये ${matches.length} पेयजल/शीतलन सुविधाएँ${cityLabelHi} डेमो डेटा में उपलब्ध हैं। कृपया जाने से पहले सत्यापन तिथि अवश्य देखें।`
      : `Found ${matches.length} drinking water and cooling facilities${cityLabelEn} in our demo dataset. Top open options are ranked by Facility Health Score.`;
    return { reply, language: lang, suggestions: formatFacilities(matches, lang), actionLink: '/neednow?need=water' };
  }

  // Toilet
  if (/toilet|washroom|restroom|loo|wc|sanitation|शौचालय|टॉयलेट|वॉशरूम/.test(lower)) {
    const matches = sortBest(pool.filter((f) => f.category === 'Public Toilets'));
    const reply = lang === 'hi'
      ? `यहाँ सबसे अधिक स्वच्छता और हेल्थ स्कोर वाले सार्वजनिक शौचालय${cityLabelHi} दिखाए गए हैं (डेमो डेटा)।`
      : `Here are the highest-rated public toilets${cityLabelEn} based on cleanliness and overall Facility Health Score (demo data).`;
    return { reply, language: lang, suggestions: formatFacilities(matches, lang), actionLink: '/neednow?need=toilet' };
  }

  // Cooling / Heat
  if (/cool|heat|summer|hot|shade|sun|ors|गर्मी|शीतलन|कूलिंग|छाया|धूप/.test(lower)) {
    const matches = sortBest(pool.filter((f) => f.climateModes?.includes('heat') || ['Cooling Centres', 'Public Resting Spaces', 'Parks and Green Spaces'].includes(f.category)));
    const reply = lang === 'hi'
      ? `गर्मी से बचाव (Heat Safety) के लिए ${matches.length} कूलिंग सेंटर, पार्क और छायादार स्थल${cityLabelHi} उपलब्ध हैं।`
      : `For Heat Safety, here are top cooling centres, parks, and shaded resting spots${cityLabelEn} sorted by open status and health score.`;
    return { reply, language: lang, suggestions: formatFacilities(matches, lang), actionLink: '/climate?mode=heat' };
  }

  // Rain / Shelter / Waterlogging
  if (/rain|shelter|wet|flood|waterlog|bus stop|बारिश|वर्षा|आश्रय|शेल्टर|जलभराव/.test(lower)) {
    const matches = sortBest(pool.filter((f) => f.climateModes?.includes('rain') || ['Public Shelters', 'Bus Shelters'].includes(f.category)));
    const waterlogs = complaints.filter((c) => c.issueType === 'Waterlogging' && (!city || city === 'All' || c.city === city));
    const reply = lang === 'hi'
      ? `बारिश से सुरक्षा के लिए ${matches.length} आश्रय और बस शेल्टर${cityLabelHi} मिले। वर्तमान में ${waterlogs.length} जलभराव शिकायतें दर्ज हैं (डेमो डेटा)।`
      : `For Rain Safety, I found ${matches.length} covered shelters and bus stops${cityLabelEn}. There are currently ${waterlogs.length} citizen-reported waterlogging issues in demo data.`;
    return { reply, language: lang, suggestions: formatFacilities(matches, lang), actionLink: '/climate?mode=rain' };
  }

  // Accessibility
  if (/wheelchair|access|disable|ramp|elder|senior|divyang|व्हीलचेयर|दिव्यांग|रैंप|सुगम/.test(lower)) {
    const matches = [...pool]
      .sort((a, b) => b.accessibilityScore - a.accessibilityScore)
      .filter((f) => f.category === 'Wheelchair Accessible Facilities' || f.accessibilityScore >= 78);
    const reply = lang === 'hi'
      ? `ये सबसे सुगम (Wheelchair Accessible) सुविधाएँ${cityLabelHi} हैं, जिनमें रैंप और चौड़े प्रवेश द्वार दर्ज हैं।`
      : `Here are the most wheelchair-accessible facilities${cityLabelEn}, ranked by their Accessibility Score (20% of the Health Score).`;
    return { reply, language: lang, suggestions: formatFacilities(matches, lang), actionLink: '/neednow?need=accessible' };
  }

  // Charging / Park / Help
  if (/charg|phone|usb|solar|चार्ज|मोबाइल/.test(lower)) {
    const matches = sortBest(pool.filter((f) => f.category === 'Public Charging Points'));
    const reply = lang === 'hi'
      ? `सार्वजनिक चार्जिंग पॉइंट${cityLabelHi} की स्थिति नीचे देखें।`
      : `Here are public charging points${cityLabelEn} and their live demo availability status.`;
    return { reply, language: lang, suggestions: formatFacilities(matches, lang), actionLink: '/explore?category=Public+Charging+Points' };
  }

  if (/park|green|tree|garden|पार्क|हरित|पेड़/.test(lower)) {
    const matches = sortBest(pool.filter((f) => f.category === 'Parks and Green Spaces'));
    const reply = lang === 'hi'
      ? `ये हरे-भरे पार्क और ग्रीन स्पेस${cityLabelHi} उपलब्ध हैं।`
      : `Here are top parks and green spaces${cityLabelEn} for shade, walks, and urban cooling.`;
    return { reply, language: lang, suggestions: formatFacilities(matches, lang), actionLink: '/climate?mode=green' };
  }

  // Reporting / Complaints
  if (/report|complaint|broken|issue|problem|fix|शिकायत|रिपोर्ट|खराब|समस्या/.test(lower)) {
    const reply = lang === 'hi'
      ? 'किसी भी खराब सुविधा की शिकायत करने के लिए "Report Issue" पेज पर जाएँ। लॉगिन करने के बाद आप फ़ोटो और विवरण जोड़ सकते हैं, और आपको +10 पॉइंट व ट्रैकिंग आईडी मिलेगी।'
      : 'To report an issue, log in as a Citizen and open the Report Issue page (or click Report inside any facility). You can attach an optional photo, get a tracking ID, and earn +10 points. Statuses move from Submitted → Under Review → Assigned → In Progress → Resolved.';
    return { reply, language: lang, suggestions: [], actionLink: '/report' };
  }

  // QR Verification / Health Score / How to use
  if (/qr|verify|verification|score|health|how|use|point|badge|सत्यापन|स्कोर|कैसे|पॉइंट/.test(lower)) {
    const reply = lang === 'hi'
      ? 'NagrikNow के 3 स्तंभ हैं: Discover (खोजें), Verify (सत्यापित करें), और Improve (सुधारें)। Facility Health Score = स्वच्छता 30% + कार्यक्षमता 30% + सुगमता 20% + रखरखाव 20%। QR सत्यापन पर +15 पॉइंट मिलते हैं (24 घंटे में एक बार प्रति सुविधा)।'
      : 'NagrikNow works on 3 pillars: Discover, Verify, and Improve. Facility Health Score = Cleanliness (30%) + Functionality (30%) + Accessibility (20%) + Maintenance (20%). Scan or select a demo QR code on the Verify page to earn +15 points (duplicate protection: 1 verification per facility per 24h).';
    return { reply, language: lang, suggestions: [], actionLink: '/verify' };
  }

  // Default helpful response
  const top = sortBest(pool).slice(0, 3);
  const reply = lang === 'hi'
    ? 'नमस्ते! मैं Nagrik AI हूँ (रूल्स-आधारित, बिना किसी पेड API के)। आप मुझसे पीने के पानी, शौचालय, कूलिंग सेंटर, बारिश के शेल्टर, व्हीलचेयर सुविधा, शिकायत दर्ज करने या QR सत्यापन के बारे में पूछ सकते हैं।'
    : 'Hello! I am Nagrik AI (rule-based bilingual assistant powered by live local facility data, zero API key needed). Ask me about drinking water, public toilets, cooling centres, rain shelters, wheelchair access, reporting issues, or how the Health Score works!';
  return { reply, language: lang, suggestions: formatFacilities(top, lang), actionLink: '/explore' };
}

module.exports = { answerQuery };
