import { useEffect, useState } from "react";
import { Save, Sparkles, UserCheck, AlertCircle, Globe, FileText } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { EmptyResumeGuard } from "../components/EmptyResumeGuard";
import { extractApiError } from "../api/client";
import { resumeApi } from "../api/resumeApi";
import { useResume } from "../context/ResumeContext";
import { useToast } from "../context/ToastContext";

interface FormErrors {
  full_name?: string;
  email?: string;
  phone?: string;
  linkedin_url?: string;
  github_url?: string;
  portfolio_url?: string;
  label?: string;
}

function isValidUrl(val: string): boolean {
  if (!val.trim()) return true;
  const candidate = /^https?:\/\//i.test(val.trim()) ? val.trim() : `https://${val.trim()}`;
  try {
    const parsed = new URL(candidate);
    return parsed.hostname.includes(".");
  } catch {
    return false;
  }
}

export function MyDetailsPage() {
  const { activeResume, refreshActiveResume } = useResume();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [label, setLabel] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [githubUrl, setGithubUrl] = useState("");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [summary, setSummary] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!activeResume) return;
    const pd = activeResume.personal_details;
    setLabel(activeResume.label || "");
    setSummary(activeResume.summary || "");
    setFullName(pd?.full_name || "");
    setEmail(pd?.email || "");
    setPhone(pd?.phone || "");
    setCity(pd?.city || "");
    setCountry(pd?.country || "");
    setLinkedinUrl(pd?.linkedin_url || "");
    setGithubUrl(pd?.github_url || "");
    setPortfolioUrl(pd?.portfolio_url || "");
    setErrors({});
  }, [activeResume]);

  const validate = (): boolean => {
    const next: FormErrors = {};
    if (!label.trim()) next.label = "Resume title is required.";
    if (fullName.trim().length < 2) next.full_name = "Full name must be at least 2 characters.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = "Please enter a valid email address.";
    }
    if (phone.trim() && !/^[+\d\s().-]{7,25}$/.test(phone.trim())) {
      next.phone = "Phone number must contain 7–25 valid digits/characters.";
    }
    if (!isValidUrl(linkedinUrl)) next.linkedin_url = "Enter a valid LinkedIn URL.";
    if (!isValidUrl(githubUrl)) next.github_url = "Enter a valid GitHub URL.";
    if (!isValidUrl(portfolioUrl)) next.portfolio_url = "Enter a valid Portfolio URL.";

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeResume) return;
    if (!validate()) {
      showToast("Please fix the highlighted validation errors.", "error");
      return;
    }

    setSaving(true);
    try {
      await resumeApi.updateResume(activeResume.id, {
        label: label.trim(),
        summary: summary.trim(),
      });
      await resumeApi.upsertPersonalDetails(activeResume.id, {
        full_name: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        city: city.trim(),
        country: country.trim(),
        linkedin_url: linkedinUrl.trim(),
        github_url: githubUrl.trim(),
        portfolio_url: portfolioUrl.trim(),
      });
      await refreshActiveResume();
      showToast("Personal details and summary saved to database.", "success");
    } catch (err) {
      showToast(extractApiError(err, "Failed to save personal details."), "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <EmptyResumeGuard>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#F8FAFC] flex items-center gap-2.5">
              <UserCheck className="w-6 h-6 text-sky-400" /> My Details
            </h1>
            <p className="text-sm text-[#94A3B8] mt-1">
              Provide verified contact details, developer links, and a truthful professional summary.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate("/ai-assistant")}
            className="inline-flex items-center gap-2 rounded-xl border border-indigo-400/35 bg-indigo-500/15 px-4 py-2 text-xs font-semibold text-sky-300 hover:bg-indigo-500/25 transition-colors"
          >
            <Sparkles className="w-4 h-4 text-violet-400" /> Draft Summary with AI
          </button>
        </div>

        <form onSubmit={handleSave} className="ascend-card rounded-2xl p-6 sm:p-8 space-y-8">
          {/* Section 1: Resume Title */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-sky-400">
              <FileText className="w-3.5 h-3.5" /> Identity &amp; Workspace Label
            </div>
            <label className="block text-sm font-medium text-slate-200">
              Resume Label / Version Title *
            </label>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g., Software Engineering Intern Resume"
              className="ascend-input w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
            {errors.label && (
              <p className="text-xs text-rose-400 mt-1 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" /> {errors.label}
              </p>
            )}
          </div>

          {/* Section 2: Contact Info */}
          <div className="space-y-4 pt-6 border-t border-slate-800/80">
            <div className="text-xs font-bold uppercase tracking-widest text-indigo-400">
              Contact Information
            </div>
            <div className="grid sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Full Name *
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Aarav Sharma"
                  className="ascend-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                />
                {errors.full_name && <p className="text-xs text-rose-400 mt-1">{errors.full_name}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Email Address *
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="aarav@university.edu"
                  className="ascend-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                />
                {errors.email && <p className="text-xs text-rose-400 mt-1">{errors.email}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Phone Number
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="ascend-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                />
                {errors.phone && <p className="text-xs text-rose-400 mt-1">{errors.phone}</p>}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    City
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Bengaluru"
                    className="ascend-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    Country
                  </label>
                  <input
                    type="text"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    placeholder="India"
                    className="ascend-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Section 3: Public Links */}
          <div className="space-y-4 pt-6 border-t border-slate-800/80">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-violet-400">
              <Globe className="w-3.5 h-3.5" /> Public Profiles &amp; Portfolio
            </div>
            <div className="grid sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  LinkedIn URL
                </label>
                <input
                  type="text"
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                  placeholder="https://linkedin.com/in/your-handle"
                  className="ascend-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                />
                {errors.linkedin_url && <p className="text-xs text-rose-400 mt-1">{errors.linkedin_url}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  GitHub URL
                </label>
                <input
                  type="text"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  placeholder="https://github.com/your-username"
                  className="ascend-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                />
                {errors.github_url && <p className="text-xs text-rose-400 mt-1">{errors.github_url}</p>}
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Portfolio Website URL
                </label>
                <input
                  type="text"
                  value={portfolioUrl}
                  onChange={(e) => setPortfolioUrl(e.target.value)}
                  placeholder="https://your-portfolio.dev"
                  className="ascend-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                />
                {errors.portfolio_url && <p className="text-xs text-rose-400 mt-1">{errors.portfolio_url}</p>}
              </div>
            </div>
          </div>

          {/* Section 4: Summary */}
          <div className="space-y-2 pt-6 border-t border-slate-800/80">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold uppercase tracking-widest text-sky-400">
                Professional Summary
              </label>
              <span className="text-xs text-slate-400">{summary.length}/2000 characters</span>
            </div>
            <textarea
              rows={4}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Write 2–4 truthful sentences about your current education, core skills, and academic project focus..."
              className="ascend-input w-full rounded-xl px-3.5 py-2.5 text-sm leading-relaxed"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-slate-800/80">
            <p className="text-xs text-slate-400">
              All fields are validated on both client and FastAPI server before saving.
            </p>
            <button
              type="submit"
              disabled={saving}
              className="ascend-gradient-btn inline-flex items-center justify-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {saving ? "Saving..." : "Save Details"}
            </button>
          </div>
        </form>
      </div>
    </EmptyResumeGuard>
  );
}
