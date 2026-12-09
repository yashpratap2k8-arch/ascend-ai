import type { Resume, TemplateId } from "../types/resume";

interface A4ResumeSheetProps {
  resume: Resume;
  template: TemplateId;
}

export function A4ResumeSheet({ resume, template }: A4ResumeSheetProps) {
  const pd = resume.personal_details;
  const fullName = pd?.full_name?.trim() || resume.label || "Your Name";
  const location = [pd?.city, pd?.country].filter(Boolean).join(", ");
  const contacts = [location, pd?.email, pd?.phone].filter(Boolean);
  const links = [
    pd?.linkedin_url ? { label: "LinkedIn", url: pd.linkedin_url } : null,
    pd?.github_url ? { label: "GitHub", url: pd.github_url } : null,
    pd?.portfolio_url ? { label: "Portfolio", url: pd.portfolio_url } : null,
  ].filter(Boolean) as { label: string; url: string }[];

  const isClassic = template === "classic";
  const isModern = template === "modern";
  const isMinimal = template === "minimal";

  return (
    <div
      className={`print-sheet mx-auto bg-white text-slate-900 shadow-xl border border-slate-200 rounded-sm overflow-hidden ${
        isClassic ? "font-serif" : "font-sans"
      }`}
      style={{
        width: "100%",
        maxWidth: "794px", // A4 width at 96dpi
        minHeight: "1123px", // A4 height at 96dpi
      }}
    >
      {/* Header */}
      <div
        className={`px-9 pt-8 pb-5 ${
          isModern
            ? "bg-navy-900 text-white"
            : isClassic
              ? "text-center border-b-2 border-navy-900"
              : "border-b border-slate-200"
        }`}
      >
        <h1
          className={`text-2xl font-bold tracking-tight ${
            isModern ? "text-white" : "text-navy-950"
          }`}
        >
          {fullName}
        </h1>

        {contacts.length > 0 && (
          <p
            className={`text-xs mt-1.5 ${
              isModern ? "text-blue-100" : "text-slate-600"
            }`}
          >
            {contacts.join("  •  ")}
          </p>
        )}

        {links.length > 0 && (
          <div
            className={`flex flex-wrap gap-x-4 gap-y-1 text-xs mt-1.5 ${
              isClassic ? "justify-center" : "justify-start"
            } ${isModern ? "text-blue-200" : "text-blue-700"}`}
          >
            {links.map((l) => (
              <span key={l.label} className="break-all">
                <span className="font-semibold">{l.label}:</span> {l.url}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="px-9 py-6 space-y-5 text-[13px] leading-relaxed">
        {/* Professional Summary */}
        {resume.summary?.trim() && (
          <section>
            <h2
              className={`text-xs font-bold uppercase tracking-widest mb-1.5 ${
                isMinimal
                  ? "text-slate-500 border-b border-slate-200 pb-1"
                  : "text-blue-700 border-b border-blue-200 pb-1"
              }`}
            >
              Professional Summary
            </h2>
            <p className="text-slate-700">{resume.summary}</p>
          </section>
        )}

        {/* Education */}
        {resume.education.length > 0 && (
          <section>
            <h2
              className={`text-xs font-bold uppercase tracking-widest mb-2 ${
                isMinimal
                  ? "text-slate-500 border-b border-slate-200 pb-1"
                  : "text-blue-700 border-b border-blue-200 pb-1"
              }`}
            >
              Education
            </h2>
            <div className="space-y-2.5">
              {resume.education.map((edu) => {
                const endLabel =
                  edu.is_current && !edu.end_year ? "Present" : edu.end_year ?? "Present";
                return (
                  <div key={edu.id} className="flex items-start justify-between gap-4">
                    <div>
                      <div className="font-bold text-navy-950">{edu.institution}</div>
                      <div className="text-slate-700">
                        {edu.degree}
                        {edu.field_of_study ? ` in ${edu.field_of_study}` : ""}
                      </div>
                    </div>
                    <div className="text-xs font-semibold text-slate-600 whitespace-nowrap">
                      {edu.start_year} – {endLabel}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Projects */}
        {resume.projects.length > 0 && (
          <section>
            <h2
              className={`text-xs font-bold uppercase tracking-widest mb-2 ${
                isMinimal
                  ? "text-slate-500 border-b border-slate-200 pb-1"
                  : "text-blue-700 border-b border-blue-200 pb-1"
              }`}
            >
              Projects
            </h2>
            <div className="space-y-3">
              {resume.projects.map((proj) => (
                <div key={proj.id}>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="font-bold text-navy-950">
                      {proj.title}
                      {proj.tools && (
                        <span className="font-normal text-slate-600 text-xs">
                          {" "}
                          | {proj.tools}
                        </span>
                      )}
                    </div>
                    {proj.project_url && (
                      <span className="text-[11px] text-blue-700 break-all">{proj.project_url}</span>
                    )}
                  </div>
                  <ul className="list-disc pl-5 mt-1 space-y-0.5 text-slate-700">
                    <li>{proj.description}</li>
                    {proj.contribution && (
                      <li>
                        <span className="font-semibold text-slate-800">Contribution:</span>{" "}
                        {proj.contribution}
                      </li>
                    )}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Optional Experience */}
        {resume.experiences.length > 0 && (
          <section>
            <h2
              className={`text-xs font-bold uppercase tracking-widest mb-2 ${
                isMinimal
                  ? "text-slate-500 border-b border-slate-200 pb-1"
                  : "text-blue-700 border-b border-blue-200 pb-1"
              }`}
            >
              Experience
            </h2>
            <div className="space-y-2.5">
              {resume.experiences.map((exp) => (
                <div key={exp.id}>
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="font-bold text-navy-950">
                      {exp.role} <span className="font-normal text-slate-600">— {exp.organization}</span>
                    </div>
                    <div className="text-xs text-slate-500">
                      {[exp.start_date, exp.is_current ? "Present" : exp.end_date].filter(Boolean).join(" – ")}
                    </div>
                  </div>
                  {exp.description && <p className="text-slate-700 mt-0.5">{exp.description}</p>}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Skills (Evidence-backed) */}
        {resume.skills.length > 0 && (
          <section>
            <h2
              className={`text-xs font-bold uppercase tracking-widest mb-2 ${
                isMinimal
                  ? "text-slate-500 border-b border-slate-200 pb-1"
                  : "text-blue-700 border-b border-blue-200 pb-1"
              }`}
            >
              Technical Skills (Evidence-Backed)
            </h2>
            <ul className="space-y-1.5 text-slate-700">
              {resume.skills.map((skill) => (
                <li key={skill.id}>
                  <span className="font-bold text-navy-950">{skill.name}:</span> {skill.evidence}
                  {skill.related_item && (
                    <span className="text-slate-500 text-xs"> [{skill.related_item}]</span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
