"use client";
import { useEffect, useState } from "react";
import { FaEnvelope, FaServer, FaPaperPlane, FaCheckCircle, FaExclamationTriangle, FaTimesCircle, FaArrowLeft, FaInfoCircle, FaCopy } from "react-icons/fa";
import Link from "next/link";
import { toast } from "sonner";

interface ConfigData {
  hasResend: boolean;
  resendFrom: string;
  hasSMTP: boolean;
  smtpHost: string;
  smtpPort: string;
  smtpUser: string;
  smtpFrom: string;
  appUrl: string;
}

export default function EmailSettingsPage() {
  const [config, setConfig] = useState<ConfigData | null>(null);
  const [loading, setLoading] = useState(true);
  
  // Test email form state
  const [recipient, setRecipient] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [sendingTest, setSendingTest] = useState(false);

  useEffect(() => {
    loadConfig();
  }, []);

  const loadConfig = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/email-settings");
      if (!res.ok) throw new Error("Failed to load email settings");
      const data = await res.json();
      setConfig(data);
    } catch (err: any) {
      toast.error(err.message || "Failed to load email settings");
    } finally {
      setLoading(false);
    }
  };

  const handleSendTestEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipient || !recipient.includes("@")) {
      toast.error("Please enter a valid recipient email address.");
      return;
    }

    setSendingTest(true);
    const toastId = toast.loading("Sending test email...");

    try {
      const res = await fetch("/api/admin/email-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: recipient, subject, message }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send test email");

      toast.success(data.message || "Test email sent successfully!", { id: toastId });
      setRecipient("");
      setSubject("");
      setMessage("");
    } catch (err: any) {
      toast.error(err.message || "Failed to send test email", { id: toastId });
    } finally {
      setSendingTest(false);
    }
  };

  const handleCopyText = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Copied to clipboard!");
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-600"></div>
      </div>
    );
  }

  const isConfigured = config?.hasResend || config?.hasSMTP;

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <Link
              href="/alerts"
              className="p-2 bg-white rounded-lg border border-slate-200 text-slate-600 hover:text-amber-600 hover:border-amber-200 transition-all shadow-sm"
            >
              <FaArrowLeft />
            </Link>
            <div>
              <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                <FaEnvelope className="text-amber-600" /> Email Manager
              </h1>
              <p className="text-sm text-slate-500">Configure SMTP credentials and test system notifications.</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isConfigured ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-sm animate-pulse">
                <FaCheckCircle /> Active Connection
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 shadow-sm">
                <FaTimesCircle /> Disconnected
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left / Main Section (Config details & Test Form) */}
          <div className="lg:col-span-2 space-y-8">
            {/* Status Cards */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm transition-all hover:shadow-md">
              <h2 className="text-lg font-semibold text-slate-800 mb-4 flex items-center gap-2">
                <FaServer className="text-slate-500" /> Active Service Status
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Resend Status Card */}
                <div className={`p-4 rounded-lg border transition-all ${config?.hasResend ? 'bg-amber-50/30 border-amber-200' : 'bg-slate-50/50 border-slate-200'}`}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-semibold text-sm text-slate-700">Resend API</span>
                    {config?.hasResend ? (
                      <span className="text-xs px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-medium">Enabled</span>
                    ) : (
                      <span className="text-xs px-2 py-0.5 rounded bg-slate-200 text-slate-600 font-medium">Inactive</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mb-2">Modern transactional email API.</p>
                  {config?.hasResend && (
                    <div className="text-xs font-mono text-slate-600 break-all bg-white p-2 rounded border border-slate-100">
                      From: {config.resendFrom}
                    </div>
                  )}
                </div>

                {/* SMTP Status Card */}
                <div className={`p-4 rounded-lg border transition-all ${config?.hasSMTP ? 'bg-emerald-50/30 border-emerald-200' : 'bg-slate-50/50 border-slate-200'}`}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-semibold text-sm text-slate-700">Nodemailer / SMTP</span>
                    {config?.hasSMTP ? (
                      <span className="text-xs px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-medium">Enabled</span>
                    ) : (
                      <span className="text-xs px-2 py-0.5 rounded bg-slate-200 text-slate-600 font-medium">Inactive</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mb-2">Standard email transfer protocol.</p>
                  {config?.hasSMTP && (
                    <div className="space-y-1 text-xs font-mono text-slate-600 bg-white p-2 rounded border border-slate-100">
                      <div>Host: {config.smtpHost}</div>
                      <div>Port: {config.smtpPort}</div>
                      <div>User: {config.smtpUser}</div>
                      <div>From: {config.smtpFrom}</div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Test Email Card */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm transition-all hover:shadow-md">
              <h2 className="text-lg font-semibold text-slate-800 mb-2 flex items-center gap-2">
                <FaPaperPlane className="text-slate-500" /> Send Connection Test
              </h2>
              <p className="text-xs text-slate-500 mb-4">Validate that emails can be sent to your customer or internal boxes.</p>

              <form onSubmit={handleSendTestEmail} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Recipient Address</label>
                  <input
                    type="email"
                    required
                    disabled={sendingTest}
                    value={recipient}
                    onChange={(e) => setRecipient(e.target.value)}
                    placeholder="e.g. name@domain.com"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-amber-500 focus:border-amber-500 disabled:bg-slate-50 disabled:text-slate-400"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Subject (Optional)</label>
                    <input
                      type="text"
                      disabled={sendingTest}
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="Connection Verification"
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-amber-500 focus:border-amber-500 disabled:bg-slate-50 disabled:text-slate-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">Custom Message (Optional)</label>
                    <input
                      type="text"
                      disabled={sendingTest}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Verify SMTP Connection..."
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-amber-500 focus:border-amber-500 disabled:bg-slate-50 disabled:text-slate-400"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={sendingTest}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2 border border-transparent text-sm font-semibold rounded-lg text-white bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 shadow-md focus:outline-none disabled:from-slate-400 disabled:to-slate-400 disabled:shadow-none transition-all cursor-pointer"
                >
                  {sendingTest ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                      Sending Verification...
                    </>
                  ) : (
                    <>
                      <FaPaperPlane /> Send Verification Email
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>

          {/* Right Section (Environment Configuration Guidelines) */}
          <div className="space-y-6">
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
              <h3 className="text-sm font-semibold text-slate-800 mb-3 flex items-center gap-1.5">
                <FaInfoCircle className="text-amber-600" /> Server Environment Guide
              </h3>
              <p className="text-xs text-slate-500 mb-4 leading-relaxed">
                SMTP credentials must be added to your server environment files (like <code className="bg-slate-100 px-1 py-0.5 rounded text-amber-700 font-mono text-[10px]">.env.local</code> or Vercel Settings).
              </p>

              <div className="space-y-3">
                <div className="bg-slate-900 text-slate-200 rounded-lg p-3 font-mono text-[10px] relative group">
                  <button
                    onClick={() => handleCopyText(`SMTP_HOST=smtp.gmail.com\nSMTP_PORT=587\nSMTP_SECURE=false\nSMTP_USER=user@domain.com\nSMTP_PASS=key\nSMTP_FROM=user@domain.com`)}
                    className="absolute top-2 right-2 text-slate-400 hover:text-white transition-colors"
                    title="Copy Snippet"
                  >
                    <FaCopy />
                  </button>
                  <div className="text-slate-500 mb-1"># SMTP (Gmail App Passwords)</div>
                  <div>SMTP_HOST=smtp.gmail.com</div>
                  <div>SMTP_PORT=587</div>
                  <div>SMTP_SECURE=false</div>
                  <div>SMTP_USER=user@domain.com</div>
                  <div>SMTP_PASS=xxxx-xxxx-xxxx-xxxx</div>
                  <div>SMTP_FROM=user@domain.com</div>
                </div>

                <div className="bg-slate-900 text-slate-200 rounded-lg p-3 font-mono text-[10px] relative group">
                  <button
                    onClick={() => handleCopyText(`RESEND_API_KEY=re_xxx\nRESEND_FROM_EMAIL=noreply@domain.com`)}
                    className="absolute top-2 right-2 text-slate-400 hover:text-white transition-colors"
                    title="Copy Snippet"
                  >
                    <FaCopy />
                  </button>
                  <div className="text-slate-500 mb-1"># Resend API Key</div>
                  <div>RESEND_API_KEY=re_xxxxx</div>
                  <div>RESEND_FROM_EMAIL=noreply@domain.com</div>
                </div>

                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-800 leading-relaxed flex gap-2">
                  <FaExclamationTriangle className="text-amber-600 mt-0.5 flex-shrink-0" />
                  <div>
                    <strong>Local vs Production:</strong> Remember that changes in <code className="bg-amber-100/50 px-1 py-0.5 rounded text-amber-900 font-mono text-[10px]">.env.local</code> only take effect in your local environment. For live staging or production, configure them inside your hosting provider dashboard (e.g. Vercel Console).
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
