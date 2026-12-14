import React, { useState } from 'react';
import {
  X,
  Phone,
  MessageCircle,
  MapPin,
  Briefcase,
  GraduationCap,
  HeartHandshake,
  ShieldCheck,
  CheckCircle2,
  Share2,
  User,
  Users,
  Edit3,
  Trash2,
  Check,
} from 'lucide-react';
import { MatrimonyBiodata, AppLanguage } from '../types';
import { getMatrimonyDisplay } from '../utils/portalTranslations';

interface MatrimonyBiodataDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  biodata: MatrimonyBiodata | null;
  lang?: AppLanguage;
  onEdit?: (biodata: MatrimonyBiodata) => void;
  onDelete?: (biodata: MatrimonyBiodata) => void;
}

export const MatrimonyBiodataDetailModal: React.FC<MatrimonyBiodataDetailModalProps> = ({
  isOpen,
  onClose,
  biodata,
  lang = 'bn',
  onEdit,
  onDelete,
}) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen || !biodata) return null;

  const d = getMatrimonyDisplay(biodata, lang);
  const cleanNumber = (biodata.whatsappNumber || biodata.guardianPhone).replace(/[^0-9]/g, '');

  const waMessage = encodeURIComponent(
    lang === 'en'
      ? `Assalamu Alaikum. Contacting regarding the matrimonial profile "${d.codeName}" (${biodata.type === 'groom' ? 'Groom' : 'Bride'}) on the Barak Islamic App. We would like to discuss further for Islamic marriage proposal.`
      : `আসসালামু আলাইকুম ওয়ারাহমাতুল্লাহ।
বরাক ইসলামিক অ্যাপ্লিকেশনের "দ্বীনি পাত্র-পাত্রী পোর্টাল"-এ আপনাদের "${biodata.type === 'groom' ? 'পাত্রের' : 'পাত্রীর'} (${biodata.codeName})" বায়োডাটা দেখে যোগাযোগ করছি।
আমরা বিস্তারিত আলোচনা ও দ্বীনি প্রস্তাবের জন্য কথা বলতে আগ্রহী।`
  );

  const handleShare = () => {
    const shareTitle = `${lang === 'en' ? (biodata.type === 'groom' ? 'Groom' : 'Bride') : biodata.type === 'groom' ? 'পাত্র' : 'পাত্রী'}: ${d.codeName}`;
    const shareText = `${d.codeName} - ${lang === 'en' ? 'Age' : 'বয়স'}: ${biodata.age}, ${lang === 'en' ? 'Profession' : 'পেশা'}: ${d.profession}, ${lang === 'en' ? 'District' : 'জেলা'}: ${d.district}.`;
    if (navigator.share) {
      navigator.share({
        title: shareTitle,
        text: shareText,
        url: window.location.href,
      }).catch(() => {});
    } else if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(
          `${d.codeName} | ${lang === 'en' ? 'Age' : 'বয়স'}: ${biodata.age} | ${lang === 'en' ? 'Profession' : 'পেশা'}: ${d.profession} | ${lang === 'en' ? 'District' : 'জেলা'}: ${d.district} | ${lang === 'en' ? 'Guardian Phone' : 'অভিভাবকের ফোন'}: ${biodata.guardianPhone}`
        )
        .then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 2500);
        })
        .catch(() => {});
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-xs animate-in fade-in">
      <div className="bg-[#03221F] border border-emerald-700/80 w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-4 bg-[#09332E] border-b border-emerald-800/80 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#E2A336]/20 border border-[#E2A336]/40 flex items-center justify-center text-[#E2A336]">
              {biodata.type === 'groom' ? <User className="w-5 h-5" /> : <Users className="w-5 h-5" />}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-white leading-tight">
                  {d.codeName}
                </h3>
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                  biodata.type === 'groom' ? 'bg-blue-900/60 text-blue-300 border border-blue-700/50' : 'bg-rose-900/60 text-rose-300 border border-rose-700/50'
                }`}>
                  {biodata.type === 'groom'
                    ? lang === 'en'
                      ? '🤵 Groom'
                      : '🤵 পাত্র (বর)'
                    : lang === 'en'
                    ? '👰 Bride'
                    : '👰 পাত্রী (কনে)'}
                </span>
              </div>
              <p className="text-[11px] text-emerald-300/80 mt-0.5">
                {d.fullName} • {d.district}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onEdit && (
              <button
                onClick={() => onEdit(biodata)}
                className="px-2.5 py-1.5 rounded-lg text-[#03221F] bg-[#E2A336] hover:bg-[#c98e2a] font-bold transition-all flex items-center gap-1 text-xs cursor-pointer shadow-xs"
                title={lang === 'en' ? 'Edit Biodata' : 'বায়োডাটা এডিট করুন'}
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>{lang === 'en' ? 'Edit' : 'এডিট'}</span>
              </button>
            )}

            {onDelete && (
              <button
                onClick={() => onDelete(biodata)}
                className="px-2.5 py-1.5 rounded-lg text-rose-300 bg-rose-950/80 hover:bg-rose-900 border border-rose-700/50 font-semibold transition-all flex items-center gap-1 text-xs cursor-pointer shadow-xs"
                title={lang === 'en' ? 'Delete Biodata' : 'বায়োডাটা মুছুন'}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{lang === 'en' ? 'Delete' : 'মুছুন'}</span>
              </button>
            )}

            <button
              onClick={handleShare}
              className="p-2 rounded-lg text-emerald-300 hover:text-white hover:bg-emerald-800/60 transition-colors cursor-pointer flex items-center gap-1"
              title={lang === 'en' ? 'Share' : 'শেয়ার করুন'}
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Share2 className="w-4 h-4" />}
              {copied && <span className="text-[10px] text-emerald-400 font-bold">{lang === 'en' ? 'Copied' : 'কপি'}</span>}
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-lg text-emerald-300 hover:text-white hover:bg-emerald-800/60 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 text-xs">
          {/* Key Quick Stats */}
          <div className="grid grid-cols-3 gap-2 bg-[#072a25] p-3 rounded-xl border border-emerald-800/60 text-center">
            <div>
              <span className="text-[10px] text-emerald-400/80 block">{lang === 'en' ? 'Age' : 'বয়স'}</span>
              <span className="text-sm font-bold text-white">{biodata.age} {lang === 'en' ? 'Years' : 'বছর'}</span>
            </div>
            <div>
              <span className="text-[10px] text-emerald-400/80 block">{lang === 'en' ? 'Height' : 'উচ্চতা'}</span>
              <span className="text-sm font-bold text-white">{biodata.height}</span>
            </div>
            <div>
              <span className="text-[10px] text-emerald-400/80 block">{lang === 'en' ? 'Complexion' : 'গায়ের রঙ'}</span>
              <span className="text-sm font-bold text-[#E2A336]">{d.complexion}</span>
            </div>
          </div>

          {/* Education & Profession */}
          <div className="space-y-2.5 bg-[#072a25] p-3.5 rounded-xl border border-emerald-800/60">
            <div className="flex items-start gap-2.5">
              <GraduationCap className="w-4 h-4 text-[#E2A336] shrink-0 mt-0.5" />
              <div>
                <span className="text-[11px] text-emerald-400 font-medium">
                  {lang === 'en' ? 'Educational Qualification:' : 'শিক্ষাগত যোগ্যতা:'}
                </span>
                <p className="text-xs font-semibold text-white mt-0.5">{d.education}</p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 pt-2 border-t border-emerald-800/40">
              <Briefcase className="w-4 h-4 text-[#E2A336] shrink-0 mt-0.5" />
              <div>
                <span className="text-[11px] text-emerald-400 font-medium">
                  {lang === 'en' ? 'Profession & Income:' : 'পেশা ও আয়:'}
                </span>
                <p className="text-xs font-semibold text-white mt-0.5">
                  {d.profession} {d.monthlyIncome ? `(${d.monthlyIncome})` : ''}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 pt-2 border-t border-emerald-800/40">
              <MapPin className="w-4 h-4 text-[#E2A336] shrink-0 mt-0.5" />
              <div>
                <span className="text-[11px] text-emerald-400 font-medium">
                  {lang === 'en' ? 'Address & District:' : 'ঠিকানা ও এলাকা:'}
                </span>
                <p className="text-xs font-semibold text-white mt-0.5">
                  {d.area}, {d.district}
                </p>
              </div>
            </div>
          </div>

          {/* Religious Practices */}
          <div className="space-y-1.5">
            <h4 className="text-xs font-bold text-emerald-200 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#E2A336]" />
              <span>{lang === 'en' ? 'Religious Practices & Islamic Values:' : 'দ্বীনি বৈশিষ্ট্য ও ধর্মীয় অনুশাসন:'}</span>
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {d.religiousPractices.map((prac, i) => (
                <span
                  key={i}
                  className="px-2.5 py-1 rounded-lg bg-[#072a25] border border-emerald-700/50 text-emerald-200 text-xs flex items-center gap-1"
                >
                  <CheckCircle2 className="w-3 h-3 text-[#E2A336]" />
                  <span>{prac}</span>
                </span>
              ))}
            </div>
          </div>

          {/* Family & Background */}
          <div className="space-y-1.5 bg-[#072a25] p-3 rounded-xl border border-emerald-800/60">
            <h4 className="text-xs font-bold text-emerald-200">
              {lang === 'en' ? 'Family Background:' : 'পারিবারিক পরিচিতি:'}
            </h4>
            <p className="text-xs text-emerald-100">
              <span className="text-emerald-400 font-medium">
                {lang === 'en' ? "Father's Profession:" : 'পিতার পেশা:'}
              </span>{' '}
              {d.fatherOccupation}
            </p>
            <p className="text-xs text-emerald-100">
              <span className="text-emerald-400 font-medium">
                {lang === 'en' ? 'Family Type:' : 'পরিবারের ধরন:'}
              </span>{' '}
              {d.familyType}
            </p>
            {d.bioNotes && (
              <p className="text-xs text-emerald-300/90 italic pt-1 border-t border-emerald-800/40">
                "{d.bioNotes}"
              </p>
            )}
          </div>

          {/* Expectations */}
          <div className="space-y-1.5 bg-[#072a25] p-3 rounded-xl border border-emerald-800/60">
            <h4 className="text-xs font-bold text-[#E2A336] flex items-center gap-1.5">
              <HeartHandshake className="w-4 h-4" />
              <span>{lang === 'en' ? 'Partner Expectations:' : 'প্রত্যাশিত জীবনসঙ্গী:'}</span>
            </h4>
            <p className="text-xs text-emerald-100 leading-relaxed">
              {d.partnerExpectations}
            </p>
          </div>

          {/* Guardian & Contact Information */}
          <div className="p-4 bg-[#09332E] border border-emerald-700/80 rounded-2xl space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] text-emerald-400 font-medium">
                  {lang === 'en' ? 'Contact Guardian:' : 'যোগাযোগের অভিভাবক:'}
                </span>
                <p className="text-xs font-bold text-white">
                  {d.guardianRelation}
                </p>
              </div>
              <span className="text-[11px] font-mono text-[#E2A336] font-bold">
                {biodata.guardianPhone}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-emerald-800/60">
              <a
                href={`https://wa.me/${cleanNumber}?text=${waMessage}`}
                target="_blank"
                rel="noreferrer"
                className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center justify-center gap-1.5 transition-all shadow-md text-xs"
              >
                <MessageCircle className="w-4 h-4 fill-white" />
                <span>{lang === 'en' ? 'WhatsApp Message' : 'WhatsApp বার্তা'}</span>
              </a>

              <a
                href={`tel:${biodata.guardianPhone}`}
                className="py-2.5 px-3 rounded-xl bg-[#03221F] hover:bg-emerald-950 text-white border border-emerald-600 font-bold flex items-center justify-center gap-1.5 transition-colors text-xs shadow-md"
              >
                <Phone className="w-4 h-4 text-[#E2A336]" />
                <span>{lang === 'en' ? 'Call Directly' : 'সরাসরি কল করুন'}</span>
              </a>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-[#09332E] border-t border-emerald-800/80 flex items-center justify-between flex-wrap gap-2.5">
          <div className="flex items-center gap-2">
            {onEdit && (
              <button
                onClick={() => onEdit(biodata)}
                className="px-3 py-1.5 rounded-xl bg-[#E2A336] hover:bg-[#c98e2a] text-[#03221F] font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>{lang === 'en' ? 'Edit Profile' : lang === 'ur' ? 'ترمیم کریں' : 'এডিট করুন'}</span>
              </button>
            )}
            {onDelete && (
              <button
                onClick={() => onDelete(biodata)}
                className="px-3 py-1.5 rounded-xl bg-rose-950/80 hover:bg-rose-900 border border-rose-700/50 text-rose-300 font-semibold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{lang === 'en' ? 'Delete Profile' : lang === 'ur' ? 'حذف کریں' : 'মুছে ফেলুন'}</span>
              </button>
            )}
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-emerald-800 hover:bg-emerald-700 text-white font-semibold text-xs transition-colors cursor-pointer ml-auto"
          >
            {lang === 'en' ? 'Close' : 'বন্ধ করুন'}
          </button>
        </div>
      </div>
    </div>
  );
};
