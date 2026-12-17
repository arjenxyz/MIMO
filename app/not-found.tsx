import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="headword text-[34px]">Page not found</h1>
      <Link href="/" className="btn btn-primary self-start">Back to Today</Link>
    </div>
  );
}
