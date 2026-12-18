import Link from "next/link";

export default function Sidebar() {
  return (
    <aside className="w-56 border-r border-neutral-800 p-4 space-y-6">
      <div className="text-sm font-semibold tracking-wide text-white">
        SMART ERP
      </div>

      <nav className="flex flex-col gap-2 text-sm text-neutral-400">
        <Link
          href="/dashboard"
          className="px-3 py-2 rounded hover:bg-neutral-800 hover:text-neutral-200 transition-colors"
        >
          Dashboard
        </Link>
        <Link
          href="/dashboard/hr"
          className="px-3 py-2 rounded hover:bg-neutral-800 hover:text-neutral-200 transition-colors"
        >
          HR
        </Link>
        <Link
          href="/dashboard/vendors"
          className="px-3 py-2 rounded hover:bg-neutral-800 hover:text-neutral-200 transition-colors"
        >
          Vendors
        </Link>
        <Link
          href="/dashboard/pos"
          className="px-3 py-2 rounded hover:bg-neutral-800 hover:text-neutral-200 transition-colors"
        >
          POS
        </Link>
        <Link
          href="/dashboard/approvals"
          className="px-3 py-2 rounded hover:bg-neutral-800 hover:text-neutral-200 transition-colors"
        >
          Approvals
        </Link>
        <Link
          href="/dashboard/finance"
          className="px-3 py-2 rounded hover:bg-neutral-800 hover:text-neutral-200 transition-colors"
        >
          Finance
        </Link>
      </nav>
    </aside>
  );
}
