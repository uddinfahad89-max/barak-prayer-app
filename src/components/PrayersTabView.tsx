import React, { Suspense, lazy } from 'react';
import { Clock, FileText, Sparkles, Moon, ShieldCheck, Volume2, Square, Heart } from 'lucide-react';
import { LocationMeta, TimetableData, PrayerDisplayInfo, PrayerTimetableItem, AppLanguage } from '../types';
import { UserAccount, AuthMode } from '../types/auth';
import { Header } from './Header';
import { CurrentPrayerCard } from './CurrentPrayerCard';
import { DailyPrayerGrid } from './DailyPrayerGrid';
import { LocationComparison } from './LocationComparison';
import { FastingDuaCard } from './FastingDuaCard';
import { IndianTimePicker } from './IndianTimePicker';
import { playAzan, stopAzan } from '../utils/audioAlert';

const ArabicCalendarView = lazy(() =>
  import('./ArabicCalendarView').then((m) => ({ default: m.ArabicCalendarView }))
);
const CalendarPosterView = lazy(() =>
  import('./CalendarPosterView').then((m) => ({ default: m.CalendarPosterView }))
);
const TimetableTable = lazy(() =>
  import('./TimetableTable').then((m) => ({ default: m.TimetableTable }))
);

interface PrayersTabViewProps {
  barakLocations: LocationMeta[];
  selectedLocationId: string;
  onSelectLocation: (id: string) => void;
  customOffset: number;
  onCustomOffsetChange: (val: number) => void;
  use24Hour: boolean;
  onToggle24Hour: () => void;
  asrMethod: 'hanafi' | 'shafii';
  onToggleAsrMethod: () => void;
  onOpenDataModal: () => void;
  selectedDate: Date;
  onSelectDate: (date: Date) => void;
  onPrevDay: () => void;
  onNextDay: () => void;
  hasUserOverride: boolean;
  userCity: string;
  isDetectingLocation: boolean;
  locationStatusMsg: string;
  onDetectLocation: () => void;
  onClearDetectedLocation: () => void;
  mosqueName: string;
  onMosqueNameChange: (name: string) => void;
  jamaatTimes: { [key: string]: string };
  onJamaatTimesChange: React.Dispatch<React.SetStateAction<{ [key: string]: string }>>;
  onOpenMosqueSettings: () => void;
  onSaveMosqueSettings: (name: string, times: { [key: string]: string }) => void;
  hijriAdjustment: number;
  onHijriAdjustmentChange: (adj: number) => void;
  onOpenInstallHelp: () => void;
  onOpenLocationPicker: () => void;
  lang: AppLanguage;
  currentUser: UserAccount | null;
  onOpenAuth: (mode?: AuthMode) => void;
  onOpenFirebaseSync: () => void;
  activeTab: 'daily' | 'arabic' | 'poster' | 'all';
  onSelectActiveTab: (tab: 'daily' | 'arabic' | 'poster' | 'all') => void;
  activeLocation: LocationMeta;
  basePrayerTimes: PrayerTimetableItem;
  prayers: PrayerDisplayInfo[];
  nextPrayer: PrayerDisplayInfo;
  currentPrayer: PrayerDisplayInfo | null;
  minutesToNext: number;
  timetable: TimetableData;
  playAzanOnJamaat: boolean;
  onTogglePlayAzan: (enabled: boolean) => void;
  isAzanActive: boolean;
  onSetAzanActive: (active: boolean) => void;
  onClearJamaatAlert: () => void;
}

export const PrayersTabView: React.FC<PrayersTabViewProps> = ({
  barakLocations,
  selectedLocationId,
  onSelectLocation,
  customOffset,
  onCustomOffsetChange,
  use24Hour,
  onToggle24Hour,
  asrMethod,
  onToggleAsrMethod,
  onOpenDataModal,
  selectedDate,
  onSelectDate,
  onPrevDay,
  onNextDay,
  hasUserOverride,
  userCity,
  isDetectingLocation,
  locationStatusMsg,
  onDetectLocation,
  onClearDetectedLocation,
  mosqueName,
  onMosqueNameChange,
  jamaatTimes,
  onJamaatTimesChange,
  onOpenMosqueSettings,
  onSaveMosqueSettings,
  hijriAdjustment,
  onHijriAdjustmentChange,
  onOpenInstallHelp,
  onOpenLocationPicker,
  lang,
  currentUser,
  onOpenAuth,
  onOpenFirebaseSync,
  activeTab,
  onSelectActiveTab,
  activeLocation,
  basePrayerTimes,
  prayers,
  nextPrayer,
  currentPrayer,
  minutesToNext,
  timetable,
  playAzanOnJamaat,
  onTogglePlayAzan,
  isAzanActive,
  onSetAzanActive,
  onClearJamaatAlert,
}) => {
  return (
    <div className="space-y-6 pb-20">
      {/* Top Header */}
      <Header
        locations={barakLocations}
        selectedLocationId={selectedLocationId}
        onSelectLocation={onSelectLocation}
        customOffset={customOffset}
        onCustomOffsetChange={onCustomOffsetChange}
        use24Hour={use24Hour}
        onToggle24Hour={onToggle24Hour}
        asrMethod={asrMethod}
        onToggleAsrMethod={onToggleAsrMethod}
        onOpenDataModal={onOpenDataModal}
        selectedDate={selectedDate}
        onSelectDate={onSelectDate}
        hasUserOverrideForDate={hasUserOverride}
        userCity={userCity}
        isDetectingLocation={isDetectingLocation}
        locationStatusMsg={locationStatusMsg}
        onDetectLocation={onDetectLocation}
        onClearDetectedLocation={onClearDetectedLocation}
        mosqueName={mosqueName}
        onOpenMosqueSettings={onOpenMosqueSettings}
        hijriAdjustment={hijriAdjustment}
        onOpenArabicCalendar={() => onSelectActiveTab('arabic')}
        onOpenInstallHelp={onOpenInstallHelp}
        onOpenLocationPicker={onOpenLocationPicker}
        lang={lang}
        currentUser={currentUser}
        onOpenAuth={onOpenAuth}
        onOpenFirebaseSync={onOpenFirebaseSync}
      />

      {/* Navigation View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#09332E] p-2.5 rounded-2xl border border-white/10 shadow-sm">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            id="view-tab-daily"
            onClick={() => onSelectActiveTab('daily')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
              activeTab === 'daily'
                ? 'bg-[#E2A336] text-[#03221F] shadow-sm'
                : 'text-[#90A8A3] hover:text-white hover:bg-white/5'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>দৈনিক ওয়াক্ত ও ওভারভিউ</span>
          </button>

          <button
            id="view-tab-arabic"
            onClick={() => onSelectActiveTab('arabic')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
              activeTab === 'arabic'
                ? 'bg-[#E2A336] text-[#03221F] shadow-sm'
                : 'text-[#90A8A3] hover:text-white hover:bg-white/5'
            }`}
          >
            <Moon className="w-3.5 h-3.5 text-amber-400" />
            <span>আরবী ক্যালেন্ডার</span>
          </button>

          <button
            id="view-tab-poster"
            onClick={() => onSelectActiveTab('poster')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
              activeTab === 'poster'
                ? 'bg-[#E2A336] text-[#03221F] shadow-sm'
                : 'text-[#90A8A3] hover:text-white hover:bg-white/5'
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-amber-400" />
            <span>দাইমী সময়সূচী পোস্টার</span>
          </button>

          <button
            id="view-tab-all"
            onClick={() => onSelectActiveTab('all')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
              activeTab === 'all'
                ? 'bg-[#E2A336] text-[#03221F] shadow-sm'
                : 'text-[#90A8A3] hover:text-white hover:bg-white/5'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>সকল ভিউ</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            id="install-guide-tab-btn"
            onClick={onOpenInstallHelp}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-emerald-300 bg-emerald-950/60 hover:bg-emerald-900/60 border border-emerald-500/30 transition-colors cursor-pointer"
            title="ফোনে নিরাপদ ডাউনলোড ও ইনস্টল সহায়িকা"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>ইনস্টল ও নিরাপত্তা</span>
          </button>
        </div>
      </div>

      {/* View Mode: Arabic / Hijri Calendar */}
      {(activeTab === 'arabic' || activeTab === 'all') && (
        <Suspense fallback={<div className="p-6 text-center text-xs text-emerald-300">Loading Calendar...</div>}>
          <ArabicCalendarView
            selectedDate={selectedDate}
            onSelectDate={onSelectDate}
            hijriAdjustment={hijriAdjustment}
            onAdjustmentChange={onHijriAdjustmentChange}
          />
        </Suspense>
      )}

      {/* View Mode: Authentic Printed Calendar Poster */}
      {(activeTab === 'poster' || activeTab === 'all') && (
        <Suspense fallback={<div className="p-6 text-center text-xs text-emerald-300">Loading Poster...</div>}>
          <CalendarPosterView
            selectedLocation={activeLocation}
            use24Hour={use24Hour}
            selectedDate={selectedDate}
            onSelectDate={onSelectDate}
          />
        </Suspense>
      )}

      {/* View Mode: Daily Interactive Dashboard */}
      {(activeTab === 'daily' || activeTab === 'all') && (
        <>
          {/* Current Active Prayer Spotlight */}
          <CurrentPrayerCard
            selectedLocation={activeLocation}
            selectedDate={selectedDate}
            onPrevDay={onPrevDay}
            onNextDay={onNextDay}
            onDateChange={onSelectDate}
            prayers={prayers}
            nextPrayer={nextPrayer}
            currentPrayer={currentPrayer}
            minutesToNext={minutesToNext}
            use24Hour={use24Hour}
            hasUserOverride={hasUserOverride}
            userCity={userCity}
            mosqueName={mosqueName}
            hijriAdjustment={hijriAdjustment}
            onOpenArabicCalendar={() => onSelectActiveTab('arabic')}
            lang={lang}
          />

          {/* 6 Prayer Cards for the Day */}
          <DailyPrayerGrid
            prayers={prayers}
            selectedLocation={activeLocation}
            use24Hour={use24Hour}
            jamaatTimes={jamaatTimes}
            mosqueName={mosqueName}
            onOpenMosqueSettings={onOpenMosqueSettings}
          />

          {/* আমার মসজিদ সেটিং করার ফর্ম */}
          <div className="mt-4 p-5 bg-[#09332E] rounded-2xl text-white border border-white/10 shadow-md">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="font-bold text-base flex items-center gap-2">
                  <span>🕌 {lang === 'en' ? 'Your Mosque Jamaat Settings' : lang === 'ur' ? 'آپ کی مسجد کے جماعت کے اوقات' : 'আপনার মসজিদের জামাত সেটিং'}</span>
                  {mosqueName && (
                    <span className="text-xs font-normal text-emerald-400 bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-800">
                      {lang === 'en' ? 'Active: ' : lang === 'ur' ? 'فعال: ' : 'সক্রিয়: '}{mosqueName}
                    </span>
                  )}
                </h3>
                <p className="text-xs text-[#90A8A3] mt-0.5">
                  {lang === 'en'
                    ? 'Set your local mosque jamaat congregation times (12-hr AM/PM format)'
                    : lang === 'ur'
                    ? 'مقامی مسجد کے لیے جماعت کے اوقات سیٹ کریں'
                    : 'ভারতীয় ১২-ঘণ্টা সময় (AM/PM) ফরম্যাটে প্রতিটি ওয়াক্তের জামাত সময় সেট করুন'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  onJamaatTimesChange({
                    Fajr: '05:15',
                    Dhuhr: '13:15',
                    Asr: '16:15',
                    Maghrib: '17:35',
                    Isha: '20:00',
                  });
                }}
                className="px-2.5 py-1.5 text-xs font-medium text-amber-300 bg-amber-950/70 hover:bg-amber-900 border border-amber-800/80 rounded-lg transition-colors flex items-center gap-1.5 self-start sm:self-auto cursor-pointer shadow-xs"
                title={lang === 'en' ? 'Auto-fill standard Indian prayer times' : 'বরাক উপত্যকার আদর্শ ভারতীয় জামাতের সময়সূচী স্বয়ংক্রিয় পূরণ'}
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>{lang === 'en' ? 'Auto-fill standard times' : lang === 'ur' ? 'معیاری اوقات خودکار بھریں' : 'আদর্শ ভারতীয় সময় পূরণ'}</span>
              </button>
            </div>

            <input
              type="text"
              placeholder={lang === 'en' ? 'Enter mosque name (e.g. Kotamoni Bazar Jame Masjid)' : lang === 'ur' ? 'مسجد کا نام درج کریں' : 'মসজিদের নাম লিখুন (যেমন: কোটামনি বাজার জামে মসজিদ)'}
              value={mosqueName}
              onChange={(e) => onMosqueNameChange(e.target.value)}
              className="p-2.5 rounded-lg bg-[#03221F] w-full mb-3 text-white border border-white/10 focus:border-[#E2A336] focus:outline-none text-sm placeholder-[#90A8A3]"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-sm">
              {[
                { key: 'Fajr', label: 'Fajr জামাত', nameBn: 'ফজর', defaultAmPm: 'AM' as const },
                { key: 'Dhuhr', label: 'Dhuhr জামাত', nameBn: 'জোহর', defaultAmPm: 'PM' as const },
                { key: 'Asr', label: 'Asr জামাত', nameBn: 'আসর', defaultAmPm: 'PM' as const },
                { key: 'Maghrib', label: 'Maghrib জামাত', nameBn: 'মাগরিব', defaultAmPm: 'PM' as const },
                { key: 'Isha', label: 'Isha জামাত', nameBn: 'এশা', defaultAmPm: 'PM' as const },
              ].map((item) => (
                <IndianTimePicker
                  key={item.key}
                  label={item.label}
                  nameBn={item.nameBn}
                  value={jamaatTimes[item.key] || ''}
                  defaultAmPm={item.defaultAmPm}
                  onChange={(newVal) => onJamaatTimesChange((prev) => ({ ...prev, [item.key]: newVal }))}
                />
              ))}
            </div>

            {/* আজান চালু/বন্ধ করার অপশন ও টেস্ট বাটন */}
            <div className="mt-3.5 p-3.5 rounded-xl bg-[#03221F] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={playAzanOnJamaat}
                  onChange={(e) => onTogglePlayAzan(e.target.checked)}
                  className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 bg-stone-800 border-stone-600 cursor-pointer"
                />
                <div>
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Volume2 className="w-3.5 h-3.5 text-[#E2A336]" />
                    <span>জামাতের সময়ে সুমধুর আযান দিন</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded font-semibold ${
                        playAzanOnJamaat
                          ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                          : 'bg-stone-800 text-stone-400'
                      }`}
                    >
                      {playAzanOnJamaat ? 'আযান চালু' : 'আযান বন্ধ'}
                    </span>
                  </span>
                  <span className="text-[11px] text-[#90A8A3] block mt-0.5">
                    ওয়াক্তের জামাত সময় উপস্থিত হলে পবিত্র মদিনা শরীফের আযান বাজবে (যদি চান চালু রাখুন)
                  </span>
                </div>
              </label>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (isAzanActive) {
                      stopAzan();
                      onSetAzanActive(false);
                      onClearJamaatAlert();
                    } else {
                      playAzan(1.0);
                      onSetAzanActive(true);
                    }
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-all flex items-center gap-1.5 cursor-pointer shadow-xs ${
                    isAzanActive
                      ? 'bg-rose-600 text-white border-rose-500 animate-pulse'
                      : 'bg-[#09332E] hover:bg-[#0C3E37] text-emerald-300 border-white/10'
                  }`}
                >
                  {isAzanActive ? (
                    <>
                      <Square className="w-3.5 h-3.5 fill-current" />
                      <span>⏹ আযান বন্ধ করুন</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>▶ টেস্ট আযান শুনুন</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <button
              onClick={() => onSaveMosqueSettings(mosqueName, jamaatTimes)}
              className="mt-4 bg-[#E2A336] px-4 py-2.5 rounded-xl text-[#03221F] font-bold hover:bg-yellow-400 transition-colors w-full cursor-pointer shadow-sm text-sm flex items-center justify-center gap-2"
            >
              <span>💾 সেভ করুন ও অ্যালার্ম চালু করুন</span>
            </button>
          </div>

          {/* Regional Location Comparison Matrix */}
          <LocationComparison
            locations={barakLocations}
            basePrayerTimes={basePrayerTimes}
            selectedLocationId={selectedLocationId}
            onSelectLocation={onSelectLocation}
            use24Hour={use24Hour}
          />

          {/* Fasting & Iftar Duas */}
          <FastingDuaCard />

          {/* Timetable Calendar Table (with CSV & Print) */}
          <Suspense fallback={<div className="p-6 text-center text-xs text-emerald-300">Loading Timetable...</div>}>
            <TimetableTable
              timetable={timetable}
              selectedLocation={activeLocation}
              use24Hour={use24Hour}
              onSelectDate={onSelectDate}
              selectedDate={selectedDate}
              asrMethod={asrMethod}
            />
          </Suspense>
        </>
      )}

      {/* Footer */}
      <footer id="app-footer" className="bg-[#09332E] border border-white/10 mt-8 py-6 text-xs text-[#90A8A3] rounded-2xl p-4">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="text-center md:text-left space-y-1">
            <p className="font-semibold text-white">
              বরাক উপত্যকা ইসলামিক নামাজ ও রোজার স্থায়ী সময়সূচি
            </p>
            <p className="text-[#90A8A3]">
              ক্যাছাড় (Cachar), হাইলাকান্দি (Hailakandi) ও করিমগঞ্জ (Karimganj) • ১৬টি নির্বাচনী এলাকা
            </p>
          </div>

          {/* Creator Attribution */}
          <div className="flex flex-col sm:flex-row items-center gap-2">
            <div className="inline-flex items-center gap-2 bg-[#03221F] border border-[#E2A336]/30 px-4 py-2 rounded-xl text-white shadow-2xs">
              <span className="text-[#90A8A3] font-medium">অ্যাপটি তৈরি করেছেন:</span>
              <span className="font-bold text-[#E2A336] tracking-wide flex items-center gap-1.5">
                <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500 inline" />
                <span>Fahad Uddin (ফাহাদ উদ্দিন)</span>
              </span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
