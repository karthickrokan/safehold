/** Shared header for inner pages: tag, title with an italic accent word, short description. */
export default function PageHeader({ tag, title, accent, children, right }: {
  tag: string; title: string; accent?: string; children?: React.ReactNode; right?: React.ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-6 pt-4">
      <div className="max-w-2xl">
        <p className="tag">{tag}</p>
        <h1 className="mt-4 text-[clamp(2rem,4vw,3rem)] font-medium leading-[1.05] tracking-[-0.035em]">
          {title}{accent && <> <span className="serif-accent text-[var(--accent)]">{accent}</span></>}
        </h1>
        {children && <p className="mt-3 text-[15px] leading-relaxed text-2">{children}</p>}
      </div>
      {right}
    </div>
  );
}
