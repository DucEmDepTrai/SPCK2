import { parseCornellEntries } from "../cornellNotes";
import MathText from "./MathText";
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

function SummaryLines({ lines }) {
  const content = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index];
    const value = line.trim();
    if (!value) {
      index += 1;
      continue;
    }

    const opensDisplayMath = value === "$$" || value === "\\[" || value.startsWith("$$") || value.startsWith("\\[");
    const closesDisplayMath = value.endsWith("$$") || value.endsWith("\\]");
    if (opensDisplayMath && (!closesDisplayMath || value === "$$" || value === "\\[")) {
      const mathLines = [line];
      index += 1;
      while (index < lines.length) {
        mathLines.push(lines[index]);
        const mathLine = lines[index].trim();
        index += 1;
        if (mathLine.endsWith("$$") || mathLine.endsWith("\\]")) break;
      }
      content.push(<MathText key={index}>{mathLines.join("\n")}</MathText>);
      continue;
    }

    const isTableRow = (candidate) => /^\s*\|.*\|\s*$/.test(candidate);
    if (
      isTableRow(line) &&
      index + 1 < lines.length &&
      /^\s*\|?\s*:?-{3,}/.test(lines[index + 1])
    ) {
      const tableLines = [];
      while (index < lines.length && isTableRow(lines[index])) {
        tableLines.push(lines[index]);
        index += 1;
      }
      content.push(<MathText key={index}>{tableLines.join("\n")}</MathText>);
      continue;
    }

    const subheading = value.match(/^#{3,6}\s+(.+)$/);
    if (subheading) {
      content.push(<h4 key={index}><MathText inline>{subheading[1]}</MathText></h4>);
      index += 1;
      continue;
    }

    const bullet = value.match(/^[-*•]\s+(.+)$/);
    if (bullet) {
      content.push(
        <div className="summary-point" key={index}>
          <span aria-hidden="true">✓</span>
          <MathText inline>{bullet[1]}</MathText>
        </div>,
      );
      index += 1;
      continue;
    }

    const numbered = value.match(/^(\d+)[.)]\s+(.+)$/);
    if (numbered) {
      content.push(
        <div className="summary-point" key={index}>
          <span className="summary-number">{numbered[1]}</span>
          <MathText inline>{numbered[2]}</MathText>
        </div>,
      );
      index += 1;
      continue;
    }

    if (value.startsWith(">")) {
      content.push(<p className="summary-callout" key={index}><MathText inline>{value.slice(1).trim()}</MathText></p>);
      index += 1;
      continue;
    }
    content.push(<MathText key={index}>{value}</MathText>);
    index += 1;
  }
  return content;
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
          <h2><MathText inline>{summary.title}</MathText></h2>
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
                <MathText inline>{section.title.replace(/^\*\*|\*\*$/g, "")}</MathText>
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
                        <div className="cornell-cue"><MathText inline>{entry.cue}</MathText></div>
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
