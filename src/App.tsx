import { useState, useEffect, useMemo, useRef, Suspense, lazy } from 'react';
import {
  DEFAULT_LOCATION_OFFSETS,
  DEFAULT_TIMETABLE,
  LOCATION_DETAILS,
} from './data/defaultData';
import { LocationOffsets, TimetableData, LocationMeta, AppLanguage } from './types';
import {
  getBasePrayerTimesForDate,
  calculateGooglePrayerTimesForLocation,
  computeDayPrayerTimes,
  formatDateKey,
} from './utils/prayerCalc';
import {
  findClosestConstituency,
  matchConstituencyByAddressText,
  reverseGeocodeCity,
  isWithinBarakValley,
} from './utils/geoDetect';
import { calculateHijriFromDate } from './utils/hijriCalendar';
import { MuslimAppView } from './components/MuslimAppView';
import { playPrayerChime, playAzan, stopAzan, setAzanEndCallback, showSafeNotification } from './utils/audioAlert';
import { Volume2, Square, CheckCircle2 } from 'lucide-react';
import { UserAccount, AuthMode } from './types/auth';
import { getCurrentUser } from './utils/authStorage';

async function fetchWithTimeout(url: string, timeoutMs = 3500): Promise<Response> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(id);
  }
}

// Lazy-loaded heavy tabs & modals (downloaded only when opened)
const PrayersTabView = lazy(() =>
  import('./components/PrayersTabView').then((m) => ({ default: m.PrayersTabView }))
);
const LocationPickerModal = lazy(() =>
  import('./components/LocationPickerModal').then((m) => ({ default: m.LocationPickerModal }))
);
const DataEditorModal = lazy(() =>
  import('./components/DataEditorModal').then((m) => ({ default: m.DataEditorModal }))
);
const MosqueSettingsModal = lazy(() =>
  import('./components/MosqueSettingsModal').then((m) => ({ default: m.MosqueSettingsModal }))
);
const InstallHelpModal = lazy(() =>
  import('./components/InstallHelpModal').then((m) => ({ default: m.InstallHelpModal }))
);
const AuthModal = lazy(() =>
  import('./components/AuthModal').then((m) => ({ default: m.AuthModal }))
);
const FirebaseSyncModal = lazy(() =>
  import('./components/FirebaseSyncModal').then((m) => ({ default: m.FirebaseSyncModal }))
);

const STORAGE_LOC_ID_KEY = 'app_selected_location_id_v1';
const STORAGE_CITY_KEY = 'app_user_city_v1';
const STORAGE_COORDS_KEY = 'app_user_coords_v1';
const STORAGE_CUSTOM_LOC_KEY = 'app_custom_location_v1';

export default function App() {
  // Authentication state (reads only localStorage synchronously)
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() => getCurrentUser());
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [authModalMode, setAuthModalMode] = useState<AuthMode>('signup');

  const handleOpenAuth = (mode: AuthMode = 'signup') => {
    setAuthModalMode(mode);
    setIsAuthModalOpen(true);
  };

  // State for user data
  const [locationOffsets, setLocationOffsets] = useState<LocationOffsets>(DEFAULT_LOCATION_OFFSETS);
  const [timetable, setTimetable] = useState<TimetableData>(DEFAULT_TIMETABLE);

  // Cached location state for instant startup
  const [selectedLocationId, setSelectedLocationId] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_LOC_ID_KEY) || 'patharkandi';
    } catch {
      return 'patharkandi';
    }
  });
  const [customOffset, setCustomOffset] = useState<number>(0);
  const [isLocationPickerOpen, setIsLocationPickerOpen] = useState<boolean>(false);
  const [detectedCustomLocation, setDetectedCustomLocation] = useState<LocationMeta | null>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_CUSTOM_LOC_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());
  const [use24Hour, setUse24Hour] = useState<boolean>(false);
  const [asrMethod, setAsrMethod] = useState<'hanafi' | 'shafii'>('hanafi');
  const [isDataModalOpen, setIsDataModalOpen] = useState<boolean>(false);
  const [isMosqueModalOpen, setIsMosqueModalOpen] = useState<boolean>(false);
  const [isInstallHelpOpen, setIsInstallHelpOpen] = useState<boolean>(false);
  const [isFirebaseSyncOpen, setIsFirebaseSyncOpen] = useState<boolean>(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'daily' | 'arabic' | 'poster' | 'all'>('daily');
  const [mainNavTab, setMainNavTab] = useState<'home' | 'prayers' | 'quran' | 'ummah' | 'matrimony'>('home');
  const [appLang, setAppLang] = useState<AppLanguage>(() => {
    try {
      const saved = localStorage.getItem('muslim_app_lang');
      if (saved === 'ur' || saved === 'en' || saved === 'bn') return saved as AppLanguage;
    } catch {
      // ignore
    }
    return 'en';
  });

  const lang = appLang;

  const handleSelectLang = (newLang: AppLanguage) => {
    setAppLang(newLang);
    try {
      localStorage.setItem('muslim_app_lang', newLang);
    } catch {
      // ignore
    }
  };

  const [userCoords, setUserCoords] = useState<{ lat: number | null; lon: number | null }>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_COORDS_KEY);
      return saved ? JSON.parse(saved) : { lat: null, lon: null };
    } catch {
      return { lat: null, lon: null };
    }
  });

  // Persist selected location & custom location automatically
  const updateSelectedLocationId = (id: string, customLoc?: LocationMeta) => {
    if (customLoc) {
      setDetectedCustomLocation(customLoc);
      try {
        localStorage.setItem(STORAGE_CUSTOM_LOC_KEY, JSON.stringify(customLoc));
      } catch {
        // ignore
      }
    }
    setSelectedLocationId(id);
    try {
      localStorage.setItem(STORAGE_LOC_ID_KEY, id);
    } catch {
      // ignore
    }
  };

  // PWA Install prompt listener
  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const handleBeforeInstallPrompt = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  }, []);

  const handleInstallPwa = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setDeferredPrompt(null);
      }
    }
  };

  // হিজরি / আরবী ক্যালেন্ডার চাঁদ দেখার সামঞ্জস্য
  const [hijriAdjustment, setHijriAdjustment] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('hijriAdjustment');
      return saved !== null ? parseInt(saved, 10) : 0;
    } catch {
      return 0;
    }
  });

  const handleHijriAdjustmentChange = (adj: number) => {
    setHijriAdjustment(adj);
    try {
      localStorage.setItem('hijriAdjustment', adj.toString());
    } catch {
      // ignore
    }
  };

  // ইউজারের শহরের নাম ও GPS স্টোর করার জন্য স্টেট
  const [userCity, setUserCity] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_CITY_KEY) || '';
    } catch {
      return '';
    }
  });
  const [isDetectingLocation, setIsDetectingLocation] = useState<boolean>(false);
  const [locationStatusMsg, setLocationStatusMsg] = useState<string>('');

  const updateUserCity = (city: string) => {
    setUserCity(city);
    try {
      if (city) {
        localStorage.setItem(STORAGE_CITY_KEY, city);
      } else {
        localStorage.removeItem(STORAGE_CITY_KEY);
      }
    } catch {
      // ignore
    }
  };

  // মসজিদের তথ্য ও অ্যালার্মের স্টেট
  const [mosqueName, setMosqueName] = useState<string>(() => {
    try {
      return localStorage.getItem('mosqueName') || '';
    } catch {
      return '';
    }
  });

  const [jamaatTimes, setJamaatTimes] = useState<{ [key: string]: string }>(() => {
    try {
      const saved = localStorage.getItem('jamaatTimes');
      return saved ? JSON.parse(saved) : { Fajr: '', Dhuhr: '', Asr: '', Maghrib: '', Isha: '' };
    } catch {
      return { Fajr: '', Dhuhr: '', Asr: '', Maghrib: '', Isha: '' };
    }
  });

  const lastNotifiedMinuteRef = useRef<string>('');

  // জামাতের সময় আযান বাজানোর সেটিং
  const [playAzanOnJamaat, setPlayAzanOnJamaat] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('playAzanOnJamaat');
      return saved !== null ? saved === 'true' : true;
    } catch {
      return true;
    }
  });

  const [isAzanActive, setIsAzanActive] = useState<boolean>(false);
  const [activeJamaatAlert, setActiveJamaatAlert] = useState<{ prayer: string; time: string } | null>(null);
  const [saveToastMsg, setSaveToastMsg] = useState<string>('');
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (msg: string) => {
    setSaveToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setSaveToastMsg(''), 3500);
  };

  const handleTogglePlayAzan = (enabled: boolean) => {
    setPlayAzanOnJamaat(enabled);
    try {
      localStorage.setItem('playAzanOnJamaat', String(enabled));
    } catch (err) {
      console.warn('Storage save error:', err);
    }
  };

  useEffect(() => {
    setAzanEndCallback(() => {
      setIsAzanActive(false);
      setActiveJamaatAlert(null);
    });
  }, []);

  // তথ্য সেভ করার ফাংশন (Firebase SDK dynamically loaded in background)
  const saveMosqueSettings = (name: string, times: { [key: string]: string }) => {
    setMosqueName(name);
    setJamaatTimes(times);
    try {
      localStorage.setItem('mosqueName', name);
      localStorage.setItem('jamaatTimes', JSON.stringify(times));
    } catch (err) {
      console.warn('Storage save warning:', err);
    }

    showToast('মসজিদ ও জামাতের সময় সফলভাবে সেভ হয়েছে!');

    // ক্লাউড ফায়ারবেসে ব্যাকগ্রাউন্ডে সেভ করার চেষ্টা (পারমিশন না থাকলে নীরবে স্থানীয়ভাবে সংরক্ষিত থাকবে)
    import('./utils/firebaseDataSync')
      .then(({ saveAllPrayerAppDataToFirebase }) =>
        saveAllPrayerAppDataToFirebase({
          mosqueName: name,
          jamaatTimes: times,
          locationOffsets,
          timetable,
          playAzanOnJamaat,
          hijriAdjustment,
        })
      )
      .then((res) => {
        if (res?.success) {
          showToast('মসজিদ ও জামাতের সময় সফলভাবে সেভ হয়েছে এবং ফায়ারবেস ক্লাউডে সংরক্ষিত হয়েছে!');
        }
      })
      .catch(() => {});

    // নোটিফিকেশনের পারমিশন নেওয়া (নিরাপদভাবে)
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try {
        Promise.resolve(Notification.requestPermission()).catch(() => {});
      } catch {
        // ignore if restricted
      }
    }
  };

  // সময় চেক করে অ্যালার্ম/আজান দেওয়ার ইফেক্ট (ভারতীয় সময় IST)
  useEffect(() => {
    const interval = setInterval(() => {
      const now = new Date();
      const currentTime = now.toLocaleTimeString('en-GB', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });

      Object.entries(jamaatTimes).forEach(([prayer, time]) => {
        if (time && time === currentTime) {
          const alertKey = `${prayer}_${currentTime}`;
          if (lastNotifiedMinuteRef.current !== alertKey) {
            lastNotifiedMinuteRef.current = alertKey;

            if (playAzanOnJamaat) {
              playAzan(1.0).then((success) => {
                if (success) {
                  setIsAzanActive(true);
                  setActiveJamaatAlert({ prayer, time: currentTime });
                }
              });
            } else {
              playPrayerChime();
            }

            showSafeNotification(
              `🕌 ${mosqueName || 'মসজিদ'} - জামাতের সময়!`,
              `${prayer} নামাজের জামাতের সময় হয়ে গেছে।`
            );
          }
        }
      });
    }, 30000);

    return () => clearInterval(interval);
  }, [jamaatTimes, mosqueName, playAzanOnJamaat]);

  // আইপি ভিত্তিক ফলব্যাক লোকেশন ফাংশন
  const tryIpFallback = async () => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let data: any = null;
      try {
        const res = await fetchWithTimeout('https://ipapi.co/json/', 3500);
        if (res.ok) data = await res.json();
      } catch {
        // try alternative IP service
      }

      if (!data) {
        try {
          const res = await fetchWithTimeout('https://ipwho.is/', 3500);
          if (res.ok) {
            const raw = await res.json();
            if (raw.success !== false) {
              data = {
                city: raw.city,
                region: raw.region,
                latitude: raw.latitude,
                longitude: raw.longitude,
              };
            }
          }
        } catch {
          // fallback
        }
      }

      if (data) {
        const city = data.city || data.region || (lang === 'bn' ? 'আপনার অঞ্চল' : lang === 'ur' ? 'آپ کا علاقہ' : 'Your Region');
        updateUserCity(city);
        if (typeof data.latitude === 'number' && typeof data.longitude === 'number') {
          const ipAddressObj = { city: data.city || '', region: data.region || '' };
          if (isWithinBarakValley(data.latitude, data.longitude, ipAddressObj)) {
            const { constituency } = findClosestConstituency(data.latitude, data.longitude);
            updateSelectedLocationId(constituency.id);
            const constName = lang === 'en' ? constituency.name : constituency.nameBn;
            setLocationStatusMsg(
              lang === 'en'
                ? `Detected via IP: ${city} (${constName} • Barak Valley)`
                : lang === 'ur'
                ? `آئی پی سے شناخت: ${city} (${constituency.name} • براک وادی)`
                : `আইপি দ্বারা সনাক্তকৃত: ${city} (${constName} বিধানসভা • বরাক উপত্যকা)`
            );
            return;
          } else {
            // Outside Barak Valley -> lazy-load All India city list
            const { ALL_INDIA_LOCATIONS } = await import('./data/allIndiaLocations');
            const matchIndia = ALL_INDIA_LOCATIONS.find(
              (loc) =>
                loc.name.toLowerCase() === city.toLowerCase() ||
                (loc.district && loc.district.toLowerCase() === city.toLowerCase())
            );
            if (matchIndia) {
              updateSelectedLocationId(matchIndia.id, matchIndia);
              setLocationStatusMsg(
                lang === 'en'
                  ? `Detected via IP: ${matchIndia.name} (Google Method)`
                  : lang === 'ur'
                  ? `آئی پی سے شناخت: ${matchIndia.name} (گوگل طریقہ)`
                  : `আইপি দ্বারা সনাক্তকৃত: ${matchIndia.name} (গুগল পদ্ধতি)`
              );
              return;
            } else {
              const customLoc: LocationMeta = {
                id: 'gps_detected',
                name: city,
                district: data.region || '',
                state: data.region || 'India',
                offset: 0,
                lat: data.latitude,
                lon: data.longitude,
                isBarakValley: false,
                description: `${city} (Google Method)`,
              };
              updateSelectedLocationId('gps_detected', customLoc);
              setLocationStatusMsg(
                lang === 'en'
                  ? `Detected via IP: ${city} (Google Method)`
                  : lang === 'ur'
                  ? `آئی پی سے شناخت: ${city} (گوگل طریقہ)`
                  : `আইপি দ্বারা সনাক্তকৃত: ${city} (গুগল পদ্ধতি)`
              );
              return;
            }
          }
        }
        setLocationStatusMsg(
          lang === 'en' ? `Detected via IP: ${city}` : lang === 'ur' ? `آئی پی سے شناخت: ${city}` : `আইপি দ্বারা সনাক্তকৃত: ${city}`
        );
        return;
      }
    } catch {
      // Network or CORS issue, handled gracefully
    }
    setLocationStatusMsg(
      lang === 'en'
        ? 'Location not found. Please choose your location from the list.'
        : lang === 'ur'
        ? 'مقام نہیں ملا۔ برائے مہربانی فہرست سے انتخاب کریں۔'
        : 'লোকেশন পাওয়া যায়নি। তালিকা থেকে আপনার স্থান বেছে নিন।'
    );
  };

  // কারেন্ট লোকেশনের নাম বের করার ফাংশন
  const detectUserLocation = (highAccuracy = true) => {
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      setIsDetectingLocation(true);
      setLocationStatusMsg(
        lang === 'en'
          ? 'Acquiring GPS location...'
          : lang === 'ur'
          ? 'جی پی ایس مقام حاصل کیا جا رہا ہے...'
          : 'জিপিএস লোকেশন সনাক্ত করা হচ্ছে...'
      );

      const handleCoordsSuccess = async (position: GeolocationPosition) => {
        const { latitude, longitude } = position.coords;
        const coords = { lat: latitude, lon: longitude };
        setUserCoords(coords);
        try {
          localStorage.setItem(STORAGE_COORDS_KEY, JSON.stringify(coords));
        } catch {
          // ignore
        }

        try {
          const { city, addressObj } = await reverseGeocodeCity(latitude, longitude);
          if (city) {
            updateUserCity(city);
          }

          if (isWithinBarakValley(latitude, longitude, addressObj)) {
            if (addressObj) {
              const textMatch = matchConstituencyByAddressText(addressObj);
              if (textMatch) {
                updateSelectedLocationId(textMatch.id);
                setLocationStatusMsg('');
                return;
              }
            }

            const { constituency, distanceKm } = findClosestConstituency(latitude, longitude);
            updateSelectedLocationId(constituency.id);
            const constName = lang === 'en' ? constituency.name : constituency.nameBn;
            setLocationStatusMsg(
              lang === 'en'
                ? `Nearest detected: ${city || constName} (~${distanceKm} km • Barak Valley)`
                : lang === 'ur'
                ? `قریبی مقام: ${city || constName} (~${distanceKm} کلومیٹر • براک وادی)`
                : `শনাক্তকৃত নিকটবর্তী: ${city || constName} (~${distanceKm} কিমি • বরাক উপত্যকা)`
            );
          } else {
            const cityName = city || (lang === 'en' ? 'India Location' : 'ভারতের অবস্থান');
            const { ALL_INDIA_LOCATIONS } = await import('./data/allIndiaLocations');
            const matchIndia = ALL_INDIA_LOCATIONS.find(
              (loc) => loc.name.toLowerCase() === cityName.toLowerCase()
            );
            if (matchIndia) {
              updateSelectedLocationId(matchIndia.id, matchIndia);
              setLocationStatusMsg(
                lang === 'en'
                  ? `Detected via GPS: ${matchIndia.name} (Google Method)`
                  : lang === 'ur'
                  ? `جی پی ایس سے شناخت: ${matchIndia.name} (گوگل طریقہ)`
                  : `জিপিএস দ্বারা সনাক্তকৃত: ${matchIndia.name} (গুগল পদ্ধতি)`
              );
            } else {
              const customGpsLoc: LocationMeta = {
                id: 'gps_detected',
                name: cityName,
                district: addressObj?.state_district || addressObj?.county || '',
                state: addressObj?.state || 'India',
                offset: 0,
                lat: latitude,
                lon: longitude,
                isBarakValley: false,
                description: `${cityName} (Google Method)`,
              };
              updateSelectedLocationId('gps_detected', customGpsLoc);
              setLocationStatusMsg(
                lang === 'en'
                  ? `Detected via GPS: ${cityName} (Google Method)`
                  : lang === 'ur'
                  ? `جی پی ایس سے شناخت: ${cityName} (گوگل طریقہ)`
                  : `জিপিএস দ্বারা সনাক্তকৃত: ${cityName} (গুগল পদ্ধতি)`
              );
            }
          }
        } catch {
          if (isWithinBarakValley(latitude, longitude)) {
            const { constituency } = findClosestConstituency(latitude, longitude);
            const constName = lang === 'en' ? constituency.name : constituency.nameBn;
            updateUserCity(constName);
            updateSelectedLocationId(constituency.id);
            setLocationStatusMsg(
              lang === 'en'
                ? `Detected Constituency: ${constName} (Barak Valley)`
                : lang === 'ur'
                ? `شناخت شدہ حلقہ: ${constituency.name} (براک وادی)`
                : `শনাক্তকৃত বিধানসভা: ${constituency.nameBn} (বরাক উপত্যকা)`
            );
          } else {
            const customGpsLoc: LocationMeta = {
              id: 'gps_detected',
              name: lang === 'en' ? 'Current Location' : 'বর্তমান অবস্থান',
              district: '',
              state: 'India',
              offset: 0,
              lat: latitude,
              lon: longitude,
              isBarakValley: false,
              description: lang === 'en' ? 'Current Location (Google Method)' : 'বর্তমান অবস্থান (গুগল পদ্ধতি)',
            };
            updateSelectedLocationId('gps_detected', customGpsLoc);
            setLocationStatusMsg(
              lang === 'en'
                ? 'Applied Google calculation via GPS coordinates'
                : lang === 'ur'
                ? 'جی پی ایس سے گوگل طریقہ لاگو کیا گیا'
                : 'জিপিএস স্থানাঙ্ক দ্বারা গুগল পদ্ধতি প্রয়োগ করা হয়েছে'
            );
          }
        } finally {
          setIsDetectingLocation(false);
        }
      };

      const onGeolocationError = async (err: GeolocationPositionError) => {
        if (highAccuracy) {
          // Retry with lower accuracy only on explicit user click
          navigator.geolocation.getCurrentPosition(
            handleCoordsSuccess,
            async (finalError) => {
              setIsDetectingLocation(false);
              if (finalError && finalError.code === 1) {
                setLocationStatusMsg(
                  lang === 'en'
                    ? 'Location permission denied. Defaulted to Silchar.'
                    : lang === 'ur'
                    ? 'مقام کی اجازت نہیں ملی۔ سلچر طے ہے۔'
                    : 'লোকেশন পারমিশন মেলেনি। ডিফল্টভাবে শিলচর সেট করা আছে।'
                );
              } else {
                await tryIpFallback();
              }
            },
            { timeout: 6000, enableHighAccuracy: false, maximumAge: 60000 }
          );
        } else {
          setIsDetectingLocation(false);
          if (err && err.code !== 1) {
            await tryIpFallback();
          }
        }
      };

      navigator.geolocation.getCurrentPosition(
        handleCoordsSuccess,
        onGeolocationError,
        highAccuracy
          ? { timeout: 8000, enableHighAccuracy: true, maximumAge: 0 }
          : { timeout: 4000, enableHighAccuracy: false, maximumAge: 300000 }
      );
    } else {
      setIsDetectingLocation(false);
      tryIpFallback();
    }
  };

  // Startup location: instant if cached, otherwise run lightweight background check after mount
  useEffect(() => {
    let hasCached = false;
    try {
      hasCached = Boolean(localStorage.getItem(STORAGE_LOC_ID_KEY) || localStorage.getItem(STORAGE_CITY_KEY));
    } catch {
      hasCached = false;
    }
    if (!hasCached) {
      const timer = setTimeout(() => {
        detectUserLocation(false);
      }, 600);
      return () => clearTimeout(timer);
    }
  }, []);

  const handleClearDetectedLocation = () => {
    updateUserCity('');
    setLocationStatusMsg('');
  };

  // Update prayer-countdown minute state only when the minute actually changes (avoids 1s full-app re-renders!)
  const [currentMinutesNow, setCurrentMinutesNow] = useState<number>(() => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  });

  useEffect(() => {
    const timer = setInterval(() => {
      const d = new Date();
      const mins = d.getHours() * 60 + d.getMinutes();
      setCurrentMinutesNow((prev) => (prev !== mins ? mins : prev));
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  // Construct Barak Valley location list
  const barakLocations: LocationMeta[] = useMemo(() => {
    return (Object.entries(locationOffsets) as [string, number][]).map(([id, offset]) => {
      const details = LOCATION_DETAILS[id] || {
        id,
        name: id.charAt(0).toUpperCase() + id.slice(1),
        district: '',
        state: 'Assam',
        description: `${offset >= 0 ? `+${offset}` : offset} min offset`,
      };
      return {
        ...details,
        offset,
        isBarakValley: true,
      };
    });
  }, [locationOffsets]);

  // Selected location object (Barak Valley or cached custom/All-India location)
  const activeLocation: LocationMeta = useMemo(() => {
    if (selectedLocationId === 'custom') {
      return {
        id: 'custom',
        name: 'Custom Location',
        district: 'Barak Valley Region',
        state: 'Custom',
        offset: customOffset,
        description: `Manual adjustment of ${customOffset >= 0 ? `+${customOffset}` : customOffset} min from Silchar`,
        isCustom: true,
        isBarakValley: true,
      };
    }
    if (detectedCustomLocation && detectedCustomLocation.id === selectedLocationId) {
      return detectedCustomLocation;
    }
    const foundBarak = barakLocations.find((l) => l.id === selectedLocationId);
    if (foundBarak) return foundBarak;

    return {
      id: 'silchar',
      name: 'Silchar',
      district: 'Cachar',
      state: 'Assam',
      offset: 0,
      description: 'Base Station (0 min)',
      isBarakValley: true,
    };
  }, [selectedLocationId, customOffset, barakLocations, detectedCustomLocation]);

  // If saved locationId is an All-India city without cached LocationMeta, resolve it lazily
  useEffect(() => {
    if (
      selectedLocationId &&
      selectedLocationId !== 'custom' &&
      !barakLocations.some((l) => l.id === selectedLocationId) &&
      (!detectedCustomLocation || detectedCustomLocation.id !== selectedLocationId)
    ) {
      import('./data/allIndiaLocations').then(({ ALL_INDIA_LOCATIONS }) => {
        const match = ALL_INDIA_LOCATIONS.find((l) => l.id === selectedLocationId);
        if (match) {
          setDetectedCustomLocation(match);
          try {
            localStorage.setItem(STORAGE_CUSTOM_LOC_KEY, JSON.stringify(match));
          } catch {
            // ignore
          }
        }
      });
    }
  }, [selectedLocationId, barakLocations, detectedCustomLocation]);

  // Base prayer times for the chosen date
  const basePrayerTimes = useMemo(() => {
    const isBarak = Boolean(
      activeLocation.isBarakValley ||
      ['cachar', 'hailakandi', 'karimganj'].includes(activeLocation.district?.toLowerCase() || '') ||
      activeLocation.id === 'silchar' ||
      activeLocation.id === 'custom' ||
      DEFAULT_LOCATION_OFFSETS[activeLocation.id] !== undefined
    );

    if (isBarak) {
      return getBasePrayerTimesForDate(selectedDate, timetable, asrMethod);
    } else {
      const lat = activeLocation.lat ?? 22.5726;
      const lon = activeLocation.lon ?? 88.3639;
      return calculateGooglePrayerTimesForLocation(lat, lon, selectedDate, asrMethod);
    }
  }, [selectedDate, timetable, asrMethod, activeLocation]);

  const dateKey = formatDateKey(selectedDate);
  const hasUserOverride = Boolean(timetable[dateKey]);

  // Computed prayer times for active location with offset applied
  const { prayers, nextPrayer, currentPrayer, minutesToNext } = useMemo(() => {
    return computeDayPrayerTimes(
      basePrayerTimes,
      activeLocation.offset,
      currentMinutesNow,
      use24Hour
    );
  }, [basePrayerTimes, activeLocation.offset, currentMinutesNow, use24Hour]);

  // Date step helpers
  const handlePrevDay = () => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() - 1);
    setSelectedDate(d);
  };

  const handleNextDay = () => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() + 1);
    setSelectedDate(d);
  };

  const handleSaveJson = (newOffsets: LocationOffsets, newTimetable: TimetableData) => {
    setLocationOffsets(newOffsets);
    setTimetable(newTimetable);
    import('./utils/firebaseDataSync')
      .then(({ saveAllPrayerAppDataToFirebase }) =>
        saveAllPrayerAppDataToFirebase({
          locationOffsets: newOffsets,
          timetable: newTimetable,
          mosqueName,
          jamaatTimes,
          playAzanOnJamaat,
          hijriAdjustment,
        })
      )
      .catch((err) => console.warn('Background Firebase timetable save error:', err));
  };

  const handleApplyRemoteData = (remoteData: {
    timetable?: TimetableData;
    locationOffsets?: LocationOffsets;
    mosqueSettings?: {
      mosqueName: string;
      jamaatTimes: Record<string, string>;
      playAzanOnJamaat: boolean;
      hijriAdjustment: number;
    };
  }) => {
    if (remoteData.timetable) {
      setTimetable(remoteData.timetable);
    }
    if (remoteData.locationOffsets) {
      setLocationOffsets(remoteData.locationOffsets);
    }
    if (remoteData.mosqueSettings) {
      if (remoteData.mosqueSettings.mosqueName) {
        setMosqueName(remoteData.mosqueSettings.mosqueName);
        try {
          localStorage.setItem('mosqueName', remoteData.mosqueSettings.mosqueName);
        } catch {}
      }
      if (remoteData.mosqueSettings.jamaatTimes) {
        setJamaatTimes(remoteData.mosqueSettings.jamaatTimes);
        try {
          localStorage.setItem('jamaatTimes', JSON.stringify(remoteData.mosqueSettings.jamaatTimes));
        } catch {}
      }
      if (remoteData.mosqueSettings.playAzanOnJamaat !== undefined) {
        setPlayAzanOnJamaat(remoteData.mosqueSettings.playAzanOnJamaat);
        try {
          localStorage.setItem('playAzanOnJamaat', String(remoteData.mosqueSettings.playAzanOnJamaat));
        } catch {}
      }
      if (remoteData.mosqueSettings.hijriAdjustment !== undefined) {
        setHijriAdjustment(remoteData.mosqueSettings.hijriAdjustment);
        try {
          localStorage.setItem('hijriAdjustment', String(remoteData.mosqueSettings.hijriAdjustment));
        } catch {}
      }
    }
  };

  // Note: Cloud sync to Firebase is triggered manually via FirebaseSyncModal or after explicit settings changes,
  // preventing automatic startup writes from hitting Firestore permission errors on first load.

  const handleResetJson = () => {
    setLocationOffsets(DEFAULT_LOCATION_OFFSETS);
    setTimetable(DEFAULT_TIMETABLE);
    setCustomOffset(0);
  };

  const hijriData = useMemo(() => {
    return calculateHijriFromDate(selectedDate, hijriAdjustment);
  }, [selectedDate, hijriAdjustment]);

  const sunrisePrayer = prayers.find((p) => p.key === 'sunrise');
  const sunriseTimeStr = sunrisePrayer?.adjustedTime ? String(sunrisePrayer.adjustedTime).toLowerCase() : '5:23 am';

  const prayerNameMap: Record<string, string> = {
    sehri_end: 'Fajr',
    sunrise: 'Ishraq',
    dhuhr: 'Dhuhr',
    asr: 'Asr',
    maghrib: 'Maghrib',
    isha: 'Isha',
  };

  const nextPrayerNameStr = nextPrayer?.key ? (prayerNameMap[nextPrayer.key] || 'Fajr') : 'Fajr';
  const currentPrayerNameStr = currentPrayer?.key ? (prayerNameMap[currentPrayer.key] || '') : '';
  const nextPrayerTimeStr = nextPrayer?.adjustedTime ? String(nextPrayer.adjustedTime).toLowerCase() : '4:08 am';

  return (
    <>
      <MuslimAppView
        activeTab={mainNavTab}
        setActiveTab={setMainNavTab}
        userCity={userCity}
        isDetectingLocation={isDetectingLocation}
        locationStatusMsg={locationStatusMsg}
        onDetectLocation={() => detectUserLocation(true)}
        userLat={userCoords.lat}
        userLon={userCoords.lon}
        activeLocation={activeLocation}
        hijriDateFormattedEn={hijriData.formattedEn}
        hijriDateFormattedBn={hijriData.formattedBn}
        nextPrayerName={nextPrayerNameStr}
        currentPrayerName={currentPrayerNameStr}
        nextPrayerTime={nextPrayerTimeStr}
        sunriseTime={sunriseTimeStr}
        minutesToNext={minutesToNext}
        mosqueName={mosqueName}
        jamaatTimes={jamaatTimes}
        onOpenMosqueSettings={() => setIsMosqueModalOpen(true)}
        lang={appLang}
        onSelectLang={handleSelectLang}
        onOpenLocationPicker={() => setIsLocationPickerOpen(true)}
        currentUser={currentUser}
        onOpenAuth={handleOpenAuth}
        onOpenFirebaseSync={() => setIsFirebaseSyncOpen(true)}
        onOpenDataModal={() => setIsDataModalOpen(true)}
        onOpenInstallHelp={() => setIsInstallHelpOpen(true)}
        prayersChildren={
          mainNavTab === 'prayers' ? (
            <Suspense
              fallback={
                <div className="py-16 flex flex-col items-center justify-center gap-3 text-emerald-300/80">
                  <div className="w-7 h-7 rounded-full border-2 border-[#E2A336] border-t-transparent animate-spin" />
                  <span className="text-xs font-medium">Loading Timetable...</span>
                </div>
              }
            >
              <PrayersTabView
                barakLocations={barakLocations}
                selectedLocationId={selectedLocationId}
                onSelectLocation={(id) => updateSelectedLocationId(id)}
                customOffset={customOffset}
                onCustomOffsetChange={setCustomOffset}
                use24Hour={use24Hour}
                onToggle24Hour={() => setUse24Hour(!use24Hour)}
                asrMethod={asrMethod}
                onToggleAsrMethod={() => setAsrMethod(asrMethod === 'hanafi' ? 'shafii' : 'hanafi')}
                onOpenDataModal={() => setIsDataModalOpen(true)}
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
                onPrevDay={handlePrevDay}
                onNextDay={handleNextDay}
                hasUserOverride={hasUserOverride}
                userCity={userCity}
                isDetectingLocation={isDetectingLocation}
                locationStatusMsg={locationStatusMsg}
                onDetectLocation={() => detectUserLocation(true)}
                onClearDetectedLocation={handleClearDetectedLocation}
                mosqueName={mosqueName}
                onMosqueNameChange={setMosqueName}
                jamaatTimes={jamaatTimes}
                onJamaatTimesChange={setJamaatTimes}
                onOpenMosqueSettings={() => setIsMosqueModalOpen(true)}
                onSaveMosqueSettings={saveMosqueSettings}
                hijriAdjustment={hijriAdjustment}
                onHijriAdjustmentChange={handleHijriAdjustmentChange}
                onOpenInstallHelp={() => setIsInstallHelpOpen(true)}
                onOpenLocationPicker={() => setIsLocationPickerOpen(true)}
                lang={appLang}
                currentUser={currentUser}
                onOpenAuth={handleOpenAuth}
                onOpenFirebaseSync={() => setIsFirebaseSyncOpen(true)}
                activeTab={activeTab}
                onSelectActiveTab={setActiveTab}
                activeLocation={activeLocation}
                basePrayerTimes={basePrayerTimes}
                prayers={prayers}
                nextPrayer={nextPrayer}
                currentPrayer={currentPrayer}
                minutesToNext={minutesToNext}
                timetable={timetable}
                playAzanOnJamaat={playAzanOnJamaat}
                onTogglePlayAzan={handleTogglePlayAzan}
                isAzanActive={isAzanActive}
                onSetAzanActive={setIsAzanActive}
                onClearJamaatAlert={() => setActiveJamaatAlert(null)}
              />
            </Suspense>
          ) : null
        }
      />

      {/* Lazy-mounted Modals (Only downloaded & mounted when user opens them) */}
      <Suspense fallback={null}>
        {isLocationPickerOpen && (
          <LocationPickerModal
            isOpen={isLocationPickerOpen}
            onClose={() => setIsLocationPickerOpen(false)}
            barakLocations={barakLocations}
            selectedLocationId={selectedLocationId}
            onSelectLocation={(id, customLoc) => {
              updateSelectedLocationId(id, customLoc);
            }}
            onDetectLocation={() => detectUserLocation(true)}
            isDetectingLocation={isDetectingLocation}
            lang={appLang}
            customOffset={customOffset}
            onCustomOffsetChange={setCustomOffset}
          />
        )}

        {isDataModalOpen && (
          <DataEditorModal
            isOpen={isDataModalOpen}
            onClose={() => setIsDataModalOpen(false)}
            locationOffsets={locationOffsets}
            timetable={timetable}
            onSave={handleSaveJson}
            onReset={handleResetJson}
          />
        )}

        {isMosqueModalOpen && (
          <MosqueSettingsModal
            isOpen={isMosqueModalOpen}
            onClose={() => setIsMosqueModalOpen(false)}
            mosqueName={mosqueName}
            jamaatTimes={jamaatTimes}
            onSave={saveMosqueSettings}
            currentPrayers={prayers}
            playAzanOnJamaat={playAzanOnJamaat}
            onTogglePlayAzan={handleTogglePlayAzan}
          />
        )}

        {isInstallHelpOpen && (
          <InstallHelpModal
            isOpen={isInstallHelpOpen}
            onClose={() => setIsInstallHelpOpen(false)}
            onInstallPwa={handleInstallPwa}
            canInstallPwa={!!deferredPrompt}
          />
        )}

        {isAuthModalOpen && (
          <AuthModal
            isOpen={isAuthModalOpen}
            onClose={() => setIsAuthModalOpen(false)}
            currentUser={currentUser}
            onUserChange={setCurrentUser}
            initialMode={authModalMode}
            lang={appLang}
          />
        )}

        {isFirebaseSyncOpen && (
          <FirebaseSyncModal
            isOpen={isFirebaseSyncOpen}
            onClose={() => setIsFirebaseSyncOpen(false)}
            locationOffsets={locationOffsets}
            timetable={timetable}
            mosqueName={mosqueName}
            jamaatTimes={jamaatTimes}
            playAzanOnJamaat={playAzanOnJamaat}
            hijriAdjustment={hijriAdjustment}
            lang={appLang}
            onApplyRemoteData={handleApplyRemoteData}
          />
        )}
      </Suspense>

      {/* Non-blocking Save Toast Banner */}
      {saveToastMsg && (
        <div className="fixed top-4 right-4 left-4 sm:left-auto sm:w-96 z-50 bg-emerald-900 border border-[#E2A336] text-white px-4 py-3 rounded-xl shadow-2xl flex items-center gap-2.5 text-xs font-semibold animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-[#E2A336] shrink-0" />
          <span>{saveToastMsg}</span>
        </div>
      )}

      {/* Floating Active Azan / Jamaat Alert Banner */}
      {activeJamaatAlert && (
        <div className="fixed bottom-16 right-5 left-5 sm:left-auto sm:w-96 z-50 bg-[#09332E] text-white p-4 rounded-2xl border border-[#E2A336] shadow-2xl shadow-black/80 flex items-center justify-between gap-3 animate-in fade-in slide-in-from-bottom-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
              <Volume2 className="w-5 h-5 animate-pulse text-[#E2A336]" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-white">
                🕌 {mosqueName ? `${mosqueName} - ` : ''}{activeJamaatAlert.prayer} জামাতের সময়!
              </h4>
              <p className="text-[11px] text-[#E2A336] font-medium flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#E2A336] animate-ping"></span>
                <span>সুমধুর আযান চলছে...</span>
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              stopAzan();
              setIsAzanActive(false);
              setActiveJamaatAlert(null);
            }}
            className="px-3.5 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-xl transition-colors shadow-sm shrink-0 cursor-pointer flex items-center gap-1.5"
          >
            <Square className="w-3.5 h-3.5 fill-current" />
            <span>থামান</span>
          </button>
        </div>
      )}
    </>
  );
}
