import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Compass, LayoutDashboard, Search } from 'lucide-react';
import { Button, Card } from '../../components/ui';

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4 py-12">
      <Card className="w-full max-w-lg p-6 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-line bg-navy-900 text-accent">
          <Compass className="h-5 w-5" />
        </span>
        <p className="mt-3 label text-accent-light">404 · Route not found</p>
        <h1 className="mt-1 text-xl font-semibold tracking-tight text-ink">This page is not part of the demo.</h1>
        <p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-ink-muted">
          The address may be mistyped, or the route may belong to a planned capability. The thirteen judge routes are always reachable from the Judge Hub.
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <Link to="/">
            <Button size="sm" variant="outline" icon={<ArrowLeft className="h-3.5 w-3.5" />}>Landing</Button>
          </Link>
          <Link to="/app">
            <Button size="sm" variant="primary" icon={<LayoutDashboard className="h-3.5 w-3.5" />}>Workspace</Button>
          </Link>
          <Link to="/presentation">
            <Button size="sm" variant="ghost" icon={<Search className="h-3.5 w-3.5" />}>Guided tour</Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
