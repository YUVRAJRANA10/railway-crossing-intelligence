export const TRANSLATIONS = {
  en: {
    // Header & Auth
    brandSubtitle: "Live Railway Crossings",
    brandCountSubtitle: (count) => `${count} crossings`,
    liveIndicatorTitle: "Live status active",
    switchToDark: "Switch to Dark Mode",
    switchToLight: "Switch to Light Mode",
    themeDarkLabel: "Dark",
    themeLightLabel: "Light",
    signIn: "Sign in with Google",
    signInShort: "Sign in",
    signInCompact: "Login",
    signingIn: "Signing in...",
    signOut: "Sign out",
    signInCancelled: "Sign-in cancelled.",
    signInFailed: "Unable to sign in. Please try again.",
    signOutFailed: "Unable to sign out. Please try again.",
    commuterFallback: "Commuter",
    helpTourTitle: "Take quick tour",
    langToggleLabel: "Switch language to Hindi",

    // App Shell
    initializing: "INITIALIZING PHATAKLIVE...",
    connecting: "LOADING CROSSING DATA...",
    connectionErrorTitle: "Connection Error",
    retry: "Retry",
    selectCrossing: "Select crossing",
    gateWord: "GATE",
    stationFallback: "STATION",
    mapBtn: "Map",
    viewOnMap: "View exact crossing location on map",
    openGoogleMaps: "Open in Google Maps",
    tapToEnlargeMap: "Tap map to enlarge",
    coordinatesLabel: "Coordinates",
    trackLayoutLabel: "Track Layout",
    multiTracksLabel: (count) => `${count} tracks`,
    singleTrackLabel: "Level crossing",

    // Location Bar & Picker
    changeBtn: "Change",
    changeLocationAria: "Change crossing or location",
    locationBarHint: "Nearest active crossing",
    pickerTitle: "Select Crossing",
    pickerSubtitle: (count, states) =>
      `${count} crossings across ${states} states`,
    pickerSearchPlaceholder: "Search city, road, area, or station...",
    nearestToMe: "Nearest",
    findingNearest: "Locating...",
    allDistricts: "All",
    pickerEmpty: "No matching crossings found.",
    geoNotSupported: "Location is not supported on this browser.",
    geoDenied: "Allow location permission to sort by nearest crossing.",
    geoError: "Could not load nearby crossings right now.",
    popularCities: "Popular cities",
    awaySuffix: "km away",

    // First-Time Welcome Screen
    welcomeCoverageBadge: (count, states) =>
      `${count} CROSSINGS • ${states} STATES`,
    welcomeCoverageFallback: "LIVE PAN-INDIA CROSSINGS",
    welcomeTitle: "Find Your Nearest Crossing",
    welcomeBody:
      "Check if your railway phatak is open or closing before you leave home.",
    useCurrentLocation: "Use My Current Location",
    pickManually: "Search City or Station",
    locatingNearest: "Finding nearest crossing...",
    welcomePrivacy:
      "Location is used only to find nearby crossings. No train data is fetched until you choose.",

    // Crossing Status Hero
    crossingStatus: "CROSSING STATUS",
    noActiveClosure: "NO ACTIVE CLOSURE",
    estimatedClosed: "ESTIMATED CLOSED",
    closingSoon: "CLOSING SOON",
    clearLabel: "CLEAR • GATE OPEN",
    lastConfirmedClosed: "LAST CONFIRMED CLOSED",
    lastConfirmedOpen: "LAST CONFIRMED OPEN",
    openValue: "OPEN",
    closedValue: "CLOSED",
    unknownValue: "UNKNOWN",
    estReopenLabel: "Est. reopen",
    estClosureWindowLabel: "Est. closure window",
    trainPrefix: "TRAIN",
    minUnit: "MIN",

    descNoClosure2h: "No closure is expected in the next two hours.",
    descSingleClosure: (train) =>
      `Estimated closure window active for train ${train}.`,
    descMultiClosure: (count, labels) =>
      `Continuous closure for ${count} overlapping trains (${labels}).`,
    descApproaching: (train) =>
      `Train ${train} is approaching. Cross now if you are already near the gate.`,
    descClearWithNext: (train, time) =>
      `Road is clear. Next approach is Train ${train} around ${time}.`,
    descClearNow: "No closure is currently expected.",
    descIncompleteFallback: "Live train information is incomplete.",
    bannerIncompleteDefault:
      "Live data is incomplete; showing the last confirmed prediction.",

    // Gate Reports
    gateDown: "Gate Down",
    reportedGateDown: "Reported Down",
    gateOpen: "Gate Open",
    reportedGateOpen: "Reported Open",
    shortDown: "Down",
    shortOpen: "Open",
    commuterReportsTitle: "COMMUTER REPORTS",
    commuterReportsHelp: "Live reports near gate for this cycle",
    discrepancySuffix:
      "Reports reflect what commuters currently see at the gate.",
    discrepancyDownMsg:
      "Community Conflict: commuters report Gate Down, but train estimate shows Open.",
    discrepancyOpenMsg:
      "Community Conflict: commuters report Gate Open, but train estimate shows Closed.",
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
      "Crossing status is estimated from live train movement data",

    // ChronoStream
    upcomingTrains: "Upcoming Trains (Next 2 Hours)",
    nextTwoHours: "NEXT 2 HOURS",
    trainCountLabel: (n) => (n === 1 ? "1 train" : `${n} trains`),
    emptyStream: "No upcoming crossing events in the next 2 hours.",
    nextApproach: "NEXT APPROACH",
    upcomingBadge: "UPCOMING",
    activeNowLabel: "ACTIVE",
    inMinutesShort: (m) => `IN ${m} MIN`,
    estimatedClosureLabel: "Est. closure",
    unavailable: "Unavailable",
    continuousTitle: (count) =>
      `CONTINUOUS CLOSURE • ${count} back-to-back trains`,
    continuousMeta: (start, end, mins, trains) =>
      `${start} → ${end} • ~${mins} min • ${trains}`,

    // Commuter Flash
    flashTitle: "Commuter Flash",
    flashFabLabel: "Commuter Flash",
    flashLive: "LIVE",
    flashReconnecting: "RECONNECTING",
    flashConnecting: "CONNECTING",
    loadingMessages: "Loading messages...",
    noMessages: "No observations yet. Be the first to share an update.",
    youAnonymous: "You · Anonymous",
    anonymousCommuter: "Anonymous commuter",
    observationType: "Observation type",
    reportPlaceholder: "Share a quick gate update...",
    emptyChatError: "Write a short observation before sending.",
    maxChatError: "Your observation must be 140 characters or fewer.",
    signInToChat: "Sign in with Google to send a live update.",
    flashFooter: "Anonymous local updates • Saved for this crossing",
    tags: {
      "GATE OPEN": "GATE OPEN",
      "GATE DOWN": "GATE DOWN",
      TRAFFIC: "TRAFFIC",
      "TRAIN APPROACHING": "TRAIN APPROACHING",
      OTHER: "OTHER",
    },

    // Install App Modal
    installBtn: "Install",
    installAria: "Install PhatakLive App",
    installTitle: "Install PhatakLive",
    installSubtitle: "Instant one-tap launch from your home screen.",
    installNow: "Install PhatakLive App",
    installDeclined: "You can install anytime from the steps below.",
    iosTab: "iPhone Safari",
    androidTab: "Android Chrome",
    iosSteps: [
      { before: "Open this link in ", bold: "Safari", after: " (not WhatsApp or Chrome)." },
      { before: "Tap the ", bold: "Share", code: "□↑", after: " icon at the bottom of Safari." },
      { before: "Scroll down and tap ", bold: "Add to Home Screen", after: "." },
      { before: "Keep ", bold: "Open as Web App", after: " ON and tap Add." },
    ],
    androidSteps: [
      { before: "Open this link in ", bold: "Chrome", after: " (or tap the install button below)." },
      { before: "Tap the menu icon ", bold: "⋮", code: "⋮", after: " at the top right." },
      { before: "Choose ", bold: "Install app", after: " or Add to Home screen." },
      { before: "Confirm ", bold: "Install", after: " — PhatakLive appears on your home screen." },
    ],

    // Peak-Hour Insights (shown only once strong history exists)
    peakHoursTitle: "Peak Closure Hours (IST)",
    peakHoursBadge: "HISTORY",
    peakHoursSummary: (labels) => `Busiest recorded windows: ${labels}`,
    avgClosureLabel: (mins) => `~${mins} min typical`,
    peakHoursFootnote: (days, cycles) =>
      `Based on ${cycles} recorded closures across ${days} days of visits.`,

    // Footer
    footerTagline:
      "Live railway crossing estimates and commuter updates across India.",
    footerSwitchCrossing: "Change Crossing",
    footerQuickTour: "Quick Tour",
    footerEstimatesNote: "Train-based estimates, not guaranteed gate status",
    footerRequestGate: "Send Feedback / Gate",

    // Dynamic Spotlight Tutorial (works for any of the 28,419 crossings)
    tourSkip: "Skip tour",
    tourBack: "Back",
    tourNext: "Next",
    tourDone: "Got it!",
    tourStepCounter: (cur, total) => `STEP ${cur} OF ${total}`,
    tourSteps: [
      {
        target: "status-hero",
        title: "Welcome to PhatakLive",
        body: "See whether this railway crossing is estimated OPEN, CLOSING SOON, or CLOSED from live train data. Choose your language below!",
        showLangPicker: true,
      },
      {
        target: "location-bar",
        title: "Switch Crossing Anytime",
        body: "Tap this location bar to switch to your nearest crossing via GPS, or search any city, road, or station across India.",
      },
      {
        target: "mini-map",
        title: "Exact Gate Map",
        body: "Tap the mini-map preview to view the exact coordinates, track layout, and open directions in Google Maps.",
      },
      {
        target: "vote-buttons",
        title: "Report Live Gate Status",
        body: "At the gate? Sign in and tap Gate Down or Gate Open. Counts reset each cycle, and 5+ opposing votes trigger a conflict warning.",
      },
      {
        target: "chrono-stream",
        title: "Next 2 Hours of Trains",
        body: "Every upcoming train shows its estimated closure window (-6 min to +3 min). Back-to-back trains show an amber Continuous Closure banner.",
      },
      {
        target: "flash-fab",
        title: "Commuter Flash Live Chat",
        body: "Tap here to read or post instant anonymous updates about traffic, gate barriers, or approaching trains in real time.",
      },
      {
        target: "header-tools",
        title: "Theme, Language & Install",
        body: "Toggle Light / Dark mode, switch between EN and हिंदी, add PhatakLive to your home screen, or tap ? to replay this tour.",
      },
    ],
  },

  hi: {
    // Header & Auth
    brandSubtitle: "लाइव रेलवे फाटक",
    brandCountSubtitle: (count) => `${count} फाटक`,
    liveIndicatorTitle: "लाइव स्थिति सक्रिय",
    switchToDark: "डार्क मोड चालू करें",
    switchToLight: "लाइट मोड चालू करें",
    themeDarkLabel: "डार्क",
    themeLightLabel: "लाइट",
    signIn: "Google से साइन इन करें",
    signInShort: "साइन इन",
    signInCompact: "लॉगिन",
    signingIn: "साइन इन...",
    signOut: "साइन आउट",
    signInCancelled: "साइन इन रद्द किया गया।",
    signInFailed: "साइन इन नहीं हो सका। कृपया फिर प्रयास करें।",
    signOutFailed: "साइन आउट नहीं हो सका। कृपया फिर प्रयास करें।",
    commuterFallback: "यात्री",
    helpTourTitle: "टूर दोबारा देखें",
    langToggleLabel: "भाषा अंग्रेज़ी में बदलें",

    // App Shell
    initializing: "PhatakLive शुरू हो रहा है...",
    connecting: "फाटक डेटा लोड हो रहा है...",
    connectionErrorTitle: "कनेक्शन त्रुटि",
    retry: "फिर से कोशिश करें",
    selectCrossing: "फाटक चुनें",
    gateWord: "गेट",
    stationFallback: "स्टेशन",
    mapBtn: "मैप",
    viewOnMap: "मैप पर फाटक की सही जगह देखें",
    openGoogleMaps: "Google Maps में खोलें",
    tapToEnlargeMap: "बड़ा देखने के लिए मैप पर टैप करें",
    coordinatesLabel: "निर्देशांक",
    trackLayoutLabel: "ट्रैक लेआउट",
    multiTracksLabel: (count) => `${count} ट्रैक`,
    singleTrackLabel: "लेवल क्रॉसिंग",

    // Location Bar & Picker
    changeBtn: "बदलें",
    changeLocationAria: "फाटक या लोकेशन बदलें",
    locationBarHint: "सबसे नज़दीकी सक्रिय फाटक",
    pickerTitle: "फाटक चुनें",
    pickerSubtitle: (count, states) => `${states} राज्यों में ${count} फाटक`,
    pickerSearchPlaceholder: "शहर, सड़क, इलाका या स्टेशन खोजें...",
    nearestToMe: "सबसे पास",
    findingNearest: "खोज रहे हैं...",
    allDistricts: "सभी",
    pickerEmpty: "कोई मिलता फाटक नहीं मिला।",
    geoNotSupported: "यह ब्राउज़र लोकेशन सपोर्ट नहीं करता।",
    geoDenied: "नज़दीकी फाटक देखने के लिए लोकेशन की अनुमति दें।",
    geoError: "अभी नज़दीकी फाटक लोड नहीं हो सका।",
    popularCities: "प्रमुख शहर",
    awaySuffix: "किमी दूर",

    // First-Time Welcome Screen
    welcomeCoverageBadge: (count, states) => `${count} फाटक • ${states} राज्य`,
    welcomeCoverageFallback: "पूरे भारत के लाइव फाटक",
    welcomeTitle: "अपना नज़दीकी फाटक खोजें",
    welcomeBody:
      "घर से निकलने से पहले जानें कि रेलवे फाटक खुला है या बंद होने वाला है।",
    useCurrentLocation: "मेरी वर्तमान लोकेशन चुनें",
    pickManually: "शहर या स्टेशन खोजें",
    locatingNearest: "नज़दीकी फाटक खोज रहे हैं...",
    welcomePrivacy:
      "लोकेशन केवल नज़दीकी फाटक दिखाने के लिए उपयोग होती है। चुनने से पहले ट्रेन डेटा नहीं लिया जाता।",

    // Crossing Status Hero
    crossingStatus: "फाटक की स्थिति",
    noActiveClosure: "कोई बंद समय नहीं",
    estimatedClosed: "अनुमानित बंद",
    closingSoon: "जल्द बंद होगा",
    clearLabel: "साफ़ • फाटक खुला है",
    lastConfirmedClosed: "अंतिम पुष्ट स्थिति: बंद",
    lastConfirmedOpen: "अंतिम पुष्ट स्थिति: खुला",
    openValue: "खुला है",
    closedValue: "बंद",
    unknownValue: "अज्ञात",
    estReopenLabel: "खुलने का अनुमान",
    estClosureWindowLabel: "अनुमानित बंद समय",
    trainPrefix: "ट्रेन",
    minUnit: "मिनट",

    descNoClosure2h: "अगले 2 घंटों में फाटक बंद होने की संभावना नहीं है।",
    descSingleClosure: (train) =>
      `ट्रेन ${train} के लिए अनुमानित बंद समय लागू है।`,
    descMultiClosure: (count, labels) =>
      `${count} लगातार ट्रेनों (${labels}) के कारण फाटक लगातार बंद रह सकता है।`,
    descApproaching: (train) =>
      `ट्रेन ${train} पास आ रही है। अगर आप पास हैं तो सावधानी से पार करें।`,
    descClearWithNext: (train, time) =>
      `रास्ता साफ है। अगली ट्रेन ${train} लगभग ${time} बजे संभावित है।`,
    descClearNow: "अभी फाटक बंद होने की उम्मीद नहीं है।",
    descIncompleteFallback: "लाइव ट्रेन जानकारी अधूरी है।",
    bannerIncompleteDefault:
      "लाइव डेटा अधूरा है; अंतिम पुष्ट अनुमान दिखाया जा रहा है।",

    // Gate Reports
    gateDown: "फाटक बंद",
    reportedGateDown: "बंद दर्ज किया",
    gateOpen: "फाटक खुला",
    reportedGateOpen: "खुला दर्ज किया",
    shortDown: "बंद",
    shortOpen: "खुला",
    commuterReportsTitle: "यात्रियों की रिपोर्ट",
    commuterReportsHelp: "इस चक्र के लिए फाटक के पास लाइव रिपोर्ट",
    discrepancySuffix:
      "यात्रियों की रिपोर्ट मौजूदा वास्तविक स्थिति दर्शा सकती है।",
    discrepancyDownMsg:
      "सामुदायिक मतभेद: यात्री फाटक बंद बता रहे हैं, जबकि अनुमान खुला दिखा रहा है।",
    discrepancyOpenMsg:
      "सामुदायिक मतभेद: यात्री फाटक खुला बता रहे हैं, जबकि अनुमान बंद दिखा रहा है।",
    reportSavedNote: "आपकी रिपोर्ट सेव है। हटाने के लिए फिर टैप करें।",
    signInToReport: "फाटक की स्थिति रिपोर्ट करने के लिए Google से साइन इन करें।",
    savingReport: "रिपोर्ट सेव हो रही है...",
    signInToSubmitReport: "रिपोर्ट भेजने के लिए Google से साइन इन करें।",

    // Freshness footnote
    updatedJustNow: "अभी अपडेट हुआ",
    updatedOneMin: "1 मिनट पहले अपडेट",
    updatedMinsAgo: (m) => `${m} मिनट पहले अपडेट`,
    staleFootnote: (age) => `पिछला ज्ञात डेटा • ${age}`,
    budgetFootnote: (age) => `${age} • डेटा-बचत मोड`,
    freshFootnote: (age) => `ट्रेन डेटा से अनुमान • ${age}`,
    defaultFootnote: "फाटक की स्थिति लाइव ट्रेन मूवमेंट पर आधारित अनुमान है",

    // ChronoStream
    upcomingTrains: "आने वाली ट्रेनें (अगले 2 घंटे)",
    nextTwoHours: "अगले 2 घंटे",
    trainCountLabel: (n) => `${n} ट्रेनें`,
    emptyStream: "आने वाले 2 घंटों में कोई ट्रेन नहीं है।",
    nextApproach: "अगली ट्रेन",
    upcomingBadge: "आगामी",
    activeNowLabel: "सक्रिय",
    inMinutesShort: (m) => `${m} मिनट में`,
    estimatedClosureLabel: "अनुमानित बंद",
    unavailable: "उपलब्ध नहीं",
    continuousTitle: (count) =>
      `लगातार बंद • ${count} ट्रेनें एक के बाद एक`,
    continuousMeta: (start, end, mins, trains) =>
      `${start} → ${end} • ~${mins} मिनट • ${trains}`,

    // Commuter Flash
    flashTitle: "कम्यूटर फ्लैश",
    flashFabLabel: "कम्यूटर फ्लैश",
    flashLive: "लाइव",
    flashReconnecting: "दोबारा जुड़ रहे हैं",
    flashConnecting: "जुड़ रहे हैं",
    loadingMessages: "मैसेज लोड हो रहे हैं...",
    noMessages: "अभी कोई अपडेट नहीं है। सबसे पहले आप बताएं!",
    youAnonymous: "आप · गुमनाम",
    anonymousCommuter: "गुमनाम यात्री",
    observationType: "अपडेट का प्रकार",
    reportPlaceholder: "ताज़ा स्थिति साझा करें...",
    emptyChatError: "भेजने से पहले छोटा संदेश लिखें।",
    maxChatError: "संदेश 140 अक्षरों या उससे कम होना चाहिए।",
    signInToChat: "लाइव अपडेट भेजने के लिए Google से साइन इन करें।",
    flashFooter: "गुमनाम स्थानीय अपडेट • इस फाटक के लिए सेव",
    tags: {
      "GATE OPEN": "फाटक खुला",
      "GATE DOWN": "फाटक बंद",
      TRAFFIC: "ट्रैफ़िक जाम",
      "TRAIN APPROACHING": "ट्रेन आ रही है",
      OTHER: "अन्य",
    },

    // Install App Modal
    installBtn: "इंस्टॉल",
    installAria: "PhatakLive ऐप जोड़ें",
    installTitle: "PhatakLive इंस्टॉल करें",
    installSubtitle: "होम स्क्रीन से एक टैप में तुरंत खोलें।",
    installNow: "PhatakLive ऐप इंस्टॉल करें",
    installDeclined: "आप नीचे दिए गए स्टेप्स से कभी भी जोड़ सकते हैं।",
    iosTab: "iPhone Safari",
    androidTab: "Android Chrome",
    iosSteps: [
      { before: "यह लिंक ", bold: "Safari", after: " में खोलें (WhatsApp या Chrome में नहीं)।" },
      { before: "Safari में नीचे ", bold: "Share", code: "□↑", after: " आइकन दबाएं।" },
      { before: "नीचे स्क्रॉल करके ", bold: "Add to Home Screen", after: " चुनें।" },
      { before: "", bold: "Open as Web App", after: " चालू रखें और Add दबाएं।" },
    ],
    androidSteps: [
      { before: "यह लिंक ", bold: "Chrome", after: " में खोलें (या नीचे इंस्टॉल बटन दबाएं)।" },
      { before: "ऊपर दाईं ओर मेन्यू ", bold: "⋮", code: "⋮", after: " दबाएं।" },
      { before: "", bold: "Install app", after: " या Add to Home screen चुनें।" },
      { before: "", bold: "Install", after: " की पुष्टि करें — PhatakLive होम स्क्रीन पर आ जाएगा।" },
    ],

    // Peak-Hour Insights (shown only once strong history exists)
    peakHoursTitle: "व्यस्त बंद घंटे (IST)",
    peakHoursBadge: "इतिहास",
    peakHoursSummary: (labels) => `सबसे व्यस्त समय: ${labels}`,
    avgClosureLabel: (mins) => `लगभग ${mins} मिनट औसत`,
    peakHoursFootnote: (days, cycles) =>
      `${days} दिनों के दौरान दर्ज ${cycles} बंद घटनाओं पर आधारित।`,

    // Footer
    footerTagline:
      "पूरे भारत में रेलवे फाटक का लाइव अनुमान और यात्रियों के ताज़ा अपडेट।",
    footerSwitchCrossing: "फाटक बदलें",
    footerQuickTour: "गाइड देखें",
    footerEstimatesNote: "ट्रेन डेटा पर आधारित अनुमान",
    footerRequestGate: "सुझाव / नया फाटक",

    // Dynamic Spotlight Tutorial
    tourSkip: "छोड़ें",
    tourBack: "पीछे",
    tourNext: "आगे बढ़ें",
    tourDone: "समझ गया!",
    tourStepCounter: (cur, total) => `चरण ${cur} / ${total}`,
    tourSteps: [
      {
        target: "status-hero",
        title: "PhatakLive में आपका स्वागत है",
        body: "लाइव ट्रेन डेटा के आधार पर देखें कि यह रेलवे फाटक खुला है, जल्द बंद होगा या बंद है। नीचे अपनी भाषा चुनें!",
        showLangPicker: true,
      },
      {
        target: "location-bar",
        title: "कभी भी फाटक बदलें",
        body: "GPS से नज़दीकी फाटक खोलने या भारत के किसी भी शहर, सड़क या स्टेशन को खोजने के लिए इस बार पर टैप करें।",
      },
      {
        target: "mini-map",
        title: "सही फाटक मैप",
        body: "निर्देशांक, ट्रैक जानकारी और Google Maps दिशा के लिए इस मिनी-मैप पर टैप करें।",
      },
      {
        target: "vote-buttons",
        title: "लाइव स्थिति रिपोर्ट करें",
        body: "फाटक के पास हैं? साइन इन करके 'फाटक बंद' या 'फाटक खुला' दबाएं। 5+ यात्री असहमत हों तो चेतावनी दिखती है।",
      },
      {
        target: "chrono-stream",
        title: "अगले 2 घंटों की ट्रेनें",
        body: "हर आने वाली ट्रेन और उसका अनुमानित बंद समय (-6 से +3 मिनट) यहाँ दिखता है। लगातार ट्रेनों पर पीली चेतावनी पट्टी आती है।",
      },
      {
        target: "flash-fab",
        title: "कम्यूटर फ्लैश लाइव चैट",
        body: "ट्रैफ़िक, खुले फाटक या ट्रेन आने की ताज़ा गुमनाम जानकारी तुरंत पढ़ने और भेजने के लिए यहाँ टैप करें।",
      },
      {
        target: "header-tools",
        title: "थीम, भाषा और इंस्टॉल",
        body: "लाइट / डार्क मोड बदलें, EN / हिंदी चुनें, होम स्क्रीन पर ऐप जोड़ें, या ? दबाकर यह टूर दोबारा देखें।",
      },
    ],
  },
};
