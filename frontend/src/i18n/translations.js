export const TRANSLATIONS = {
  en: {
    // Header & Auth
    brandSubtitle: "RAILWAY CROSSING INTELLIGENCE",
    signIn: "Sign in with Google",
    signingIn: "Signing in...",
    signOut: "Sign out",
    signInCancelled: "Sign-in cancelled.",
    signInFailed: "Unable to sign in. Please try again.",
    signOutFailed: "Unable to sign out. Please try again.",
    commuterFallback: "Commuter",
    helpTourTitle: "Take quick tour",
    langToggleLabel: "Switch language to Hindi",

    // App Shell
    initializing: "INITIALIZING CROSSSENSE...",
    connecting: "CONNECTING TO CROSSSENSE...",
    connectionErrorTitle: "CROSSSENSE CONNECTION ERROR",
    retry: "Retry",
    selectCrossing: "Select crossing:",
    gateWord: "GATE",
    stationFallback: "STATION",
    mapBtn: "Map",
    viewOnMap: "View exact crossing location on map",
    openGoogleMaps: "Open in Google Maps",
    changeCrossing: "CROSSING",
    pickerTitle: "Choose Crossing",
    pickerSubtitle: (count) => `${count} available crossings`,
    pickerSearchPlaceholder: "Search city, road, area, or station...",
    nearestToMe: "Nearest",
    findingNearest: "Locating...",
    allDistricts: "All",
    pickerEmpty: "No matching crossings found.",
    geoNotSupported: "Location is not supported on this browser.",
    geoDenied: "Allow location permission to sort by nearest crossing.",
    geoError: "Could not load nearby crossings right now.",
    welcomeTitle: "Find Your Nearest Crossing",
    welcomeBody:
      "Use your current location to automatically open the closest railway crossing, or choose a city/station manually.",
    useCurrentLocation: "Use My Location",
    pickManually: "Pick Manually",
    locatingNearest: "Finding nearest crossing...",
    popularCities: "Quick cities",
    awaySuffix: "km away",
    tapToEnlargeMap: "Tap map to enlarge",

    // Crossing Status Hero
    crossingStatus: "CROSSING STATUS",
    noActiveClosure: "NO ACTIVE CLOSURE",
    estimatedClosed: "ESTIMATED CLOSED",
    closingSoon: "CLOSING SOON",
    clearLabel: "CLEAR",
    lastConfirmedClosed: "LAST CONFIRMED CLOSED",
    lastConfirmedOpen: "LAST CONFIRMED OPEN",
    openValue: "OPEN",
    closedValue: "CLOSED",
    unknownValue: "UNKNOWN",
    estRemaining: "EST. REMAINING",
    nextTrainCaption: "NEXT TRAIN",
    currentStatusCaption: "CURRENT STATUS",
    trainPrefix: "TRAIN",
    minUnit: "MIN",

    descNoClosure2h: "No closure is expected in the next two hours.",
    descSingleClosure: (train) =>
      `Based on the estimated closure window for train ${train}.`,
    descMultiClosure: (count, labels) =>
      `Continuous closure for ${count} overlapping trains (${labels}).`,
    descApproaching: (train) =>
      `Train ${train} is approaching the crossing.`,
    descClearNow: "No closure is currently expected.",
    descIncompleteFallback: "Live train information is incomplete.",
    bannerIncompleteDefault:
      "Live data is incomplete; showing the last confirmed prediction.",

    // Gate Reports
    gateDown: "Gate Down",
    reportedGateDown: "Reported Gate Down",
    gateOpen: "Gate Open",
    reportedGateOpen: "Reported Gate Open",
    commuterReportsTitle: "COMMUTER REPORTS",
    commuterReportsHelp:
      "Live reports from people near the gate for this current cycle.",
    discrepancySuffix:
      "Reports in this cycle may reflect a gate state that differs from the railway estimate.",
    discrepancyDownMsg:
      "Community reports gate is DOWN, but live railway data predicts OPEN.",
    discrepancyOpenMsg:
      "Community reports gate is OPEN, but live railway data predicts CLOSED.",
    reportSavedNote: "Your report is saved. Tap again to remove it.",
    signInToReport: "Sign in with Google to report the gate status.",
    savingReport: "Saving report...",
    signInToSubmitReport: "Sign in with Google to submit a gate report.",

    // Freshness footnote
    updatedJustNow: "Updated just now",
    updatedOneMin: "Updated 1 min ago",
    updatedMinsAgo: (m) => `Updated ${m} min ago`,
    staleFootnote: (age) => `Showing last known data • ${age}`,
    budgetFootnote: (age) => `${age} • Quota-saving mode`,
    freshFootnote: (age) => `Estimate from train data • ${age}`,
    defaultFootnote:
      "Crossing status is estimated from train movement information",

    // ChronoStream
    upcomingTrains: "UPCOMING TRAINS",
    nextTwoHours: "NEXT 2 HOURS",
    emptyStream: "No upcoming crossing events detected.",
    nextApproach: "NEXT APPROACH",
    upcomingBadge: "UPCOMING",
    estimatedClosureLabel: "ESTIMATED CLOSURE",
    unavailable: "Unavailable",
    continuousTitle: (count) =>
      `CONTINUOUS CLOSURE • ${count} back-to-back trains`,
    continuousMeta: (start, end, mins, trains) =>
      `Gate may stay closed ${start} → ${end} (~${mins} min • ${trains})`,

    // Commuter Flash
    flashTitle: "COMMUTER FLASH",
    flashLive: "LIVE",
    flashReconnecting: "RECONNECTING",
    flashConnecting: "CONNECTING",
    recentObservations: "RECENT OBSERVATIONS",
    loadingMessages: "Loading messages...",
    noMessages: "No observations yet. Be the first to share one.",
    youAnonymous: "You · Anonymous",
    anonymousCommuter: "Anonymous commuter",
    observationType: "OBSERVATION TYPE",
    reportPlaceholder: "Report what you see...",
    charactersSuffix: "characters",
    signInToChat: "Sign in with Google to send an observation.",
    flashFooter: "Anonymous • Messages saved for this crossing",
    tags: {
      "GATE OPEN": "GATE OPEN",
      "GATE DOWN": "GATE DOWN",
      TRAFFIC: "TRAFFIC",
      "TRAIN APPROACHING": "TRAIN APPROACHING",
      OTHER: "OTHER",
    },

    // Install App Modal
    installBtn: "Install",
    installAria: "Add CrossSense to Home Screen",
    installTitle: "Add CrossSense to Home Screen",
    installSubtitle: "Open Gate 110 in one tap — full-screen like an app.",
    installNow: "Install CrossSense Now",
    installDeclined: "You can install anytime from the steps below.",
    iosTab: "iPhone (Safari)",
    androidTab: "Android (Chrome)",
    iosSteps: [
      { before: "Open this link in ", bold: "Safari", after: " (not WhatsApp or Chrome)." },
      { before: "Tap the ", bold: "Share", code: "□↑", after: " button at the bottom (or inside ⋯ on newer iOS)." },
      { before: "Scroll down and tap ", bold: "Add to Home Screen", after: "." },
      { before: "Keep ", bold: "Open as Web App", after: " ON and tap Add." },
    ],
    androidSteps: [
      { before: "Open this link in ", bold: "Chrome", after: " (or tap the button above if shown)." },
      { before: "Tap the menu icon ", bold: "⋮", code: "⋮", after: " at the top right." },
      { before: "Tap ", bold: "Install app", after: " or Add to Home screen." },
      { before: "Confirm ", bold: "Install", after: " — CrossSense appears on your Home Screen." },
    ],

    // Peak-Hour Insights (shown only once strong history exists)
    peakHoursTitle: "PEAK CLOSURE HOURS",
    peakHoursBadge: "HISTORY",
    peakHoursSummary: (labels) => `Busiest recorded windows: ${labels}`,
    avgClosureLabel: (mins) => `~${mins} min typical`,
    peakHoursFootnote: (days, cycles) =>
      `Based on ${cycles} recorded closures across ${days} days of visits.`,

    // Spotlight Tutorial
    tourSkip: "Skip",
    tourBack: "Back",
    tourNext: "Next",
    tourDone: "Got it!",
    tourStepCounter: (cur, total) => `${cur} of ${total}`,
    tourSteps: [
      {
        target: "status-hero",
        title: "Welcome to CrossSense",
        body: "This dial shows whether Lalru Gate 110 is estimated OPEN, CLOSING SOON, or CLOSED — based on live train movement data. Pick your language below!",
        showLangPicker: true,
      },
      {
        target: "vote-buttons",
        title: "Report What You Actually See",
        body: "At the gate? Tap Gate Down or Gate Open after signing in. Counts reset automatically on every new cycle — and warn everyone if 5+ people disagree with the estimate.",
      },
      {
        target: "chrono-stream",
        title: "Next 2 Hours of Trains",
        body: "See every upcoming train and its estimated closure window (-6 min to +3 min). Back-to-back overlapping trains show a yellow Continuous Closure banner.",
      },
      {
        target: "flash-fab",
        title: "Commuter Flash Live Chat",
        body: "Tap this button to read or post instant updates like traffic jams, open gate, or approaching trains. Updates arrive live in real time!",
      },
      {
        target: "header-tools",
        title: "Language, Install & Replay",
        body: "Switch between English & हिंदी anytime, add CrossSense to your phone's Home Screen like an app, or tap ? to replay this tour later.",
      },
    ],
  },

  hi: {
    // Header & Auth
    brandSubtitle: "रेलवे क्रॉसिंग लाइव जानकारी",
    signIn: "Google से साइन इन करें",
    signingIn: "साइन इन हो रहा है...",
    signOut: "साइन आउट",
    signInCancelled: "साइन इन रद्द किया गया।",
    signInFailed: "साइन इन नहीं हो सका। कृपया फिर प्रयास करें।",
    signOutFailed: "साइन आउट नहीं हो सका। कृपया फिर प्रयास करें।",
    commuterFallback: "यात्री",
    helpTourTitle: "टूर दोबारा देखें",
    langToggleLabel: "भाषा अंग्रेज़ी में बदलें",

    // App Shell
    initializing: "CrossSense शुरू हो रहा है...",
    connecting: "CrossSense से जुड़ रहे हैं...",
    connectionErrorTitle: "कनेक्शन त्रुटि",
    retry: "फिर से कोशिश करें",
    selectCrossing: "क्रॉसिंग चुनें:",
    gateWord: "गेट",
    stationFallback: "स्टेशन",
    mapBtn: "मैप",
    viewOnMap: "मैप पर क्रॉसिंग की सही जगह देखें",
    openGoogleMaps: "Google Maps में खोलें",
    changeCrossing: "क्रॉसिंग",
    pickerTitle: "क्रॉसिंग चुनें",
    pickerSubtitle: (count) => `${count} उपलब्ध क्रॉसिंग`,
    pickerSearchPlaceholder: "शहर, सड़क, इलाका या स्टेशन खोजें...",
    nearestToMe: "सबसे पास",
    findingNearest: "खोज रहे हैं...",
    allDistricts: "सभी",
    pickerEmpty: "कोई मिलती क्रॉसिंग नहीं मिली।",
    geoNotSupported: "यह ब्राउज़र लोकेशन सपोर्ट नहीं करता।",
    geoDenied: "नज़दीकी क्रॉसिंग देखने के लिए लोकेशन की अनुमति दें।",
    geoError: "अभी नज़दीकी क्रॉसिंग लोड नहीं हो सकी।",
    welcomeTitle: "अपनी सबसे नज़दीकी क्रॉसिंग चुनें",
    welcomeBody:
      "अपनी वर्तमान लोकेशन से सबसे पास की रेलवे क्रॉसिंग अपने-आप खोलें, या शहर/स्टेशन खुद चुनें।",
    useCurrentLocation: "मेरी लोकेशन इस्तेमाल करें",
    pickManually: "खुद चुनें",
    locatingNearest: "नज़दीकी क्रॉसिंग खोज रहे हैं...",
    popularCities: "प्रमुख शहर",
    awaySuffix: "किमी दूर",
    tapToEnlargeMap: "बड़ा देखने के लिए मैप पर टैप करें",

    // Crossing Status Hero
    crossingStatus: "क्रॉसिंग की स्थिति",
    noActiveClosure: "कोई बंद समय नहीं",
    estimatedClosed: "अनुमानित बंद",
    closingSoon: "जल्द बंद होगा",
    clearLabel: "साफ़ / खुला",
    lastConfirmedClosed: "अंतिम पुष्ट स्थिति: बंद",
    lastConfirmedOpen: "अंतिम पुष्ट स्थिति: खुला",
    openValue: "खुला",
    closedValue: "बंद",
    unknownValue: "अज्ञात",
    estRemaining: "अनुमानित शेष समय",
    nextTrainCaption: "अगली ट्रेन",
    currentStatusCaption: "वर्तमान स्थिति",
    trainPrefix: "ट्रेन",
    minUnit: "मिनट",

    descNoClosure2h: "अगले 2 घंटों में क्रॉसिंग बंद होने की संभावना नहीं है।",
    descSingleClosure: (train) =>
      `ट्रेन ${train} के अनुमानित बंद समय पर आधारित।`,
    descMultiClosure: (count, labels) =>
      `${count} लगातार ट्रेनों (${labels}) के कारण क्रॉसिंग लगातार बंद रह सकता है।`,
    descApproaching: (train) => `ट्रेन ${train} क्रॉसिंग के पास आ रही है।`,
    descClearNow: "अभी क्रॉसिंग बंद होने की उम्मीद नहीं है।",
    descIncompleteFallback: "लाइव ट्रेन जानकारी अधूरी है।",
    bannerIncompleteDefault:
      "लाइव डेटा अधूरा है; अंतिम पुष्ट अनुमान दिखाया जा रहा है।",

    // Gate Reports
    gateDown: "गेट बंद",
    reportedGateDown: "गेट बंद दर्ज किया",
    gateOpen: "गेट खुला",
    reportedGateOpen: "गेट खुला दर्ज किया",
    commuterReportsTitle: "यात्रियों की रिपोर्ट",
    commuterReportsHelp:
      "इस मौजूदा चक्र के लिए गेट के पास मौजूद लोगों की लाइव रिपोर्ट।",
    discrepancySuffix:
      "इस चक्र की रिपोर्ट रेलवे अनुमान से अलग स्थिति दर्शा सकती है।",
    discrepancyDownMsg:
      "यात्री बता रहे हैं कि गेट बंद है, जबकि लाइव डेटा खुला दिखा रहा है।",
    discrepancyOpenMsg:
      "यात्री बता रहे हैं कि गेट खुला है, जबकि लाइव डेटा बंद दिखा रहा है।",
    reportSavedNote: "आपकी रिपोर्ट सेव है। हटाने के लिए फिर टैप करें।",
    signInToReport: "गेट की स्थिति रिपोर्ट करने के लिए Google से साइन इन करें।",
    savingReport: "रिपोर्ट सेव हो रही है...",
    signInToSubmitReport: "रिपोर्ट भेजने के लिए Google से साइन इन करें।",

    // Freshness footnote
    updatedJustNow: "अभी अपडेट हुआ",
    updatedOneMin: "1 मिनट पहले अपडेट",
    updatedMinsAgo: (m) => `${m} मिनट पहले अपडेट`,
    staleFootnote: (age) => `पिछला ज्ञात डेटा • ${age}`,
    budgetFootnote: (age) => `${age} • डेटा-बचत मोड`,
    freshFootnote: (age) => `ट्रेन डेटा अनुमान • ${age}`,
    defaultFootnote: "क्रॉसिंग की स्थिति लाइव ट्रेन मूवमेंट पर आधारित अनुमान है",

    // ChronoStream
    upcomingTrains: "आने वाली ट्रेनें",
    nextTwoHours: "अगले 2 घंटे",
    emptyStream: "आने वाले 2 घंटों में कोई ट्रेन नहीं है।",
    nextApproach: "अगली ट्रेन",
    upcomingBadge: "आगामी",
    estimatedClosureLabel: "अनुमानित बंद",
    unavailable: "उपलब्ध नहीं",
    continuousTitle: (count) =>
      `लगातार बंद • ${count} ट्रेनें एक के बाद एक`,
    continuousMeta: (start, end, mins, trains) =>
      `गेट ${start} → ${end} तक बंद रह सकता है (~${mins} मिनट • ${trains})`,

    // Commuter Flash
    flashTitle: "कम्यूटर फ़्लैश",
    flashLive: "लाइव",
    flashReconnecting: "दोबारा जुड़ रहे हैं",
    flashConnecting: "जुड़ रहे हैं",
    recentObservations: "ताज़ा अपडेट्स",
    loadingMessages: "मैसेज लोड हो रहे हैं...",
    noMessages: "अभी कोई अपडेट नहीं है। सबसे पहले आप बताएं!",
    youAnonymous: "आप · गुमनाम",
    anonymousCommuter: "गुमनाम यात्री",
    observationType: "अपडेट का प्रकार",
    reportPlaceholder: "जो आप देख रहे हैं लिखें...",
    charactersSuffix: "अक्षर",
    signInToChat: "अपडेट भेजने के लिए Google से साइन इन करें।",
    flashFooter: "गुमनाम • इस क्रॉसिंग के मैसेज सेव रहते हैं",
    tags: {
      "GATE OPEN": "गेट खुला",
      "GATE DOWN": "गेट बंद",
      TRAFFIC: "ट्रैफ़िक जाम",
      "TRAIN APPROACHING": "ट्रेन आ रही है",
      OTHER: "अन्य",
    },

    // Install App Modal
    installBtn: "ऐप जोड़ें",
    installAria: "CrossSense को होम स्क्रीन पर जोड़ें",
    installTitle: "होम स्क्रीन पर जोड़ें",
    installSubtitle: "गेट 110 को एक टैप में ऐप की तरह फुल-स्क्रीन खोलें।",
    installNow: "अभी इंस्टॉल करें",
    installDeclined: "आप नीचे दिए गए स्टेप्स से कभी भी जोड़ सकते हैं।",
    iosTab: "iPhone (Safari)",
    androidTab: "Android (Chrome)",
    iosSteps: [
      { before: "यह लिंक ", bold: "Safari", after: " में खोलें (WhatsApp या Chrome में नहीं)।" },
      { before: "नीचे ", bold: "Share", code: "□↑", after: " बटन दबाएं (नए iOS में ⋯ के अंदर)।" },
      { before: "नीचे स्क्रॉल करके ", bold: "Add to Home Screen", after: " चुनें।" },
      { before: "", bold: "Open as Web App", after: " चालू रखें और Add दबाएं।" },
    ],
    androidSteps: [
      { before: "यह लिंक ", bold: "Chrome", after: " में खोलें (या ऊपर वाला बटन दबाएं)।" },
      { before: "ऊपर दाईं ओर मेन्यू ", bold: "⋮", code: "⋮", after: " दबाएं।" },
      { before: "", bold: "Install app", after: " या Add to Home screen दबाएं।" },
      { before: "", bold: "Install", after: " की पुष्टि करें — CrossSense होम स्क्रीन पर आ जाएगा।" },
    ],

    // Peak-Hour Insights (shown only once strong history exists)
    peakHoursTitle: "सबसे व्यस्त बंद समय",
    peakHoursBadge: "इतिहास",
    peakHoursSummary: (labels) => `सबसे व्यस्त समय: ${labels}`,
    avgClosureLabel: (mins) => `लगभग ${mins} मिनट औसत`,
    peakHoursFootnote: (days, cycles) =>
      `${days} दिनों के दौरान दर्ज ${cycles} बंद घटनाओं पर आधारित।`,

    // Spotlight Tutorial
    tourSkip: "छोड़ें",
    tourBack: "पीछे",
    tourNext: "आगे",
    tourDone: "समझ गया!",
    tourStepCounter: (cur, total) => `${cur} / ${total}`,
    tourSteps: [
      {
        target: "status-hero",
        title: "CrossSense में आपका स्वागत है",
        body: "यह डायल बताता है कि लाइव ट्रेन डेटा के अनुसार लालड़ू गेट 110 खुला है, जल्द बंद होगा या बंद है। नीचे अपनी भाषा चुनें!",
        showLangPicker: true,
      },
      {
        target: "vote-buttons",
        title: "सच्ची स्थिति रिपोर्ट करें",
        body: "गेट के पास हैं? साइन इन करके 'गेट बंद' या 'गेट खुला' दबाएं। हर नए चक्र पर काउंट अपने-आप रीसेट होता है — और 5+ लोग असहमत हों तो चेतावनी दिखती है।",
      },
      {
        target: "chrono-stream",
        title: "अगले 2 घंटों की ट्रेनें",
        body: "यहाँ हर आने वाली ट्रेन और उसका अनुमानित बंद समय (-6 से +3 मिनट) दिखता है। लगातार ट्रेनों पर पीली चेतावनी पट्टी दिखती है।",
      },
      {
        target: "flash-fab",
        title: "कम्यूटर फ़्लैश लाइव चैट",
        body: "ट्रैफ़िक जाम, खुला गेट या ट्रेन आने की ताज़ा जानकारी तुरंत पढ़ने और भेजने के लिए इस बटन को दबाएं। मैसेज लाइव आते हैं!",
      },
      {
        target: "header-tools",
        title: "भाषा, ऐप इंस्टॉल और गाइड",
        body: "कभी भी English / हिंदी बदलें, इसे फोन की होम स्क्रीन पर ऐप की तरह जोड़ें, या ? दबाकर यह टूर दोबारा देखें।",
      },
    ],
  },
};
