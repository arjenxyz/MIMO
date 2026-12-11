import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="headword text-[34px]">Sayfa bulunamadı</h1>
      <Link href="/" className="btn btn-primary self-start">Ana sayfaya dön</Link>
    </div>
  );
}
