import ReactMarkdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import "katex/dist/katex.min.css";
import "./MathText.css";

function normalizeMath(text) {
  return String(text || "")
    .replace(/\\\[([\s\S]+?)\\\]/g, (_, formula) => `\n$$${formula}$$\n`)
    .replace(/\\\(([\s\S]+?)\\\)/g, (_, formula) => `$${formula}$`);
}

export default function MathText({ children, className = "", inline = false }) {
  const classes = ["math-text", inline ? "math-text-inline" : "", className]
    .filter(Boolean)
    .join(" ");

  const markdown = (
    <ReactMarkdown
      remarkPlugins={[remarkMath, remarkGfm]}
      rehypePlugins={[rehypeKatex]}
      components={inline ? { p: ({ children: paragraph }) => <>{paragraph}</> } : undefined}
    >
      {normalizeMath(children)}
    </ReactMarkdown>
  );

  return inline ? <span className={classes}>{markdown}</span> : <div className={classes}>{markdown}</div>;
}
