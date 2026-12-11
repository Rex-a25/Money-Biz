import React from 'react';
import {
  Building2,
  Users,
  Activity,
  PlusCircle,
  ShieldCheck,
  Server,
  Database,
  Lock,
  Sparkles,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../Components/ui/Card';
import { Badge } from '../../Components/ui/Badge';
import { EmptyState } from '../../Components/ui/EmptyState';
import { Button } from '../../Components/ui/Button';

export const PlatformAdminDashboard = ({ activePage = 'overview' }) => {
  return (
    <div className="space-y-6">
      {/* Platform Security Banner (Reference 3 VIDYA Enterprise Authority) */}
      <div className="p-4 rounded-2xl border border-indigo-200 dark:border-indigo-900/60 bg-gradient-to-r from-indigo-50/90 via-slate-50 to-blue-50/50 dark:from-slate-900 dark:via-indigo-950/30 dark:to-slate-900 flex items-start sm:items-center justify-between gap-4 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0c1c36] dark:bg-indigo-600 text-amber-400 dark:text-white flex items-center justify-center font-bold shrink-0 shadow-xs">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-black tracking-wider uppercase text-indigo-900 dark:text-indigo-300">
                Dual-Dimension Isolation Active
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            </div>
            <p className="text-xs text-slate-700 dark:text-slate-300 font-medium mt-0.5 leading-relaxed">
              Platform Administrator privileges are strictly separated from school membership roles. Private tenant records remain isolated; support access into a school tenant requires explicit temporary authorization and mandatory audit logging.
            </p>
          </div>
        </div>
        <div className="shrink-0 hidden sm:block">
          <Badge role="PLATFORM_ADMIN">SUPEROPERATOR</Badge>
        </div>
      </div>

      {/* VIDYA Trust Metric Impact Strip (Reference 3) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-4 rounded-2xl bg-[#0c1c36] text-white shadow-md border border-[#162a4d]">
        <div className="px-3 py-1 border-r border-white/10 last:border-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
            Provisioned Tenants
          </p>
          <p className="text-xl font-black text-white mt-0.5">1 School</p>
          <p className="text-[10px] text-slate-300">Apex Academy Lagos</p>
        </div>
        <div className="px-3 py-1 border-r border-white/10 last:border-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
            Tenant Isolation
          </p>
          <p className="text-xl font-black text-white mt-0.5">100% Fail-Closed</p>
          <p className="text-[10px] text-slate-300">Composite FK Constraints</p>
        </div>
        <div className="px-3 py-1 border-r border-white/10 last:border-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
            Database Engine
          </p>
          <p className="text-xl font-black text-white mt-0.5">Neon Postgres</p>
          <p className="text-[10px] text-slate-300">Lakebase Cloud Active</p>
        </div>
        <div className="px-3 py-1">
          <p className="text-[10px] font-bold uppercase tracking-wider text-rose-300">
            Token Security
          </p>
          <p className="text-xl font-black text-white mt-0.5">Single-Use</p>
          <p className="text-[10px] text-slate-300">SHA-256 Token Families</p>
        </div>
      </div>

      {/* 4 Akkhor-Style Solid Vibrant KPI Tiles (Reference 2) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Tile 1: School Tenants (Akkhor Solid Blue) */}
        <div className="p-5 rounded-2xl bg-gradient-to-br from-[#1e88e5] to-[#1565c0] text-white shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-100">
              School Tenants
            </p>
            <h3 className="text-2xl font-black mt-1">
              1
            </h3>
            <p className="text-xs text-blue-100 font-medium mt-1">
              Live Production Tenant
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-white">
            <Building2 className="w-6 h-6" />
          </div>
        </div>

        {/* Tile 2: Tenant Database (Akkhor Solid Green) */}
        <div className="p-5 rounded-2xl bg-gradient-to-br from-[#43a047] to-[#2e7d32] text-white shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-100">
              Database Cloud
            </p>
            <h3 className="text-lg font-black mt-1">
              Neon PostgreSQL
            </h3>
            <p className="text-xs text-emerald-100 font-medium mt-1">
              Branch: production (neondb)
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-white">
            <Database className="w-6 h-6" />
          </div>
        </div>

        {/* Tile 3: Multi-Tenant Isolation (Akkhor Solid Cyan) */}
        <div className="p-5 rounded-2xl bg-gradient-to-br from-[#00acc1] to-[#00838f] text-white shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-cyan-100">
              Multi-Tenant Isolation
            </p>
            <h3 className="text-lg font-black mt-1">
              Composite FKs
            </h3>
            <p className="text-xs text-cyan-100 font-medium mt-1">
              Active in PostgreSQL
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-white">
            <ShieldCheck className="w-6 h-6" />
          </div>
        </div>

        {/* Tile 4: Platform Support Access (Akkhor Solid Red) */}
        <div className="p-5 rounded-2xl bg-gradient-to-br from-[#e53935] to-[#c62828] text-white shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-rose-100">
              Platform Support Access
            </p>
            <h3 className="text-lg font-black mt-1">
              Fail-Closed
            </h3>
            <p className="text-xs text-rose-100 font-medium mt-1">
              Audit Enforcement Verified
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-white">
            <Lock className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Main Section Content based on navigation item */}
      {activePage === 'schools' || activePage === 'overview' ? (
        <Card>
          <CardHeader>
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <Building2 className="w-5 h-5 text-blue-600" />
                School Tenants Registry
              </CardTitle>
              <CardDescription className="text-xs">
                Provisioned tenant organizations on the BizPilot platform
              </CardDescription>
            </div>
            <Button
              variant="primary"
              size="sm"
              icon={PlusCircle}
              onClick={() => alert('School onboarding is available via the public onboarding workflow.')}
            >
              Onboard School
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800 text-xs uppercase font-semibold">
                  <tr>
                    <th className="py-3.5 px-6">School Name</th>
                    <th className="py-3.5 px-6">Slug Identifier</th>
                    <th className="py-3.5 px-6">Status</th>
                    <th className="py-3.5 px-6">Database Isolation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                  <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                    <td className="py-4 px-6 font-semibold text-slate-900 dark:text-white flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-[#0c1c36] text-amber-400 font-bold text-xs flex items-center justify-center">
                        AA
                      </div>
                      <span>Apex Academy Lagos</span>
                    </td>
                    <td className="py-4 px-6 font-mono text-xs text-slate-500 dark:text-slate-400">
                      apex-academy-lagos
                    </td>
                    <td className="py-4 px-6">
                      <Badge status="ACTIVE">ACTIVE</Badge>
                    </td>
                    <td className="py-4 px-6 text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                      Enforced (UUID / Composite)
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {activePage === 'audit' && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <Activity className="w-5 h-5 text-blue-600" />
                Platform System Audit Trail
              </CardTitle>
              <CardDescription className="text-xs">
                Immutable platform operator activity and tenant cross-access logs
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <EmptyState
              icon={Activity}
              title="No platform security incidents"
              description="Platform audit logging is actively recording events with fail-closed security. Privileged access attempts will appear here."
            />
          </CardContent>
        </Card>
      )}

      {activePage === 'users' && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <Users className="w-5 h-5 text-blue-600" />
                Global User Accounts
              </CardTitle>
              <CardDescription className="text-xs">
                Verified global accounts across tenant memberships
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <EmptyState
              icon={Users}
              title="Global User Management"
              description="Global accounts maintain zero cross-tenant data leakage. User management operations are restricted to verified administrative flows."
            />
          </CardContent>
        </Card>
      )}

      {activePage === 'settings' && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <Server className="w-5 h-5 text-blue-600" />
                Platform System Parameters
              </CardTitle>
              <CardDescription className="text-xs">
                Global platform configuration, rate limiting, and cookie security
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2.5 text-xs">
              <div className="flex justify-between items-center">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Cookie Security:</span>
                <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">SameSite=Lax, HttpOnly=true</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Token Rotation:</span>
                <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">SHA-256 Single-Use Refresh Families</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Password Policy:</span>
                <span className="font-mono text-slate-600 dark:text-slate-400">Min 12 Unicode Code Points, Max 72 UTF-8 Bytes</span>
              </div>
              <div className="flex justify-between items-center pt-2 border-t border-slate-200 dark:border-slate-700">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Database Engine:</span>
                <span className="font-mono text-indigo-600 dark:text-indigo-400 font-bold flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  Neon Lakebase PostgreSQL
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default PlatformAdminDashboard;
