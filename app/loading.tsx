export default function Loading() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4" role="status">
      <span className="loader" />
      <span className="eyebrow">Loading</span>
    </div>
  );
}
