import { parseCornellEntries } from "../cornellNotes";
import "./SummaryContent.css";

function parseSummary(content) {
  const title = [];
  const intro = [];
  const sections = [];
  let currentSection = null;

  String(content || "").split(/\r?\n/).forEach((line) => {
    const heading = line.match(/^(#{1,3})\s+(.+?)\s*$/);
    if (heading?.[1].length === 1) {
      title.push(heading[2]);
      return;
    }
    if (heading?.[1].length === 2) {
      currentSection = { title: heading[2], lines: [] };
      sections.push(currentSection);
      return;
    }
    if (currentSection) currentSection.lines.push(line);
    else if (!heading) intro.push(line);
    else currentSection?.lines.push(heading[2]);
  });

  const summaryIndex = sections.findIndex((section) => /^tóm tắt(?: cuối)?$/i.test(section.title.trim()));
  const summarySection = summaryIndex >= 0 ? sections.splice(summaryIndex, 1)[0] : null;
  if (!sections.length && !summarySection && intro.some((line) => line.trim())) {
    sections.push({ title: "Tóm tắt nội dung", lines: intro.splice(0) });
  }
  return {
    title: title.join(" "),
    intro: intro.filter((line) => line.trim()),
    sections,
    summarySection,
  };
}

function renderInline(text) {
  return text.split(/(\*\*.+?\*\*)/g).map((part, index) =>
    part.startsWith("**") && part.endsWith("**")
      ? <strong key={index}>{part.slice(2, -2)}</strong>
      : part.replace(/`([^`]+)`/g, "$1"),
  );
}

function SummaryLines({ lines }) {
  return lines.map((line, index) => {
    const value = line.trim();
    if (!value) return null;

    const subheading = value.match(/^#{3,6}\s+(.+)$/);
    if (subheading) return <h4 key={index}>{renderInline(subheading[1])}</h4>;

    const bullet = value.match(/^[-*•]\s+(.+)$/);
    if (bullet) {
      return (
        <p className="summary-point" key={index}>
          <span aria-hidden="true">✓</span>
          <span>{renderInline(bullet[1])}</span>
        </p>
      );
    }

    const numbered = value.match(/^(\d+)[.)]\s+(.+)$/);
    if (numbered) {
      return (
        <p className="summary-point" key={index}>
          <span className="summary-number">{numbered[1]}</span>
          <span>{renderInline(numbered[2])}</span>
        </p>
      );
    }

    if (value.startsWith(">")) {
      return <p className="summary-callout" key={index}>{renderInline(value.slice(1).trim())}</p>;
    }
    return <p key={index}>{renderInline(value)}</p>;
  });
}

export default function SummaryContent({
  content,
  compact = false,
}) {
  const summary = parseSummary(content);
  const hasCornellEntries = summary.sections.some((section) => parseCornellEntries(section.lines).length);

  if (!summary.title && !summary.sections.length && !summary.intro.length && !summary.summarySection) {
    return <p className="summary-empty">Chưa có nội dung tóm tắt.</p>;
  }

  return (
    <article className={`summary-note${compact ? " summary-note-compact" : ""}`}>
      {summary.title && (
        <header className="summary-heading">
          <span>{hasCornellEntries ? "GHI CHÚ CORNELL" : "GHI CHÚ HỌC TẬP"}</span>
          <h2>{summary.title}</h2>
        </header>
      )}
      {summary.intro.length > 0 && (
        <div className="summary-overview">
          <SummaryLines lines={summary.intro} />
        </div>
      )}
      <div className="summary-sections">
        {summary.sections.map((section, index) => {
          const cornellEntries = parseCornellEntries(section.lines);
          return (
            <section className="summary-section" key={`${section.title}-${index}`}>
              <h3>
                <span>{index + 1}</span>
                {section.title.replace(/^\*\*|\*\*$/g, "")}
              </h3>
              <div className="summary-section-body">
                {cornellEntries.length ? (
                  <div className="cornell-notes">
                    <div className="cornell-labels" aria-hidden="true">
                      <span>GỢI Ý / CÂU HỎI</span>
                      <span>GHI CHÉP</span>
                    </div>
                    {cornellEntries.map((entry, entryIndex) => (
                      <div className="cornell-entry" key={`${entry.cue}-${entryIndex}`}>
                        <div className="cornell-cue">{renderInline(entry.cue)}</div>
                        <div className="cornell-detail"><SummaryLines lines={entry.notes} /></div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <SummaryLines lines={section.lines} />
                )}
              </div>
            </section>
          );
        })}
      </div>
      {summary.summarySection && (
        <section className="summary-section summary-final">
          <h3><span aria-hidden="true">✓</span>Tóm tắt cuối</h3>
          <div className="summary-section-body">
            <SummaryLines lines={summary.summarySection.lines} />
          </div>
        </section>
      )}
    </article>
  );
}
