import React from 'react';
import { ShieldCheck, Lock, X, CheckCircle2 } from 'lucide-react';

export default function PrivacyPolicyModal({ isOpen, onClose }) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-3 animate-in fade-in duration-200">
      <div className="bg-white dark:bg-[#181B20] border border-slate-200 dark:border-[#2D333B] w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden max-h-[88vh] flex flex-col text-slate-900 dark:text-white">
        <div className="p-4 sm:p-5 bg-gradient-to-r from-teal-600 to-emerald-600 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-white/20 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="font-black text-base leading-tight">RepKraft Privacy Policy</h2>
              <span className="text-[11px] font-semibold text-teal-100">
                DPDP &amp; Google Play Data Safety Compliant
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-white transition-all cursor-pointer"
            aria-label="Close Privacy Policy"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-800 dark:text-emerald-300 flex items-start gap-2.5">
            <Lock className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <strong className="block text-xs">Protected by HTTPS &amp; Firebase Security Rules</strong>
              <span>
                All cloud-synced fitness data is encrypted in transit via TLS/HTTPS and at rest on Google Cloud Firebase, isolated strictly to your authenticated user ID.
              </span>
            </div>
          </div>

          <section className="space-y-1.5">
            <h3 className="font-black text-slate-900 dark:text-white uppercase tracking-wider text-[11px]">
              1. Data We Collect
            </h3>
            <ul className="space-y-1 list-disc pl-4">
              <li>Account identifiers: Name, email address, and authentication provider (Google, Email, or Anonymous Guest).</li>
              <li>Fitness &amp; workout logs: Routines, exercise sets/reps/weights, personal records, cardio sessions, body weight history, nutrition logs, and custom saved tutorial links.</li>
              <li>Optional profile fields: Phone / WhatsApp number (only if you choose to enter it).</li>
              <li>App diagnostics: Device type, browser, and PWA install status to keep sync reliable.</li>
            </ul>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-black text-slate-900 dark:text-white uppercase tracking-wider text-[11px]">
              2. What We NEVER Access
            </h3>
            <p className="flex items-start gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
              <span>
                We <strong>NEVER</strong> access your WhatsApp chats, contacts, SMS, call logs, or external device files, and we never sell or rent your personal data to third parties.
              </span>
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-black text-slate-900 dark:text-white uppercase tracking-wider text-[11px]">
              3. Retention &amp; Your Rights
            </h3>
            <p>
              Your data is retained only while your account is active. You can export a full JSON backup anytime or permanently delete your account and all cloud/local data in one tap from <strong>Profile → Privacy &amp; Security</strong>.
            </p>
          </section>
        </div>

        <div className="p-4 border-t border-slate-100 dark:border-[#2D333B] bg-slate-50 dark:bg-[#20242C] flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-extrabold text-xs cursor-pointer"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
}
